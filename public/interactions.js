import { setSourceMethod } from './sourcePicker.js';
import {
  getLang,
  t,
  translateReportLabel,
  translateReportText,
  translateRuleId,
} from './languages.js';

const tr = (key) => t(getLang(), key);
const format = (key, values) => Object.entries(values).reduce(
  (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
  tr(key),
);
const localized = (value) => translateReportLabel(value, getLang());
const localizedText = (value) => translateReportText(value, getLang());
const ruleLabel = (value) => translateRuleId(value, getLang());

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
    { id: 'review', labelKey: 'stageReview' },
    { id: 'discuss', labelKey: 'stageDiscuss' },
    { id: 'done', labelKey: 'stageDone' },
  ];
  const filters = [
    { id: 'all', labelKey: 'filterAll' },
    { id: 'red_flag', labelKey: 'filterRedFlag' },
    { id: 'review', labelKey: 'filterReview' },
    { id: 'info', labelKey: 'filterInfo' },
  ];
  const stageLabel = (stage) => tr(stage.labelKey);

  let currentResult = null;
  let activeFilter = 'all';
  let activeQuoteItem = null;

  const toolbar = make('div', 'interaction-toolbar');
  const toolbarTop = make('div', 'interaction-toolbar-top');
  const titleBlock = make('div', 'interaction-title-block');
  const eyebrow = make('span', 'interaction-eyebrow', tr('boardEyebrow'));
  const title = make('strong', 'interaction-title', tr('boardTitle'));
  titleBlock.append(eyebrow, title);
  const filterRow = make('div', 'interaction-filters');
  const filterButtons = new Map();
  const filterStatus = make('p', 'interaction-status', tr('filterStatusEmpty'));
  filterStatus.setAttribute('aria-live', 'polite');

  for (const filter of filters) {
    const button = make('button', 'interaction-filter', tr(filter.labelKey));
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
  const lensTitle = make('strong', 'quote-lens-title', tr('quoteContext'));
  const lensClose = make('button', 'quote-lens-close', tr('close'));
  lensClose.type = 'button';
  lensClose.addEventListener('click', hideLens);
  lensHeader.append(lensTitle, lensClose);
  const lensBody = make('div', 'quote-lens-body');
  lens.append(lensHeader, lensBody);
  reportPanel.insertBefore(lens, resultsEl);

  const board = make('section', 'decision-board');
  const boardDetails = make('details', 'decision-board-details');
  // Keep the optional board visible by default.
  boardDetails.open = true;
  const boardSummary = make('summary', null, tr('boardDetailsTitle'));
  boardDetails.append(boardSummary, board);
  const boardHeader = make('div', 'board-header');
  const boardTitleBlock = make('div', 'board-title-block');
  const boardTitle = make('h3', 'board-title', tr('boardStagesTitle'));
  const boardHelp = make('p', 'board-help', tr('boardHelp'));
  boardTitleBlock.append(boardTitle, boardHelp);
  const resetButton = make('button', 'board-reset', tr('resetBoard'));
  resetButton.type = 'button';
  boardHeader.append(boardTitleBlock, resetButton);
  const boardStatus = make('p', 'board-status', tr('boardEmptyStatus'));
  boardStatus.setAttribute('aria-live', 'polite');
  const boardGrid = make('div', 'board-grid');
  const lanes = new Map();

  for (const stage of stages) {
    const lane = make('section', 'board-lane');
    lane.dataset.stage = stage.id;
    lane.setAttribute('aria-label', stageLabel(stage));
    const laneHeader = make('div', 'board-lane-header');
    const laneTitle = make('h4', 'board-lane-title', stageLabel(stage));
    const laneCount = make('span', 'board-lane-count', '0');
    laneHeader.append(laneTitle, laneCount);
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
    lanes.set(stage.id, { lane, laneCards, laneCount, laneTitle, stage });
    boardGrid.appendChild(lane);
  }

  board.append(boardHeader, boardStatus, boardGrid);
  reportPanel.appendChild(boardDetails);

  resetButton.addEventListener('click', () => {
    if (currentResult) renderBoard(currentResult);
    else clearBoard();
  });

  function updateFilterStatus() {
    let visible = 0;
    let total = 0;
    for (const item of resultsEl.querySelectorAll('.flag-item')) {
      total += 1;
      const severity = ['red_flag', 'review', 'info'].find((candidate) =>
        item.classList.contains(`flag-item--${candidate}`),
      );
      const show = activeFilter === 'all' || activeFilter === severity;
      if (show) visible += 1;
    }
    filterStatus.textContent = currentResult
      ? format('filterStatusCount', { visible, total })
      : tr('filterStatusEmpty');
  }

  function setFilter(filterId) {
    activeFilter = filterId;
    for (const [id, button] of filterButtons) {
      button.setAttribute('aria-pressed', String(id === filterId));
    }

    for (const item of resultsEl.querySelectorAll('.flag-item')) {
      const severity = ['red_flag', 'review', 'info'].find((candidate) =>
        item.classList.contains(`flag-item--${candidate}`),
      );
      const show = filterId === 'all' || filterId === severity;
      item.classList.toggle('is-filtered-out', !show);
    }
    updateFilterStatus();
  }

  function enhanceFlagQuotes() {
    const items = resultsEl.querySelectorAll('.flag-item');
    items.forEach((item, index) => {
      if (item.dataset.interactionsReady === 'true') return;
      item.dataset.interactionsReady = 'true';
      const flag = currentResult?.flags?.[index];
      if (!flag?.quote) return;
      const button = make('button', 'quote-button', tr('quoteButton'));
      button.dataset.langText = 'quoteButton';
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
        make('p', 'quote-lens-missing', tr('quoteMissing')),
        make('blockquote', 'quote-lens-quote', `„${quote}”`),
      );
    } else {
      if (index > 0) lensBody.appendChild(document.createTextNode(text.slice(0, index)));
      lensBody.appendChild(make('mark', 'quote-lens-mark', quote));
      const end = index + quote.length;
      if (end < text.length) lensBody.appendChild(document.createTextNode(text.slice(end)));
      setSourceMethod('offer', 'text');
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
        laneCards.appendChild(make('p', 'board-empty', tr('boardEmptyLane')));
      } else if (count > 0 && empty) {
        empty.remove();
      }
      lane.classList.toggle('is-empty', count === 0);
    }
  }

  function moveCard(card, laneEntry) {
    const focusTarget = document.activeElement;
    const shouldRestoreFocus = focusTarget === card || card.contains(focusTarget);
    card.dataset.stage = laneEntry.stage.id;
    laneEntry.laneCards.appendChild(card);
    updateLaneCounts();
    boardStatus.textContent = `${ruleLabel(card.dataset.ruleId)} → ${stageLabel(laneEntry.stage)}.`;
    if (shouldRestoreFocus && focusTarget?.isConnected) {
      try {
        focusTarget.focus({ preventScroll: true });
      } catch {
        focusTarget.focus();
      }
    }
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
    card.setAttribute(
      'aria-label',
      format('cardAria', { ruleId: ruleLabel(flag.ruleId) }),
    );

    const top = make('div', 'board-card-top');
    top.append(
      make('span', 'board-card-id', ruleLabel(flag.ruleId)),
      make('span', 'board-card-severity', localized(flag.severity)),
    );
    card.appendChild(top);
    if (flag.quote) card.appendChild(make('blockquote', 'board-card-quote', `„${flag.quote}”`));
    card.appendChild(make('p', 'board-card-reason', localizedText(flag.reason) || tr('none')));

    const stageButton = make('button', 'board-card-stage', tr('changeStage'));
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
    card.addEventListener('dragend', () => card.classList.remove('is-dragging'));
    card.addEventListener('keydown', (event) => {
      if (event.target === card && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        cycleCard(card);
      }
    });
    return card;
  }

  function captureStages() {
    return new Map(
      Array.from(board.querySelectorAll('.board-card')).map((card) => [
        card.dataset.cardId,
        card.dataset.stage,
      ]),
    );
  }

  function renderBoard(result, stageOverrides = new Map()) {
    for (const { laneCards } of lanes.values()) laneCards.replaceChildren();
    const flags = result.flags || [];
    flags.forEach((flag, index) => {
      const card = makeBoardCard(flag, index);
      const stage = stageOverrides.get(card.dataset.cardId) || card.dataset.stage;
      card.dataset.stage = lanes.has(stage) ? stage : card.dataset.stage;
      lanes.get(card.dataset.stage).laneCards.appendChild(card);
    });
    updateLaneCounts();
    boardStatus.textContent = flags.length
      ? format('boardCardsCount', { count: flags.length })
      : tr('boardNoFlags');
  }

  function clearBoard() {
    for (const { laneCards } of lanes.values()) laneCards.replaceChildren();
    updateLaneCounts();
    boardStatus.textContent = tr('boardEmptyStatus');
  }

  function refreshStaticText() {
    eyebrow.textContent = tr('boardEyebrow');
    title.textContent = tr('boardTitle');
    lensTitle.textContent = tr('quoteContext');
    lensClose.textContent = tr('close');
    boardSummary.textContent = tr('boardDetailsTitle');
    boardTitle.textContent = tr('boardStagesTitle');
    boardHelp.textContent = tr('boardHelp');
    resetButton.textContent = tr('resetBoard');
    for (const filter of filters) {
      filterButtons.get(filter.id).textContent = tr(filter.labelKey);
    }
    for (const { lane, laneTitle, stage } of lanes.values()) {
      laneTitle.textContent = stageLabel(stage);
      lane.setAttribute('aria-label', stageLabel(stage));
    }
    for (const card of board.querySelectorAll('.board-card')) {
      const stageButton = card.querySelector('.board-card-stage');
      if (stageButton) stageButton.textContent = tr('changeStage');
      card.setAttribute('aria-label', format('cardAria', { ruleId: ruleLabel(card.dataset.ruleId) }));
      const id = card.querySelector('.board-card-id');
      if (id) id.textContent = ruleLabel(card.dataset.ruleId);
      const severity = card.querySelector('.board-card-severity');
      if (severity) severity.textContent = localized(card.dataset.severity);
      const index = Number(card.dataset.cardId?.replace('flag-', ''));
      const flag = currentResult?.flags?.[index];
      const reason = card.querySelector('.board-card-reason');
      if (flag && reason) reason.textContent = localizedText(flag.reason) || tr('none');
    }
    updateFilterStatus();
    if (!currentResult) boardStatus.textContent = tr('boardEmptyStatus');
  }

  document.addEventListener('termslint:result', (event) => {
    const preserveBoard = event.detail?.preserveBoard === true;
    const stageOverrides = preserveBoard ? captureStages() : new Map();
    currentResult = event.detail?.result || null;
    hideLens();
    if (!currentResult) {
      clearBoard();
      return;
    }
    for (const button of filterButtons.values()) button.disabled = false;
    enhanceFlagQuotes();
    renderBoard(currentResult, stageOverrides);
    setFilter(preserveBoard ? activeFilter : 'all');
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
    filterStatus.textContent = tr('filterStatusEmpty');
  });

  document.addEventListener('termslint:language', () => {
    hideLens();
    refreshStaticText();
    if (!currentResult) {
      clearBoard();
      for (const button of filterButtons.values()) button.disabled = true;
    }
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