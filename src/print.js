// Arkusze do druku: plansza z 4 stron A4, 40 kart pól i 6 kart graczy.
// Funkcje zwracają gotowy HTML. Wydrukiem steruje print.css.

import {
  FIELDS,
  GROUPS,
  LAYOUT_BY_INDEX,
  PLAYER_CARDS,
  RAILROAD_RENTS,
  formatMoney,
} from './data.js?v=20261229a';
import { fieldQrSvg, playerQrSvg } from './qr.js?v=20261229a';
import { boardArt } from './board-art.js?v=20261229a';
import { fieldIcon, icon } from './icons.js?v=20261229a';

export const PRINT_TABS = [
  { id: 'board', label: 'Plansza', meta: '4 strony A4', pages: 4, help: 'Plansza: A4, poziomo, skala 100%, marginesy: brak. Po wydruku przytnij arkusze wzdłuż linii planszy i ułóż je 2 × 2.' },
  { id: 'fields', label: 'Karty pól', meta: '5 stron A4', pages: 5, help: 'Karty pól: A4, pionowo, skala 100%, marginesy: brak. Wytnij karty po przerywanych liniach.' },
  { id: 'players', label: 'Karty graczy', meta: '1 strona A4', pages: 1, help: 'Karty graczy: A4, pionowo, skala 100%, marginesy: brak. Wytnij 6 kart po przerywanych liniach.' },
];

export const PRINT_VARIANTS = [
  {
    id: 'full',
    label: 'Pełna',
    meta: 'Kolory i ilustracje',
    note: 'Wersja pełna: kolory, ilustracje i ikony.',
  },
  {
    id: 'mono',
    label: 'Monochromatyczna',
    meta: 'Czerń i szarość',
    note: 'Wersja monochromatyczna: bez kolorów, ilustracje w odcieniach szarości. Grupy pól mają numer i własny wzorek.',
  },
  {
    id: 'light',
    label: 'Okrojona',
    meta: 'Bez ilustracji, mniej tuszu',
    note: 'Wersja okrojona: bez ilustracji, ikon i teł, większy tekst do taniego druku. Grupy pól mają numer i cienki pasek koloru.',
  },
];

function normalizeVariant(variant) {
  return PRINT_VARIANTS.some((item) => item.id === variant) ? variant : 'full';
}

// Numery grup (kolejność jak w GROUPS) — wspólne dla planszy i kart pól.
const GROUP_MARKS = {
  brown: 1,
  lightblue: 2,
  pink: 3,
  orange: 4,
  red: 5,
  yellow: 6,
  green: 7,
  darkblue: 8,
  rail: 9,
  utility: 10,
};

function groupMark(field) {
  return field.buyable ? GROUP_MARKS[field.group] ?? '' : '';
}

const BOARD_CELL_W = 47;
const BOARD_CELL_H = 32;
const PAGE_W = 297;
const PAGE_H = 210;

const BOARD_SHEETS = [
  { number: 1, colStart: 1, cols: 6, rowStart: 1, rows: 6, name: 'lewy górny' },
  { number: 2, colStart: 7, cols: 5, rowStart: 1, rows: 6, name: 'prawy górny' },
  { number: 3, colStart: 1, cols: 6, rowStart: 7, rows: 5, name: 'lewy dolny' },
  { number: 4, colStart: 7, cols: 5, rowStart: 7, rows: 5, name: 'prawy dolny' },
];

const CENTER_ART = {
  1: {
    theme: 'brand',
    kicker: 'PLANSZA + TELEFON',
    title: 'MONO<br><span>HYBRYDA</span>',
    text: 'Po złożeniu: 51,7 × 35,2 cm · 40 pól z ilustracjami',
  },
  2: {
    theme: 'gold',
    icon: 'dice',
    kicker: 'KROK 1',
    title: 'Rzuć<br>kostkami',
    text: 'Rzuć prawdziwymi kostkami i przesuń pionek na planszy.',
  },
  3: {
    theme: 'mint',
    icon: 'qr',
    kicker: 'KROK 2',
    title: 'Skanuj<br>pole',
    text: 'Zeskanuj kartę pola, na którym stanąłeś.',
  },
  4: {
    theme: 'coral',
    icon: 'card',
    kicker: 'KROK 3',
    title: 'Przyłóż<br>kartę',
    text: 'Aplikacja pobiera czynsz, podatek i kupuje posesje.',
  },
};

const RENT_LABELS = ['Czynsz', '1 dom', '2 domy', '3 domy', '4 domy', 'Hotel'];

const SPECIAL_CARD_HEAD = {
  go: { kicker: 'Pole startowe', color: '#17352E', text: '#FFFFFF' },
  chance: { kicker: 'Karta szansy', color: '#F0543A', text: '#FFFFFF' },
  community: { kicker: 'Kasa społeczna', color: '#168A7A', text: '#FFFFFF' },
  tax: { kicker: 'Podatek', color: '#3A2C2A', text: '#FFFFFF' },
  jail: { kicker: 'Więzienie', color: '#354956', text: '#FFFFFF' },
  freeparking: { kicker: 'Parking', color: '#17352E', text: '#FFFFFF' },
  gotojail: { kicker: 'Pole specjalne', color: '#7A2A20', text: '#FFFFFF' },
};

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function money(amount) {
  return formatMoney(amount);
}

function boardCellFoot(field) {
  if (field.buyable) return money(field.price);
  switch (field.type) {
    case 'go':
      return '+ 200 zł';
    case 'jail':
      return 'kaucja 50 zł';
    case 'freeparking':
      return '0 zł';
    case 'gotojail':
      return 'bez Startu';
    case 'tax':
      return `− ${money(field.amount)}`;
    case 'chance':
    case 'community':
      return 'wylosuj kartę';
    default:
      return '';
  }
}

function boardCellHtml(field, leftMm, topMm, variant) {
  const layout = LAYOUT_BY_INDEX.get(field.index);
  const isLight = variant === 'light';
  let orientation = 'bcell--landscape';
  if (layout.side === 'top') orientation = 'bcell--landscape bcell--rot180';
  else if (layout.side === 'left') orientation = 'bcell--portrait bcell--rot90';
  else if (layout.side === 'right') orientation = 'bcell--portrait bcell--rotm90';

  return `<div class="bcell bcell--${field.type} ${orientation}"${field.buyable ? ` data-group="${field.group}"` : ''} style="left:${leftMm}mm;top:${topMm}mm;--fc:${field.color};--ftint:${field.tint};--ft:${field.groupText};--gc:${field.color};">
    <div class="bcell__inner">
      <div class="bcell__strip"></div>
      <div class="bcell__body">
        <div class="bcell__name">${isLight || field.type === 'property' ? '' : `<span class="bcell__ic">${fieldIcon(field)}</span>`}${esc(field.name)}</div>
        ${variant !== 'full' && field.buyable ? `<div class="bcell__group"><span class="gmark">${groupMark(field)}</span>${esc(field.groupName)}</div>` : ''}
        ${isLight ? '' : `<div class="bcell__art">${boardArt(field)}</div>`}
        <div class="bcell__foot"><span>${boardCellFoot(field)}</span></div>
      </div>
    </div>
  </div>`;
}

function centerArtHtml(sheet, leftMm, topMm, widthMm, heightMm, variant) {
  const art = CENTER_ART[sheet.number];
  const isLight = variant === 'light';
  return `<div class="center-art center-art--${art.theme}" style="left:${leftMm}mm;top:${topMm}mm;width:${widthMm}mm;height:${heightMm}mm;">
    <div class="center-art__dots" aria-hidden="true"></div>
    <div class="center-art__content">
      <div class="center-art__kicker">${art.kicker}</div>
      ${art.icon && !isLight ? `<div class="center-art__icon">${icon(art.icon, '', 34)}</div>` : ''}
      <div class="center-art__title">${art.title}</div>
      <div class="center-art__text">${art.text}</div>
    </div>
  </div>`;
}

function cropMarksHtml(x, y, w, h) {
  return `<div class="crops" style="--cx:${x}mm;--cy:${y}mm;--cw:${w}mm;--ch:${h}mm;" aria-hidden="true">
    <i class="crop crop--tl"></i><i class="crop crop--tr"></i><i class="crop crop--bl"></i><i class="crop crop--br"></i>
  </div>`;
}

function boardSheetHtml(sheet, variant) {
  const contentW = sheet.cols * BOARD_CELL_W;
  const contentH = sheet.rows * BOARD_CELL_H;
  const x = (PAGE_W - contentW) / 2;
  const y = sheet.rowStart === 1 ? 9 : 25;

  const cells = [];
  for (const field of FIELDS) {
    const layout = LAYOUT_BY_INDEX.get(field.index);
    if (layout.col < sheet.colStart || layout.col >= sheet.colStart + sheet.cols) continue;
    if (layout.row < sheet.rowStart || layout.row >= sheet.rowStart + sheet.rows) continue;
    cells.push(
      boardCellHtml(
        field,
        (layout.col - sheet.colStart) * BOARD_CELL_W,
        (layout.row - sheet.rowStart) * BOARD_CELL_H,
        variant,
      ),
    );
  }

  const cColStart = Math.max(2, sheet.colStart);
  const cColEnd = Math.min(10, sheet.colStart + sheet.cols - 1);
  const cRowStart = Math.max(2, sheet.rowStart);
  const cRowEnd = Math.min(10, sheet.rowStart + sheet.rows - 1);
  const centerHtml = centerArtHtml(
    sheet,
    (cColStart - sheet.colStart) * BOARD_CELL_W,
    (cRowStart - sheet.rowStart) * BOARD_CELL_H,
    (cColEnd - cColStart + 1) * BOARD_CELL_W,
    (cRowEnd - cRowStart + 1) * BOARD_CELL_H,
    variant,
  );

  return `<div class="paper-wrap paper-wrap--landscape">
    <div class="paper sheet sheet--board" data-sheet="${sheet.number}">
      <div class="sheet__meta"><span>MONO HYBRYDA · PLANSZA</span><span>ARKUSZ ${sheet.number}/4 · ${sheet.name.toUpperCase()}</span></div>
      ${cropMarksHtml(x, y, contentW, contentH)}
      <div class="sheet__content" style="left:${x}mm;top:${y}mm;width:${contentW}mm;height:${contentH}mm;">
        ${cells.join('')}
        ${centerHtml}
      </div>
      ${sheet.number >= 3 ? '<div class="sheet__hint">Przytnij arkusze wzdłuż zewnętrznej linii planszy i ułóż je w układzie 2 × 2: 1 · 2 / 3 · 4. Skala druku 100%.</div>' : ''}
    </div>
  </div>`;
}

export function renderBoardDoc(variant = 'full') {
  const v = normalizeVariant(variant);
  return BOARD_SHEETS.map((sheet) => boardSheetHtml(sheet, v)).join('');
}

// ---------------------------------------------------------------------------
// Karty pól
// ---------------------------------------------------------------------------

function fieldCardHead(field) {
  if (field.buyable) {
    return { kicker: field.groupName, color: field.color, text: field.groupText };
  }
  return SPECIAL_CARD_HEAD[field.type] ?? { kicker: 'Pole', color: '#17352E', text: '#FFFFFF' };
}

function fieldCardBody(field, variant) {
  const isLight = variant === 'light';
  if (field.type === 'property') {
    const rents = field.rents
      .map(
        (rent, index) =>
          `<div class="fc-rent"><span>${RENT_LABELS[index]}</span><b>${money(rent)}</b></div>`,
      )
      .join('');
    return `<div class="fc-rents">${rents}</div>
      <div class="fc-meta">
        <div><span>Koszt budowy</span><b>${money(field.houseCost)}</b></div>
        <div><span>Zastaw</span><b>${money(field.mortgage)}</b></div>
      </div>`;
  }

  if (field.type === 'railroad') {
    const labels = ['1 dworzec', '2 dworce', '3 dworce', '4 dworce'];
    const rows = RAILROAD_RENTS.map(
      (rent, index) => `<div class="fc-rent"><span>${labels[index]}</span><b>${money(rent)}</b></div>`,
    ).join('');
    return `<div class="fc-rents">${rows}</div>
      <div class="fc-meta fc-meta--single"><div><span>Zastaw</span><b>${money(field.mortgage)}</b></div></div>`;
  }

  if (field.type === 'utility') {
    return `<div class="fc-utility">
        ${isLight ? '' : `<div class="fc-utility__icon">${fieldIcon(field)}</div>`}
        <div class="fc-utility__rule"><span>1 zakład</span><b>4 × suma oczek</b></div>
        <div class="fc-utility__rule"><span>2 zakłady</span><b>10 × suma oczek</b></div>
        <p>Czynsz liczony z sumy oczek z ostatniego rzutu.</p>
      </div>
      <div class="fc-meta fc-meta--single"><div><span>Zastaw</span><b>${money(field.mortgage)}</b></div></div>`;
  }

  if (field.type === 'go') {
    return `<div class="fc-special"><div class="fc-special__big">+ 200 zł</div><p>Odbierasz wynagrodzenie za każde przejście przez Start.</p></div>`;
  }
  if (field.type === 'jail') {
    return `<div class="fc-special"><div class="fc-special__big">Tylko odwiedziny</div><p>Kaucja za wyjście z więzienia wynosi 50 zł. Możesz też wyrzucić dublet.</p></div>`;
  }
  if (field.type === 'freeparking') {
    return `<div class="fc-special"><div class="fc-special__big">Bez opłat</div><p>Bezpłatny postój. Nic nie płacisz i nic nie odbierasz.</p></div>`;
  }
  if (field.type === 'gotojail') {
    return `<div class="fc-special"><div class="fc-special__big">Prosto do więzienia</div><p>Nie przechodzisz przez Start. Kaucja za wyjście: 50 zł.</p></div>`;
  }
  if (field.type === 'tax') {
    return `<div class="fc-special"><div class="fc-special__big">− ${money(field.amount)}</div><p>${esc(field.desc)} Pieniądze trafiają do banku.</p></div>`;
  }
  if (field.type === 'chance' || field.type === 'community') {
    return `<div class="fc-special fc-special--deck">${isLight ? '' : `<div class="fc-special__icon">${fieldIcon(field)}</div>`}<div class="fc-special__big">${field.type === 'chance' ? 'Wylosuj kartę szansy' : 'Wylosuj kartę kasy'}</div><p>Aplikacja sama wylosuje kartę po zeskanowaniu tego pola.</p></div>`;
  }
  return '';
}

function fieldCardHtml(field, variant) {
  const head = fieldCardHead(field);
  const tint = field.buyable ? field.tint : '#F1EBDD';
  const mark = variant !== 'full' ? groupMark(field) : '';
  return `<div class="fcard-cut">
    <div class="fcard fcard--${field.type}"${field.buyable ? ` data-group="${field.group}"` : ''} style="--fc:${head.color};--ft:${head.text};--ftint:${tint};--gc:${head.color};">
      <div class="fcard__inner">
        <div class="fcard__head">
          <div class="fcard__kicker">${mark ? `<span class="gmark">${mark}</span>` : ''}${esc(head.kicker)}</div>
          <div class="fcard__name">${esc(field.name)}</div>
        </div>
        <div class="fcard__body">${fieldCardBody(field, variant)}</div>
        <div class="fcard__qrrow">
          <div class="fcard__qr">${fieldQrSvg(field.index)}</div>
          <div class="fcard__qrnote"><strong>${field.cardCode}</strong><span>Zeskanuj tę kartę, gdy stanie twój pionek na polu ${field.cardCode}.</span></div>
        </div>
      </div>
    </div>
  </div>`;
}

export function renderFieldCardsDoc(variant = 'full') {
  const v = normalizeVariant(variant);
  const pages = [];
  for (let i = 0; i < FIELDS.length; i += 9) pages.push(FIELDS.slice(i, i + 9));
  return pages
    .map(
      (cards, index) => `<div class="paper-wrap paper-wrap--portrait">
      <div class="paper sheet sheet--cards">
        <div class="sheet__cards-head">
          <strong>Karty pól</strong>
          <span>${cards[0].cardCode}–${cards[cards.length - 1].cardCode} · wytnij po przerywanych liniach</span>
        </div>
        <div class="cards-grid">${cards.map((card) => fieldCardHtml(card, v)).join('')}</div>
        <div class="sheet__page-label">MONO HYBRYDA · Karty pól · arkusz ${index + 1}/${pages.length}</div>
      </div>
    </div>`,
    )
    .join('');
}

// ---------------------------------------------------------------------------
// Karty graczy
// ---------------------------------------------------------------------------

export function renderPlayerCardsDoc(variant = 'full') {
  const v = normalizeVariant(variant);
  const cards = PLAYER_CARDS.map(
    (card) => `<div class="pcard-cut">
      <div class="pcard" style="--accent:${card.color};--accent-ink:${card.text};--accent-dark:${card.dark};">
        ${v === 'full' ? '<div class="pcard__glow" aria-hidden="true"></div>' : ''}
        <div class="pcard__top">
          <span class="pcard__brand">MONO <b>HYBRYDA</b></span>
          <span class="pcard__kind">KARTA GRACZA</span>
        </div>
        <div class="pcard__main">
          <div class="pcard__qr">${playerQrSvg(card.number)}</div>
          <div class="pcard__info">
            <span class="pcard__no">${String(card.number).padStart(2, '0')}</span>
            <span class="pcard__label">Kod karty</span>
            <strong class="pcard__code">${card.cardCode}</strong>
          </div>
        </div>
        <div class="pcard__foot">
          <span>Przyłóż do telefonu, gdy aplikacja o to poprosi.</span>
          <span class="pcard__name">Imię: ______________</span>
        </div>
      </div>
    </div>`,
  ).join('');

  return `<div class="paper-wrap paper-wrap--portrait">
    <div class="paper sheet sheet--players">
      <header class="pcards-head">
        <div class="pcards-head__kicker">MONO HYBRYDA · ZESTAW DO DRUKU</div>
        <h1>Karty graczy</h1>
        <p>Wytnij 6 kart. Każda karta QR to jedno konto gracza w telefonie.</p>
      </header>
      <div class="pcards-grid">${cards}</div>
      <div class="pcards-quick">
        <h2>Jak przypisać kartę?</h2>
        <ol>
          <li><b>Nowa gra</b> — wybierz w aplikacji na telefonie.</li>
          <li><b>Skanuj kartę gracza</b> — wpisz imię i dodaj osobę do stołu.</li>
          <li><b>Rozpocznij grę</b> — aplikacja losuje pierwszego gracza i pilnuje kolejki.</li>
        </ol>
      </div>
      <div class="sheet__page-label">MONO HYBRYDA · Karty graczy · 1/1</div>
    </div>
  </div>`;
}

export function renderPrintDoc(tab, variant = 'full') {
  if (tab === 'fields') return renderFieldCardsDoc(variant);
  if (tab === 'players') return renderPlayerCardsDoc(variant);
  return renderBoardDoc(variant);
}

export { GROUPS };
