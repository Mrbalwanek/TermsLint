function initInteractions() {
  const isPrototype =
    document.body.dataset.interactions === 'true' ||
    document.body.classList.contains('sample-a') ||
    document.body.classList.contains('sample-b');
  const resultsEl = document.getElementById('results');
  const reportPanel = document.querySelector('.report-panel');
  const rawTextEl = document.getElementById('rawText');
  if (!isPrototype || !resultsEl || !reportPanel || !rawTextEl) return;

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };

  const stages = [
    { id: 'review', label: 'Do sprawdzenia' },
    { id: 'discuss', label: 'Do omówienia' },
    { id: 'done', label: 'Zamknięte' },
  ];
  const filters = [
    { id: 'all', label: 'Wszystkie' },
    { id: 'red_flag', label: 'Błędy' },
    { id: 'review', label: 'Do weryfikacji' },
    { id: 'info', label: 'Info' },
  ];

  let currentResult = null;
  let activeFilter = 'all';
  let activeQuoteItem = null;

  const toolbar = make('div', 'interaction-toolbar');
  const toolbarTop = make('div', 'interaction-toolbar-top');
  const titleBlock = make('div', 'interaction-title-block');
  titleBlock.append(
    make('span', 'interaction-eyebrow', 'Raport na żywo / drag & drop'),
    make('strong', 'interaction-title', 'Tablica decyzji'),
  );
  const filterRow = make('div', 'interaction-filters');
  const filterButtons = new Map();
  const filterStatus = make('p', 'interaction-status');
  filterStatus.setAttribute('aria-live', 'polite');
  filterStatus.textContent = 'Wykonaj sprawdzenie, aby zapełnić tablicę.';

  for (const filter of filters) {
    const button = make('button', 'interaction-filter', filter.label);
    button.type = 'button';
    button.dataset.filter = filter.id;
    button.setAttribute('aria-pressed', String(filter.id === activeFilter));
    button.disabled = true;
    button.addEventListener('click', () => setFilter(filter.id));
    filterButtons.set(filter.id, button);
    filterRow.appendChild(button);
  }

  toolbarTop.append(titleBlock, filterRow);
  toolbar.append(toolbarTop, filterStatus);
  reportPanel.insertBefore(toolbar, resultsEl);

  const lens = make('section', 'quote-lens');
  lens.hidden = true;
  const lensHeader = make('div', 'quote-lens-header');
  const lensTitle = make('strong', 'quote-lens-title', 'Cytat w kontekście');
  const lensClose = make('button', 'quote-lens-close', 'Zamknij');
  lensClose.type = 'button';
  lensClose.addEventListener('click', hideLens);
  lensHeader.append(lensTitle, lensClose);
  const lensBody = make('div', 'quote-lens-body');
  lens.append(lensHeader, lensBody);
  reportPanel.insertBefore(lens, resultsEl);

  const board = make('section', 'decision-board');
  const boardHeader = make('div', 'board-header');
  const boardTitleBlock = make('div', 'board-title-block');
  boardTitleBlock.append(
    make('h3', 'board-title', 'Etapy decyzji'),
    make('p', 'board-help', 'Przeciągnij kartę między kolumnami albo użyj przycisku „Zmień etap”.'),
  );
  const resetButton = make('button', 'board-reset', 'Reset tablicy');
  resetButton.type = 'button';
  boardHeader.append(boardTitleBlock, resetButton);
  const boardStatus = make('p', 'board-status');
  boardStatus.setAttribute('aria-live', 'polite');
  boardStatus.textContent = 'Tablica jest pusta.';
  const boardGrid = make('div', 'board-grid');
  const lanes = new Map();

  for (const stage of stages) {
    const lane = make('section', 'board-lane');
    lane.dataset.stage = stage.id;
    lane.setAttribute('aria-label', stage.label);
    const laneHeader = make('div', 'board-lane-header');
    laneHeader.append(make('h4', 'board-lane-title', stage.label));
    const laneCount = make('span', 'board-lane-count', '0');
    laneHeader.appendChild(laneCount);
    const laneCards = make('div', 'board-lane-cards');
    lane.append(laneHeader, laneCards);
    lane.addEventListener('dragover', (event) => {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      lane.classList.add('is-dragover');
    });
    lane.addEventListener('dragleave', (event) => {
      if (!lane.contains(event.relatedTarget)) lane.classList.remove('is-dragover');
    });
    lane.addEventListener('drop', (event) => {
      event.preventDefault();
      lane.classList.remove('is-dragover');
      const cardId = event.dataTransfer?.getData('text/plain');
      const card = Array.from(board.querySelectorAll('.board-card')).find(
        (candidate) => candidate.dataset.cardId === cardId,
      );
      if (card) moveCard(card, lanes.get(lane.dataset.stage));
    });
    lanes.set(stage.id, { lane, laneCards, laneCount, stage });
    boardGrid.appendChild(lane);
  }

  board.append(boardHeader, boardStatus, boardGrid);
  reportPanel.appendChild(board);

  resetButton.addEventListener('click', () => {
    if (currentResult) renderBoard(currentResult);
    else clearBoard();
  });

  function setFilter(filterId) {
    activeFilter = filterId;
    for (const [id, button] of filterButtons) {
      button.setAttribute('aria-pressed', String(id === filterId));
    }

    let visible = 0;
    let total = 0;
    for (const item of resultsEl.querySelectorAll('.flag-item')) {
      total += 1;
      const severity = ['red_flag', 'review', 'info'].find((candidate) =>
        item.classList.contains(`flag-item--${candidate}`),
      );
      const show = filterId === 'all' || filterId === severity;
      item.classList.toggle('is-filtered-out', !show);
      if (show) visible += 1;
    }
    filterStatus.textContent = currentResult
      ? `Widoczne ustalenia: ${visible} z ${total}. Skróty 1–4 zmieniają filtr.`
      : 'Wykonaj sprawdzenie, aby zapełnić tablicę.';
  }

  function enhanceFlagQuotes() {
    const items = resultsEl.querySelectorAll('.flag-item');
    items.forEach((item, index) => {
      if (item.dataset.interactionsReady === 'true') return;
      item.dataset.interactionsReady = 'true';
      const flag = currentResult?.flags?.[index];
      if (!flag?.quote) return;
      const button = make('button', 'quote-button', 'Pokaż w tekście');
      button.type = 'button';
      button.addEventListener('click', () => showQuote(flag.quote, item));
      const actionRow = item.querySelector('.flag-meta') || item;
      actionRow.appendChild(button);
    });
  }

  function showQuote(quote, item) {
    if (activeQuoteItem) activeQuoteItem.classList.remove('is-quote-active');
    activeQuoteItem = item;
    item.classList.add('is-quote-active');
    lens.hidden = false;
    lensBody.replaceChildren();

    const text = rawTextEl.value;
    const index = text.indexOf(quote);
    if (index === -1) {
      lensBody.append(
        make('p', 'quote-lens-missing', 'Ten cytat nie został znaleziony dosłownie w obecnym tekście.'),
        make('blockquote', 'quote-lens-quote', `„${quote}”`),
      );
    } else {
      if (index > 0) lensBody.appendChild(document.createTextNode(text.slice(0, index)));
      lensBody.appendChild(make('mark', 'quote-lens-mark', quote));
      const end = index + quote.length;
      if (end < text.length) lensBody.appendChild(document.createTextNode(text.slice(end)));
      try {
        rawTextEl.focus({ preventScroll: true });
      } catch {
        rawTextEl.focus();
      }
      rawTextEl.setSelectionRange(index, end);
    }
    if (document.body.dataset.interactionScroll !== 'none') {
      lens.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function hideLens() {
    lens.hidden = true;
    if (activeQuoteItem) activeQuoteItem.classList.remove('is-quote-active');
    activeQuoteItem = null;
  }

  function updateLaneCounts() {
    for (const { lane, laneCards, laneCount } of lanes.values()) {
      const count = laneCards.querySelectorAll('.board-card').length;
      laneCount.textContent = String(count);
      const empty = laneCards.querySelector('.board-empty');
      if (count === 0 && !empty) {
        laneCards.appendChild(make('p', 'board-empty', 'Przeciągnij tutaj kartę.'));
      } else if (count > 0 && empty) {
        empty.remove();
      }
      lane.classList.toggle('is-empty', count === 0);
    }
  }

  function moveCard(card, laneEntry) {
    card.dataset.stage = laneEntry.stage.id;
    laneEntry.laneCards.appendChild(card);
    updateLaneCounts();
    boardStatus.textContent = `${card.dataset.ruleId} → ${laneEntry.stage.label}.`;
  }

  function cycleCard(card) {
    const currentIndex = stages.findIndex((stage) => stage.id === card.dataset.stage);
    const next = stages[(currentIndex + 1) % stages.length];
    moveCard(card, lanes.get(next.id));
  }

  function makeBoardCard(flag, index) {
    const card = make('article', 'board-card');
    card.draggable = true;
    card.tabIndex = 0;
    card.dataset.cardId = `flag-${index}`;
    card.dataset.ruleId = flag.ruleId;
    card.dataset.severity = flag.severity;
    card.dataset.stage = flag.severity === 'info' ? 'discuss' : 'review';
    card.setAttribute('aria-label', `${flag.ruleId}. Przeciągnij kartę lub użyj przycisku, aby zmienić etap.`);

    const top = make('div', 'board-card-top');
    top.append(
      make('span', 'board-card-id', flag.ruleId),
      make('span', 'board-card-severity', flag.severity),
    );
    card.appendChild(top);
    if (flag.quote) card.appendChild(make('blockquote', 'board-card-quote', `„${flag.quote}”`));
    card.appendChild(make('p', 'board-card-reason', flag.reason || 'Bez dodatkowego opisu.'));

    const stageButton = make('button', 'board-card-stage', 'Zmień etap');
    stageButton.type = 'button';
    stageButton.draggable = false;
    stageButton.addEventListener('mousedown', (event) => event.stopPropagation());
    stageButton.addEventListener('click', (event) => {
      event.stopPropagation();
      cycleCard(card);
    });
    card.appendChild(stageButton);

    card.addEventListener('dragstart', (event) => {
      card.classList.add('is-dragging');
      if (event.dataTransfer) {
        event.dataTransfer.setData('text/plain', card.dataset.cardId);
        event.dataTransfer.effectAllowed = 'move';
      }
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('is-dragging');
    });
    card.addEventListener('keydown', (event) => {
      if (event.target === card && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        cycleCard(card);
      }
    });
    return card;
  }

  function renderBoard(result) {
    for (const { laneCards } of lanes.values()) laneCards.replaceChildren();
    const flags = result.flags || [];
    flags.forEach((flag, index) => {
      const card = makeBoardCard(flag, index);
      const stage = card.dataset.stage;
      lanes.get(stage).laneCards.appendChild(card);
    });
    updateLaneCounts();
    boardStatus.textContent = flags.length
      ? `${flags.length} kart na tablicy. Możesz je swobodnie przenosić.`
      : 'Brak flag do przeniesienia.';
  }

  function clearBoard() {
    for (const { laneCards } of lanes.values()) laneCards.replaceChildren();
    updateLaneCounts();
    boardStatus.textContent = 'Tablica jest pusta.';
  }

  document.addEventListener('termslint:result', (event) => {
    currentResult = event.detail?.result || null;
    if (!currentResult) return;
    for (const button of filterButtons.values()) button.disabled = false;
    enhanceFlagQuotes();
    renderBoard(currentResult);
    setFilter('all');
  });

  document.addEventListener('termslint:reset', () => {
    currentResult = null;
    hideLens();
    clearBoard();
    for (const button of filterButtons.values()) {
      button.disabled = true;
      button.setAttribute('aria-pressed', String(button.dataset.filter === 'all'));
    }
    activeFilter = 'all';
    filterStatus.textContent = 'Wykonaj sprawdzenie, aby zapełnić tablicę.';
  });

  rawTextEl.addEventListener('input', hideLens);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hideLens();
    const tag = document.activeElement?.tagName;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    const index = Number(event.key) - 1;
    if (index >= 0 && index < filters.length) {
      event.preventDefault();
      setFilter(filters[index].id);
    }
  });
  document.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    button.classList.add('is-pressed');
    window.setTimeout(() => button.classList.remove('is-pressed'), 160);
  });

  clearBoard();
}

initInteractions();