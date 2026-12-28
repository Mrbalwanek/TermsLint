// Browser-only optional storage (no server storage).
// Disabled by default: nothing is written unless saveEnabled is explicitly true.

const STORAGE_KEY = 'termslint_saved_offers_v1';
const MAX_SAVED = 10;

export function createOfferStorage(storage = null) {
  const store = storage;

  function loadAll() {
    if (!store) return [];
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((entry) => entry && typeof entry === 'object' && typeof entry.id === 'string')
        : [];
    } catch {
      return [];
    }
  }

  function saveOffer(entry, saveEnabled = false) {
    if (!saveEnabled || !store) return { saved: false, items: loadAll() };
    const clean = {
      id: entry.id || `${Date.now()}`,
      label: String(entry.label || 'Offer').slice(0, 80),
      savedAt: entry.savedAt || new Date().toISOString(),
      status: entry.status,
      contractType: entry.contractType,
      payType: entry.payType,
      payMin: entry.payMin ?? null,
      payMax: entry.payMax ?? null,
      grossNetExplicit: entry.grossNetExplicit || 'unknown',
      flagCount: Array.isArray(entry.flags) ? entry.flags.length : (entry.flagCount ?? 0),
      redFlagCount: entry.redFlagCount ?? 0,
      reviewFlagCount: entry.reviewFlagCount ?? 0,
      zusStatus: entry.zusStatus || 'unknown',
      pitStatus: entry.pitStatus || 'unknown',
    };
    const next = [clean, ...loadAll().filter((x) => x.id !== clean.id)].slice(0, MAX_SAVED);
    store.setItem(STORAGE_KEY, JSON.stringify(next));
    return { saved: true, items: next };
  }

  function clearAll() {
    if (store) store.removeItem(STORAGE_KEY);
    return [];
  }

  return { loadAll, saveOffer, clearAll };
}

export function compareOffers(offerA, offerB) {
  if (!offerA || !offerB) return null;

  const formatPay = (o) => {
    if (o.payMin === null || o.payMin === undefined) return 'unknown';
    const range = o.payMax !== null && o.payMax !== o.payMin ? `${o.payMin}–${o.payMax}` : `${o.payMin}`;
    return `${range} PLN (${o.payType}, ${o.grossNetExplicit})`;
  };

  return {
    rows: [
      { field: 'status', a: offerA.status, b: offerB.status },
      { field: 'contractType', a: offerA.contractType, b: offerB.contractType },
      { field: 'pay', a: formatPay(offerA), b: formatPay(offerB) },
      { field: 'redFlags', a: offerA.redFlagCount, b: offerB.redFlagCount },
      { field: 'reviewFlags', a: offerA.reviewFlagCount, b: offerB.reviewFlagCount },
      { field: 'zusStatus', a: offerA.zusStatus, b: offerB.zusStatus },
      { field: 'pitStatus', a: offerA.pitStatus, b: offerB.pitStatus },
    ],
    note: 'Factual side-by-side comparison only — review each finding directly before choosing.',
  };
}
