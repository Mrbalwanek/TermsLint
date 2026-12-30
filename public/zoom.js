const ZOOM_STEPS = [0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5];
const ZOOM_STORAGE_KEY = 'termslint-page-zoom';
const byId = (id) => document.getElementById(id);

const zoomControls = byId('zoom-controls');
const zoomOut = byId('zoom-out');
const zoomReset = byId('zoom-reset');
const zoomIn = byId('zoom-in');
const zoomValue = byId('zoom-value');

if (zoomControls && zoomOut && zoomReset && zoomIn && zoomValue) {
  const labels = {
    en: {
      group: 'Page zoom',
      out: 'Zoom out',
      reset: 'Reset zoom to 100%',
      in: 'Zoom in',
    },
    pl: {
      group: 'Powiększenie strony',
      out: 'Zmniejsz stronę',
      reset: 'Przywróć powiększenie do 100%',
      in: 'Przybliż stronę',
    },
  };

  const readStoredZoom = () => {
    try {
      const stored = Number(window.localStorage.getItem(ZOOM_STORAGE_KEY));
      return ZOOM_STEPS.includes(stored) ? stored : 1;
    } catch {
      return 1;
    }
  };

  let currentZoom = readStoredZoom();

  const updateLabels = () => {
    const text = labels[document.documentElement.lang === 'pl' ? 'pl' : 'en'];
    zoomControls.setAttribute('aria-label', text.group);
    for (const [button, key] of [
      [zoomOut, 'out'],
      [zoomReset, 'reset'],
      [zoomIn, 'in'],
    ]) {
      button.setAttribute('aria-label', text[key]);
      button.title = text[key];
    }
  };

  const renderZoom = (persist = false) => {
    document.body.style.zoom = String(currentZoom);
    document.body.dataset.zoom = String(currentZoom);
    zoomValue.textContent = `${Math.round(currentZoom * 100)}%`;
    zoomOut.disabled = currentZoom === ZOOM_STEPS[0];
    zoomIn.disabled = currentZoom === ZOOM_STEPS[ZOOM_STEPS.length - 1];

    if (persist) {
      try {
        window.localStorage.setItem(ZOOM_STORAGE_KEY, String(currentZoom));
      } catch {
        // The control still works when storage is unavailable.
      }
    }
  };

  const changeZoom = (direction) => {
    const currentIndex = ZOOM_STEPS.indexOf(currentZoom);
    const fallbackIndex = ZOOM_STEPS.indexOf(1);
    const nextIndex = Math.max(
      0,
      Math.min(
        ZOOM_STEPS.length - 1,
        (currentIndex < 0 ? fallbackIndex : currentIndex) + direction,
      ),
    );
    currentZoom = ZOOM_STEPS[nextIndex];
    renderZoom(true);
  };

  zoomOut.addEventListener('click', () => changeZoom(-1));
  zoomIn.addEventListener('click', () => changeZoom(1));
  zoomReset.addEventListener('click', () => {
    currentZoom = 1;
    renderZoom(true);
  });

  document.addEventListener('termslint:language', updateLabels);
  updateLabels();
  renderZoom();
}