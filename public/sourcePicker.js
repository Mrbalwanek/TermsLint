const SOURCE_METHODS = new Set(['search', 'link', 'text']);

// Keep the existing forms in the DOM, but expose only the selected source.
// This preserves all current IDs and event handlers while making the choice clear.
export function setSourceMethod(module, method) {
  if (!SOURCE_METHODS.has(method) || typeof document === 'undefined') return false;
  const picker = document.querySelector(`[data-source-picker="${module}"]`);
  if (!picker) return false;

  let matched = false;
  for (const radio of picker.querySelectorAll('input[data-source-option]')) {
    const selected = radio.value === method;
    radio.checked = selected;
    radio.closest('.source-option')?.classList.toggle('is-selected', selected);
    matched ||= selected;
  }

  for (const panel of document.querySelectorAll('[data-source-panel]')) {
    if (panel.dataset.sourceModule === module) {
      panel.hidden = panel.dataset.sourcePanel !== method;
    }
  }
  return matched;
}

export function initSourcePickers() {
  if (typeof document === 'undefined') return;
  for (const picker of document.querySelectorAll('[data-source-picker]')) {
    const module = picker.dataset.sourcePicker;
    for (const radio of picker.querySelectorAll('input[data-source-option]')) {
      radio.addEventListener('change', () => {
        if (radio.checked) setSourceMethod(module, radio.value);
      });
    }
    const checked = picker.querySelector('input[data-source-option]:checked');
    setSourceMethod(module, checked?.value || 'text');
  }
}