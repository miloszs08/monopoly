// Generowanie QR w SVG przez lokalnie skopiowaną bibliotekę qrcode-generator.
// Skrypt vendor/qrcode.js udostępnia globalną funkcję window.qrcode.

import { fieldPayload, playerPayload } from './codes.js?v=20270101a';

const cache = new Map();

/** Zwraca SVG z kodem QR. Wynik jest cache'owany, bo te same kody powtarzają się w UI i druku. */
export function qrSvg(payload, { margin = 2, label = '' } = {}) {
  const key = `${payload}:${margin}`;
  if (!cache.has(key)) {
    if (typeof window === 'undefined' || typeof window.qrcode !== 'function') {
      throw new Error('Biblioteka QR nie została wczytana.');
    }
    const qr = window.qrcode(0, 'M');
    qr.addData(payload);
    qr.make();
    const svg = qr
      .createSvgTag({ cellSize: 4, margin, scalable: true })
      .replace('<svg ', `<svg class="qr-svg" aria-hidden="true" focusable="false" `)
      .replace(/<svg([^>]*)>/, '<svg$1 shape-rendering="crispEdges">');
    cache.set(key, svg);
  }
  const svg = cache.get(key);
  return label ? svg.replace('<svg ', `<svg role="img" aria-label="${escapeAttr(label)}" `) : svg;
}

export function fieldQrSvg(index, options) {
  return qrSvg(fieldPayload(index), options);
}

export function playerQrSvg(number, options) {
  return qrSvg(playerPayload(number), options);
}

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
