// Kody QR i czytelne kody zastępcze. Ten moduł nie zależy od DOM,
// więc można go testować bezpośrednio w Node.

export const QR_PREFIX = 'MH1';

export function fieldPayload(index) {
  return `${QR_PREFIX}-F${String(index).padStart(2, '0')}`;
}

export function playerPayload(number) {
  return `${QR_PREFIX}-P${number}`;
}

export function fieldCodeLabel(index) {
  return `F${String(index).padStart(2, '0')}`;
}

export function playerCodeLabel(number) {
  return `P${number}`;
}

/**
 * Zamienia zeskanowany tekst lub kod wpisany ręcznie na identyfikator karty.
 * Przyjmuje pełny payload QR (MH1-F07), kod z nadrukiem (F07) i skróty (F7, P1).
 * Zwraca null, gdy kod nie należy do tej gry.
 */
export function parseCode(raw) {
  if (typeof raw !== 'string') return null;
  const value = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!value) return null;

  const playerMatch = value.match(/^(?:MH1[-:])?P0*([1-9])$/);
  if (playerMatch) {
    const number = Number(playerMatch[1]);
    if (number < 1 || number > 6) return null;
    return { kind: 'player', number, id: `p${number}`, code: `P${number}` };
  }

  const fieldMatch = value.match(/^(?:MH1[-:])?F0*(\d{1,2})$/);
  if (fieldMatch) {
    const index = Number(fieldMatch[1]);
    if (index < 0 || index > 39) return null;
    return { kind: 'field', index, code: `F${String(index).padStart(2, '0')}` };
  }

  return null;
}

/** Opis kodu do komunikatu błędu. */
export function describeScannedCode(raw) {
  const parsed = parseCode(raw);
  if (parsed) return parsed.code;
  const text = String(raw ?? '').trim().slice(0, 40);
  return text || 'nieczytelny kod';
}
