// Interfejs aplikacji: ekrany, skaner QR, panel boczny i wydruk.
// Cała logika gry siedzi w game.js — tutaj tylko prezentacja i zdarzenia.

import {
  FIELDS,
  FIELD_BY_INDEX,
  BOARD_LAYOUT,
  PLAYER_CARDS,
  STORAGE_KEY,
  MIN_PLAYERS,
  MAX_PLAYERS,
  START_BALANCE,
  JAIL_FINE,
  JAIL_POSITION,
  DECK_DEFINITIONS,
  formatMoney,
} from './data.js?v=20270101b';
import {
  activePlayers,
  addPlayer,
  auctionBid,
  auctionPass,
  buildHouse,
  calculateRent,
  canManageNow,
  createLobbyState,
  currentBidder,
  currentPlayer,
  declinePurchase,
  endTurnAction,
  extraRoll,
  getPlayer,
  getPlayerByCardNumber,
  mortgageCost,
  mortgageProperty,
  ownsFullGroup,
  payJailBail,
  payUtility,
  playerProperties,
  removePlayer,
  scanField,
  scanPlayerCard,
  sellBuilding,
  startGame,
  unmortgageProperty,
} from './game.js?v=20270101b';
import { parseCode } from './codes.js?v=20270101b';
import { playerQrSvg } from './qr.js?v=20270101b';
import { icon, fieldIcon } from './icons.js?v=20270101b';
import { PRINT_TABS, PRINT_VARIANTS, renderPrintDoc } from './print.js?v=20270101b';

const app = document.getElementById('app');
const overlayRoot = document.getElementById('overlay-root');
const toastRoot = document.getElementById('toast-root');

const PIPS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const PHASE_LABELS = {
  await_move: 'Ruch',
  await_purchase: 'Zakup',
  await_auction: 'Licytacja',
  await_payment: 'Płatność',
  await_utility: 'Czynsz za media',
  await_end: 'Koniec tury',
};

const HASH_BY_TAB = { board: 'plansza', fields: 'karty-pol', players: 'karty-graczy' };
const TAB_BY_HASH = { plansza: 'board', 'karty-pol': 'fields', 'karty-graczy': 'players' };

let state = loadState();
let storageWarned = false;
let activeOverlay = null;
let scanConfig = null;
let scanProcessing = false;
let pendingUtilityAmount = 0;
let qrScanner = null;
let cameraActive = false;

const CAMERA_KEY = 'mono-hybryda:camera';

function loadCameraPref() {
  try {
    const raw = JSON.parse(localStorage.getItem(CAMERA_KEY) ?? 'null');
    return {
      facingMode: raw?.facingMode === 'user' ? 'user' : 'environment',
      deviceId: typeof raw?.deviceId === 'string' ? raw.deviceId : '',
    };
  } catch (error) {
    return { facingMode: 'environment', deviceId: '' };
  }
}

function saveCameraPref() {
  try {
    localStorage.setItem(CAMERA_KEY, JSON.stringify(cameraPref));
  } catch (error) {
    // Brak zapisu ustawienia kamery nie blokuje skanowania.
  }
}

let cameraPref = loadCameraPref();
let cameraRun = 0;

const ui = {
  screen: 'landing',
  printTab: 'board',
  printVariant: 'full',
  returnScreen: 'landing',
  panelHistoryOpen: false,
};

// ---------------------------------------------------------------------------
// Stan, zapis i adres widoku (hash)
// ---------------------------------------------------------------------------

function validateState(saved) {
  if (!saved || saved.version !== 1 || !Array.isArray(saved.players)) return false;
  if (!['lobby', 'playing', 'finished'].includes(saved.status)) return false;
  if (!saved.ownership || typeof saved.ownership !== 'object') return false;
  if (!saved.decks || !saved.deckIndexes || !Array.isArray(saved.log)) return false;
  if (saved.status === 'playing') {
    if (!PHASE_LABELS[saved.phase]) return false;
    if (!saved.players.some((player) => player.id === saved.currentPlayerId && player.active)) return false;
    if (saved.phase === 'await_payment' && !saved.pendingPayment) return false;
    if (saved.phase === 'await_purchase' && saved.pendingPurchase == null) return false;
    if (saved.phase === 'await_auction' && !saved.auction) return false;
    if (saved.phase === 'await_utility' && !saved.pendingUtility) return false;
  }
  if (saved.status === 'finished' && !saved.winnerId) return false;
  return true;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createLobbyState();
    const saved = JSON.parse(raw);
    return validateState(saved) ? saved : createLobbyState();
  } catch (error) {
    console.warn('Nie udało się wczytać zapisu gry.', error);
    return createLobbyState();
  }
}

function hasSavedGame() {
  return state.status !== 'lobby' || state.players.length > 0;
}

function screenFromState() {
  if (state.status === 'playing' || state.status === 'finished') return 'game';
  if (state.players.length > 0) return 'lobby';
  return 'landing';
}

function applyHashRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash.startsWith('druk/')) return;
  const tab = TAB_BY_HASH[hash.slice(5)];
  if (!tab) return;
  ui.returnScreen = screenFromState();
  ui.printTab = tab;
  ui.screen = 'print';
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error('Błąd zapisu gry.', error);
    if (!storageWarned) {
      storageWarned = true;
      showToast('Nie udało się zapisać gry w przeglądarce. Gra działa dalej, ale postęp może zniknąć po odświeżeniu.', 'error');
    }
    return false;
  }
}

function commit() {
  saveState();
  renderApp();
  if (state.status === 'playing' && !activeOverlay) window.scrollTo(0, 0);
}

function commitAndShowStage() {
  saveState();
  renderApp();
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------------------
// Pomocnicze funkcje widoku
// ---------------------------------------------------------------------------

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function money(amount) {
  return formatMoney(amount);
}

function initialOf(name) {
  const first = Array.from(String(name ?? '').trim())[0];
  return (first ?? '?').toUpperCase();
}

function pluralProperties(count) {
  return count === 1 ? 'nieruchomość' : 'nieruchomości';
}

function hasPips(value) {
  return PIPS[value] ?? [];
}

function pipsHtml(value) {
  const active = hasPips(Number(value));
  return Array.from({ length: 9 }, (_, index) => `<i${active.includes(index) ? ' class="on"' : ''}></i>`).join('');
}

function auctionHtml(bidder, auction) {
  const minimum = auction.highestBid + 1;
  const canBid = bidder.balance >= minimum;
  const highest = auction.highestBidderId ? getPlayer(state, auction.highestBidderId) : null;
  return `<div class="auction-box">
    <div class="auction-box__who">
      ${avatarHtml(bidder)}
      <div class="auction-box__main">
        <span class="sum-picker__label">Teraz licytuje</span>
        <strong class="auction-box__name">${esc(bidder.name)}</strong>
        <span class="auction-box__cash">Gotówka: ${money(bidder.balance)}</span>
      </div>
      <div class="auction-box__highest">
        <span class="sum-picker__label">Najwyższa oferta</span>
        <strong>${auction.highestBid > 0 ? money(auction.highestBid) : '—'}</strong>
        <span class="auction-box__cash">${highest ? esc(highest.name) : 'brak ofert'}</span>
      </div>
    </div>
    <label class="sum-picker__label" for="auction-amount">Twoja oferta (min. ${money(minimum)})</label>
    <div class="auction-box__row">
      <input class="sum-input" id="auction-amount" name="auction-amount" type="number" inputmode="numeric" min="${minimum}" step="1" placeholder="np. ${minimum}" autocomplete="off"${canBid ? '' : ' disabled'}>
      <div class="auction-box__buttons">
        <button type="button" class="btn btn--primary" data-action="auction-bid"${canBid ? '' : ' disabled'}>${icon('plus')}<span>Podbij</span></button>
        <button type="button" class="btn btn--on-dark" data-action="auction-pass">${icon('close')}<span>Wycofuję się</span></button>
      </div>
    </div>
  </div>`;
}

function utilityAmountHtml(multiplier) {
  return `<div class="sum-picker">
    <label class="sum-picker__label" for="utility-amount">Kwota czynszu (${multiplier} × suma oczek)</label>
    <input class="sum-input" id="utility-amount" name="utility-amount" type="number" inputmode="numeric" min="1" step="1" placeholder="np. ${multiplier * 7}" autocomplete="off">
  </div>`;
}

function avatarHtml(player, small = false) {
  return `<span class="avatar${small ? ' avatar--sm' : ''}" style="--c:${player.color};--ct:${player.colorText}" aria-hidden="true">${esc(initialOf(player.name))}</span>`;
}

function fieldTagHtml(field, subHtml = '') {
  return `<div class="field-tag" style="--fc:${field.color};--ftint:${field.tint};">
    <span class="field-tag__strip"></span>
    <div class="field-tag__main">
      <span class="field-tag__meta">${field.cardCode} · ${esc(field.groupName)}</span>
      <strong class="field-tag__name">${esc(field.name)}</strong>
      ${subHtml ? `<span class="field-tag__sub">${subHtml}</span>` : ''}
    </div>
    <span class="field-tag__icon">${fieldIcon(field)}</span>
  </div>`;
}

function brandMark() {
  return '<span class="brand__mark" aria-hidden="true"><span>M</span></span>';
}

function showToast(message, tone = 'ok') {
  const el = document.createElement('div');
  el.className = `toast${tone === 'error' ? ' toast--error' : ''}`;
  el.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  el.innerHTML = `${icon(tone === 'error' ? 'alert' : 'check')}<span></span>`;
  el.querySelector('span').textContent = message;
  toastRoot.appendChild(el);
  while (toastRoot.children.length > 2) toastRoot.firstElementChild.remove();
  window.setTimeout(() => {
    el.classList.add('is-leaving');
    window.setTimeout(() => el.remove(), 260);
  }, 3200);
}

// ---------------------------------------------------------------------------
// Strona startowa
// ---------------------------------------------------------------------------

function renderLanding() {
  const saved = hasSavedGame();
  const fresh = !saved;
  let resume = '';
  if (saved) {
    if (state.status === 'finished') {
      const winner = getPlayer(state, state.winnerId);
      resume = `<div class="hero__resume"><b>Gra zakończona</b><span>Wygrywa ${esc(winner?.name ?? '—')}</span></div>`;
    } else if (state.status === 'lobby') {
      resume = `<div class="hero__resume"><b>Poczekalnia</b><span>${state.players.length} ${state.players.length === 1 ? 'gracz' : 'graczy'} przy stole</span></div>`;
    } else {
      const player = currentPlayer(state);
      resume = `<div class="hero__resume"><b>Zapisana gra</b><span>Tura ${state.turn} · ${esc(player?.name ?? '—')} · ${money(player?.balance ?? 0)}</span></div>`;
    }
  }

  const primaryAction = fresh
    ? `<button type="button" class="btn btn--primary btn--xl" data-action="start-new">${icon('flag')}<span>Nowa gra</span>${icon('arrowRight')}</button>`
    : `<button type="button" class="btn btn--primary btn--xl" data-action="continue-game">${icon('arrowRight')}<span>${state.status === 'finished' ? 'Zobacz wyniki' : 'Kontynuuj grę'}</span></button>`;
  const secondaryAction = fresh
    ? `<button type="button" class="btn btn--light btn--xl" data-action="open-print" data-tab="board">${icon('printer')}<span>Drukuj zestaw</span></button>`
    : `<button type="button" class="btn btn--light btn--xl" data-action="start-new">${icon('plus')}<span>Nowa gra</span></button>`;

  app.innerHTML = `<div class="landing">
    <section class="hero">
      <div class="hero__copy">
        <div class="hero__brand">${brandMark()}MONO HYBRYDA</div>
        <p class="eyebrow eyebrow--light">Plansza + telefon</p>
        <h1>Twoje Monopoly.<br><span>Bez bankiera.</span></h1>
        <p class="hero__lead">Telefon pilnuje kolejki, pieniędzy i posesji. Ty rzucasz, skanujesz karty i przesuwasz pionki. Resztę rozlicza aplikacja.</p>
        ${resume}
        <div class="hero__actions">${primaryAction}${secondaryAction}</div>
        <ul class="hero__steps">
          <li><span>01</span><div><b>Rzuć kostkami</b><small>Przesuń pionek na planszy i zeskanuj kartę pola, na którym stanął.</small></div></li>
          <li><span>02</span><div><b>Zeskanuj kartę pola</b><small>Aplikacja sprawdza, czy posesja ma właściciela i ile wynosi czynsz.</small></div></li>
          <li><span>03</span><div><b>Przyłóż kartę gracza</b><small>Karta potwierdza zakup i płaci czynsz, podatek czy kartę. Skaner otworzy się sam.</small></div></li>
        </ul>
      </div>
      <div class="hero__art" aria-hidden="true">
        <div class="demo-card">
          <div class="demo-card__bar"><span>MONO HYBRYDA</span><b>KARTA GRACZA</b></div>
          <div class="demo-card__main">
            <div class="demo-card__qr">${playerQrSvg(1)}</div>
            <div class="demo-card__info"><span class="demo-card__no">01</span><span class="demo-card__code">P1</span><span class="demo-card__hint">Przyłóż do telefonu, gdy aplikacja poprosi.</span></div>
          </div>
        </div>
        <div class="demo-die demo-die--a">${pipsHtml(5)}</div>
        <div class="demo-die demo-die--b">${pipsHtml(3)}</div>
        <div class="hero__stamp">Skanuj<br>Płać<br>Graj</div>
      </div>
    </section>
    <section class="landing__features" aria-label="Jak działa gra">
      <article class="feature"><div class="feature__icon">${icon('qr')}</div><h3>Skanujesz pole</h3><p>Karta pola z kodem QR mówi aplikacji, gdzie stanął pionek. Niewłaściwa karta zostanie odrzucona.</p></article>
      <article class="feature"><div class="feature__icon">${icon('card')}</div><h3>Przykładasz kartę</h3><p>Karta gracza potwierdza zakup, płaci czynsz i podatek. Bez gotówki i liczenia reszty.</p></article>
      <article class="feature"><div class="feature__icon">${icon('spark')}</div><h3>Aplikacja prowadzi</h3><p>Kolejka, płatności, karty, budowa i bankructwo — wszystko dzieje się samo.</p></article>
    </section>
    <footer class="landing__foot">
      <span>Prototyp · gra zapisuje się tylko na tym telefonie</span>
      <button type="button" class="linkbtn" data-action="open-rules">Zasady i pomoc</button>
    </footer>
  </div>`;
}

// ---------------------------------------------------------------------------
// Pasek górny, poczekalnia
// ---------------------------------------------------------------------------

function lobbyTopbar() {
  return `<header class="topbar"><div class="topbar__inner">
    <button type="button" class="brand" data-action="go-landing" aria-label="Wróć na stronę startową">${brandMark()}MONO HYBRYDA</button>
    <div class="topbar__side"><button type="button" class="btn btn--ghost btn--sm" data-action="open-print" data-tab="players">${icon('printer')}<span>Drukuj karty</span></button></div>
  </div></header>`;
}

function gameTopbar(statusLabel) {
  return `<header class="topbar"><div class="topbar__inner">
    <div class="brand">${brandMark()}MONO HYBRYDA</div>
    <div class="topbar__side">
      <span class="topbar__status"><i></i>${esc(statusLabel)}</span>
      <button type="button" class="btn btn--dark btn--sm" data-action="open-panel">${icon('menu')}<span>Panel</span></button>
    </div>
  </div></header>`;
}

function renderLobby() {
  const players = state.players;
  const full = players.length >= MAX_PLAYERS;
  const enough = players.length >= MIN_PLAYERS;
  const list = players.length
    ? `<ul class="lobby__list">${players.map((player) => `
        <li class="lobby-player">
          ${avatarHtml(player)}
          <div class="lobby-player__main">
            <span class="lobby-player__name">${esc(player.name)}</span>
            <span class="lobby-player__meta"><span>Karta <b>${player.cardCode}</b></span><span>Saldo ${money(START_BALANCE)}</span></span>
          </div>
          <button type="button" class="iconbtn iconbtn--sm" data-action="remove-lobby-player" data-player="${player.id}" aria-label="Usuń gracza ${esc(player.name)}">${icon('trash')}</button>
        </li>`).join('')}</ul>`
    : `<div class="empty-state">
        <div class="empty-state__icon">${icon('users')}</div>
        <strong>Jeszcze nikogo nie ma</strong>
        <p>Zeskanuj pierwszą kartę gracza. Możesz też wpisać kod P1–P6 ręcznie w skanerze.</p>
      </div>`;

  const addLabel = full ? 'Komplet graczy' : 'Skanuj kartę gracza';
  const footerText = enough
    ? 'Wszyscy są przy stole. Start potasuje talie i rozpocznie pierwszą turę.'
    : `Dodaj jeszcze ${MIN_PLAYERS - players.length} ${MIN_PLAYERS - players.length === 1 ? 'gracza' : 'graczy'}, aby rozpocząć grę.`;

  app.innerHTML = `${lobbyTopbar()}
  <main class="lobby">
    <div class="lobby__head">
      <p class="eyebrow">Krok 1 z 2 · Gracze</p>
      <h1>Zbierz ekipę</h1>
      <p>Zeskanuj karty graczy z wydruku. Każda karta to jedno konto gracza z saldem ${money(START_BALANCE)}. Gdy wszyscy są przy stole, rozpocznij grę.</p>
    </div>
    <div class="lobby__grid">
      <section class="lobby__players" aria-labelledby="lobby-players-title">
        <div class="section-head"><h2 id="lobby-players-title">Przy stole</h2><span class="pill">${players.length}/${MAX_PLAYERS} graczy</span></div>
        ${list}
        <button type="button" class="btn btn--primary btn--xl btn--block lobby__add" data-action="add-player"${full ? ' disabled' : ''}>${icon(full ? 'check' : 'qr')}<span>${esc(addLabel)}</span></button>
        <p class="micro">Nie masz wydruku? <button type="button" class="linkbtn" data-action="open-print" data-tab="players">Drukuj karty graczy</button> albo wybierz skaner i wpisz kod P1–P6 ręcznie.</p>
      </section>
      <aside class="lobby__aside">
        <div class="howto-card">
          <div class="howto-card__icon">${icon('card')}</div>
          <h3>Trzy kroki do stołu</h3>
          <ol>
            <li><b>Zeskanuj kartę gracza.</b> Kamera odczyta QR, a aplikacja rozpozna kartę P1–P6.</li>
            <li><b>Wpisz imię.</b> Karta zostaje przypisana do gracza. Saldo startowe: ${money(START_BALANCE)}.</li>
            <li><b>Rozpocznij grę.</b> Aplikacja potasuje talie i pokaże, kto ma pierwszą turę.</li>
          </ol>
        </div>
        <p class="lobby__tip">Karty graczy są w zestawie do druku — sześć kart mieści się na jednej stronie A4. Karty można zalaminować albo włożyć do koszulek.</p>
      </aside>
    </div>
    <div class="lobby__footer">
      <p class="micro">${esc(footerText)}</p>
      <button type="button" class="btn btn--accent btn--xl" data-action="start-game"${enough ? '' : ' disabled'}>${icon('flag')}<span>Rozpocznij grę</span></button>
    </div>
  </main>`;
}

// ---------------------------------------------------------------------------
// Elementy ekranu gry
// ---------------------------------------------------------------------------

function playerMeta(player) {
  if (!player.active) return 'bankrut';
  if (player.inJail) return 'więzienie';
  if (player.id === state.currentPlayerId) return 'tura';
  return FIELD_BY_INDEX.get(player.position)?.mini ?? `F${String(player.position).padStart(2, '0')}`;
}

function renderPlayers() {
  const chips = state.players.map((player) => {
    const classes = ['player-chip'];
    if (player.id === state.currentPlayerId) classes.push('is-current');
    if (!player.active) classes.push('is-out');
    return `<div class="${classes.join(' ')}">
      <div class="player-chip__top">${avatarHtml(player, true)}<span class="player-chip__name">${esc(player.name)}</span></div>
      <div class="player-chip__bottom"><span class="player-chip__cash">${money(player.balance)}</span><span class="player-chip__meta">${esc(playerMeta(player))}</span></div>
    </div>`;
  }).join('');
  return `<section class="players-card" aria-labelledby="players-title">
    <div class="players-card__head"><h2 id="players-title">Przy stole</h2><span class="pill">${activePlayers(state).length} w grze</span></div>
    <div class="players-grid">${chips}</div>
  </section>`;
}

function highlightFieldIndex() {
  const current = currentPlayer(state);
  switch (state.phase) {
    case 'await_purchase':
      return state.pendingPurchase;
    case 'await_auction':
      return state.auction?.fieldIndex ?? current?.position ?? null;
    case 'await_payment':
      return state.pendingPayment?.fieldIndex ?? current?.position ?? null;
    case 'await_utility':
      return state.pendingUtility?.fieldIndex ?? current?.position ?? null;
    default:
      return current?.position ?? null;
  }
}

function renderMiniBoard() {
  const highlight = highlightFieldIndex();
  const pawnsByPosition = new Map();
  for (const player of activePlayers(state)) {
    const list = pawnsByPosition.get(player.position) ?? [];
    list.push(player);
    pawnsByPosition.set(player.position, list);
  }

  const cells = BOARD_LAYOUT.map(({ index, row, col, side }) => {
    const field = FIELD_BY_INDEX.get(index);
    const ownership = state.ownership[index];
    const owner = ownership ? getPlayer(state, ownership.ownerId) : null;
    const pawns = pawnsByPosition.get(index) ?? [];
    const classes = ['mini-field', `mini-field--${field.type}`, `mini-field--${side}`];
    if (owner) classes.push('is-owned');
    if (index === highlight) classes.push('is-target');
    const style = `grid-row:${row};grid-column:${col};--fc:${field.color};--ftint:${field.tint};${owner ? `--owner:${owner.color};` : ''}`;
    const pawnsHtml = pawns.length
      ? `<span class="mini-pawns">${pawns.slice(0, 3).map((player) => `<i class="mini-pawn${player.id === state.currentPlayerId ? ' is-current' : ''}" style="--c:${player.color}"></i>`).join('')}${pawns.length > 3 ? `<span class="mini-pawns__more">+${pawns.length - 3}</span>` : ''}</span>`
      : '';
    const title = `${field.name} (${field.cardCode})${owner ? ` · ${owner.name}` : ''}`;
    return `<div class="${classes.join(' ')}" style="${style}" title="${esc(title)}"><span class="mini-field__label">${esc(field.mini)}</span>${pawnsHtml}</div>`;
  }).join('');

  const center = '<span class="mini-center__hint">Rzuć kostkami i zeskanuj pole.</span>';

  return `<div class="mini-board" role="img" aria-label="Podgląd planszy z aktualnymi pozycjami graczy">
    ${cells}
    <div class="mini-center"><span class="mini-center__kicker">Plansza + telefon</span><strong class="mini-center__logo">MONO<br><span>HYBRYDA</span></strong>${center}</div>
  </div>`;
}

function renderPlayerHand() {
  const player = currentPlayer(state);
  if (!player) return '';
  const properties = playerProperties(state, player.id).sort((a, b) => a.index - b.index);
  const count = properties.length;
  const list = count
    ? `<ul class="hand-list">${properties.map((field) => {
      const ownership = state.ownership[field.index];
      const houses = ownership?.houses ?? 0;
      const badge = ownership?.mortgaged
        ? '<span class="hand-card__badge hand-card__badge--warn">Zastawione</span>'
        : houses === 5
          ? '<span class="hand-card__badge hand-card__badge--gold">Hotel</span>'
          : houses > 0
            ? `<span class="hand-card__badge">${houses} ${houses === 1 ? 'dom' : 'domy'}</span>`
            : '';
      return `<li><button type="button" class="hand-card" data-action="open-panel" style="--fc:${field.color};--ftint:${field.tint}" title="${esc(field.name)} — zarządzaj w panelu">
        <span class="hand-card__strip"></span>
        <span class="hand-card__main">
          <span class="hand-card__meta">${field.cardCode} · ${esc(field.groupName)}</span>
          <span class="hand-card__name">${esc(field.name)}</span>
        </span>
        ${badge}
      </button></li>`;
    }).join('')}</ul>`
    : `<p class="hand-empty">${icon('building')}<span>Nie masz jeszcze kart. Kup pierwszą posesję, skanując kartę pola, na którym stanie pionek.</span></p>`;

  return `<section class="panel-card panel-card--hand" aria-labelledby="hand-title">
    <div class="panel-card__head"><h2 id="hand-title">Twoje karty</h2><span>${esc(player.name)} · ${count} ${pluralProperties(count)}</span></div>
    ${list}
  </section>`;
}

function logVisual(kind) {
  switch (kind) {
    case 'money-in':
      return { tone: 'in', icon: 'wallet' };
    case 'money-out':
    case 'rent':
      return { tone: 'out', icon: 'wallet' };
    case 'buy':
    case 'bid':
      return { tone: 'gold', icon: 'building' };
    case 'build':
      return { tone: 'gold', icon: 'home' };
    case 'sell':
      return { tone: 'in', icon: 'home' };
    case 'mortgage':
      return { tone: 'gold', icon: 'lock' };
    case 'unmortgage':
      return { tone: 'out', icon: 'lock' };
    case 'roll':
      return { tone: 'roll', icon: 'dice' };
    case 'move':
      return { tone: 'roll', icon: 'flag' };
    case 'card':
      return { tone: 'gold', icon: 'spark' };
    case 'jail':
      return { tone: 'out', icon: 'jail' };
    case 'bankrupt':
      return { tone: 'bad', icon: 'alert' };
    case 'win':
      return { tone: 'gold', icon: 'trophy' };
    default:
      return { tone: 'roll', icon: 'info' };
  }
}

function recentLogs(count) {
  return [...state.log].reverse().slice(0, count);
}

function renderLogItems(entries) {
  return entries.map((entry) => {
    const visual = logVisual(entry.kind);
    return `<li class="log-item" data-tone="${visual.tone}"><span class="log-item__icon">${icon(visual.icon)}</span><span>${esc(entry.text)}</span></li>`;
  }).join('');
}

// ---------------------------------------------------------------------------
// Ekran gry: opis aktualnego kroku
// ---------------------------------------------------------------------------

function standardSteps(activeIndex) {
  return ['Rzut i ruch', 'Skan pola', 'Koniec tury'].map((label, index) => ({
    label,
    state: index < activeIndex ? 'done' : index === activeIndex ? 'current' : 'todo',
  }));
}

function renderSteps(steps) {
  return steps.map((step, index) => `<span class="step is-${step.state}"><span class="step__dot">${step.state === 'done' ? icon('check') : index + 1}</span>${esc(step.label)}</span>`).join('');
}

function transferHtml(payer, recipient, amount) {
  const payerName = esc(payer.name);
  const recipientName = recipient ? esc(recipient.name) : 'Bank';
  return `<div class="transfer" aria-label="Płatność ${money(amount)} od ${payerName} do ${recipientName}">
    <div class="transfer__person">${avatarHtml(payer, true)}<div><span>Płaci</span><strong>${payerName}</strong></div></div>
    <div class="transfer__amount"><strong>${money(amount)}</strong>${icon('transfer')}</div>
    <div class="transfer__person">${recipient ? avatarHtml(recipient, true) : `<span class="avatar avatar--sm avatar--bank" aria-hidden="true">${icon('bank')}</span>`}<div><span>${recipient ? 'Odbiera' : 'Odbiorca'}</span><strong>${recipientName}</strong></div></div>
  </div>`;
}

function buildGameView() {
  const player = currentPlayer(state);

  if (state.phase === 'await_move') {
    if (player.inJail) {
      return {
        eyebrow: `Więzienie · ${player.name}`,
        title: 'Jesteś w więzieniu',
        lead: 'Rzuć kostkami. Dublet zwalnia od razu — przesuń pionek i zeskanuj pole, na którym stanął. Bez dubletu możesz zapłacić <b>50 zł</b> kaucji i ruszyć się po rzucie albo zostać w więzieniu do następnej tury.',
        visual: fieldTagHtml(FIELD_BY_INDEX.get(JAIL_POSITION), 'pionek w więzieniu'),
        steps: [{ label: 'Więzienie', state: 'current' }],
        tag: 'Więzienie',
        primary: { label: 'Skanuj pole po wyjściu', icon: 'qr', action: 'scan-field' },
        secondaries: [
          { label: `Zapłać kaucję ${money(JAIL_FINE)}`, icon: 'card', action: 'scan-jail-bail' },
          { label: 'Zostaję — zakończ turę', icon: 'lock', action: 'end-turn' },
        ],
        notices: [],
        extra: '',
        tone: '',
      };
    }
    const field = FIELD_BY_INDEX.get(player.position);
    return {
      eyebrow: `Tura gracza · ${player.name}`,
      title: 'Rzuć kostkami',
      lead: 'Rzuć prawdziwymi kostkami, przesuń pionek i zeskanuj kartę pola, na którym stanął. Aplikacja od razu policzy należność i poprosi o twoją kartę gracza. Jeśli wypadł dublet, po rozliczeniu wybierzesz dodatkowy rzut.',
      visual: fieldTagHtml(field, 'pionek stoi tutaj'),
      steps: standardSteps(0),
      tag: 'Kostki',
      primary: { label: 'Skanuj kartę pola', icon: 'qr', action: 'scan-field' },
      secondaries: [
        { label: 'Zarządzaj posesjami', icon: 'building', action: 'open-panel' },
        { label: 'Zakończ turę', icon: 'arrowRight', action: 'end-turn' },
      ],
      notices: [],
      extra: '',
      tone: '',
    };
  }

  if (state.phase === 'await_purchase') {
    const field = FIELD_BY_INDEX.get(state.pendingPurchase);
    const canAfford = player.balance >= field.price;
    const missing = Math.max(0, field.price - player.balance);
    return {
      eyebrow: 'Zakup posesji',
      title: field.name,
      lead: canAfford
        ? `Przyłóż swoją kartę gracza (<b>${player.cardCode}</b>), aby kupić posesję za <b>${money(field.price)}</b>. Gotówka zniknie z salda, a pole od razu będzie twoje. Jeśli wybierzesz „Nie kupuję”, pole trafi na licytację.`
        : 'Nie masz dość gotówki, aby kupić tę posesję. Wybierz „Nie kupuję”, a pole trafi na licytację — wtedy gracze podbijają kwotę albo się wycofują.',
      visual: fieldTagHtml(field, `<b>${money(field.price)}</b> · twoje saldo: ${money(player.balance)}`),
      steps: standardSteps(1),
      tag: `Pole ${field.cardCode}`,
      primary: { label: 'Przyłóż kartę gracza', icon: 'card', action: 'scan-player', disabled: !canAfford },
      secondaries: [{ label: 'Nie kupuję', icon: 'close', action: 'decline' }],
      notices: canAfford ? [] : [{ tone: 'danger', html: `Brakuje <b>${money(missing)}</b>. Nie możesz kupić tej posesji.` }],
      extra: '',
      tone: '',
    };
  }

  if (state.phase === 'await_auction') {
    const auction = state.auction;
    const field = auction ? FIELD_BY_INDEX.get(auction.fieldIndex) : null;
    const bidder = currentBidder(state);
    if (auction && field && bidder) {
      const highest = auction.highestBidderId ? getPlayer(state, auction.highestBidderId) : null;
      const minimum = auction.highestBid + 1;
      const short = bidder.balance < minimum;
      const lead = `<b>${esc(bidder.name)}</b> licytuje teraz. ${auction.highestBid > 0
        ? `Najwyższa oferta to <b>${money(auction.highestBid)}</b> (${esc(highest?.name ?? '')}).`
        : 'Nie ma jeszcze żadnej oferty.'} Wpisz kwotę od <b>${money(minimum)}</b> do <b>${money(bidder.balance)}</b> i podbij albo wycofaj się. Licytacja kończy się, gdy zostanie jedna oferta.`;
      return {
        eyebrow: 'Licytacja',
        title: field.name,
        lead,
        visual: fieldTagHtml(field, `${auction.highestBid > 0 ? `najwyższa oferta: <b>${money(auction.highestBid)}</b> · ${esc(highest?.name ?? '')}` : '<b>brak ofert</b>'} · licytuje: <b>${esc(bidder.name)}</b>`),
        steps: standardSteps(1),
        tag: `Pole ${field.cardCode}`,
        primary: null,
        secondaries: [],
        notices: short ? [{ tone: 'danger', html: `Brakuje <b>${money(minimum - bidder.balance)}</b> na minimalną ofertę. <b>${esc(bidder.name)}</b> może się tylko wycofać.` }] : [],
        extra: auctionHtml(bidder, auction),
        tone: '',
      };
    }
  }

  if (state.phase === 'await_utility') {
    const pending = state.pendingUtility;
    const field = pending ? FIELD_BY_INDEX.get(pending.fieldIndex) : null;
    const owner = pending ? getPlayer(state, pending.ownerId) : null;
    if (field && owner) {
      const count = FIELDS.filter(
        (candidate) => candidate.type === 'utility' && state.ownership[candidate.index]?.ownerId === owner.id,
      ).length;
      const multiplier = count >= 2 ? 10 : 4;
      return {
        eyebrow: 'Czynsz za media',
        title: field.name,
        lead: `Pole należy do <b>${esc(owner.name)}</b>. Policz czynsz z rzutu kostkami: <b>${multiplier} × suma oczek</b> (${count >= 2 ? 'właściciel ma oba media' : 'właściciel ma jedno medium'}). Wpisz kwotę i przyłóż swoją kartę gracza (<b>${player.cardCode}</b>), aby zapłacić.`,
        visual: fieldTagHtml(field, `właściciel: <b>${esc(owner.name)}</b> · ${multiplier} × suma oczek`),
        steps: standardSteps(1),
        tag: `Pole ${field.cardCode}`,
        primary: { label: 'Przyłóż kartę gracza', icon: 'card', action: 'scan-player' },
        secondaries: [],
        notices: [],
        extra: utilityAmountHtml(multiplier),
        tone: '',
      };
    }
  }

  if (state.phase === 'await_payment') {
    const payment = state.pendingPayment;
    const recipient = payment.toPlayerId ? getPlayer(state, payment.toPlayerId) : null;
    const field = payment.fieldIndex != null ? FIELD_BY_INDEX.get(payment.fieldIndex) : null;
    const canPay = player.balance >= payment.amount;
    const shortfall = Math.max(0, payment.amount - player.balance);
    let eyebrow = 'Płatność';
    let title = `Zapłać ${money(payment.amount)}`;
    let lead = '';
    const notices = [];
    const targetName = recipient ? esc(recipient.name) : 'bank';

    if (payment.reason === 'rent') {
      eyebrow = 'Opłata za postój';
      title = 'Czynsz za postój';
      lead = `Pole <b>${esc(field?.name ?? '')}</b> należy do <b>${targetName}</b>. ${canPay ? `Przyłóż swoją kartę (<b>${player.cardCode}</b>), aby zapłacić <b>${money(payment.amount)}</b>.` : `Brakuje ${money(shortfall)} do pełnej kwoty.`}`;
    } else if (payment.reason === 'tax') {
      eyebrow = 'Podatek';
      title = field?.name ?? 'Podatek';
      lead = `Przyłóż swoją kartę (<b>${player.cardCode}</b>), aby zapłacić <b>${money(payment.amount)}</b> do banku.${canPay ? '' : ` Brakuje ${money(shortfall)}.`}`;
    } else if (payment.reason === 'card') {
      eyebrow = `Karta · ${DECK_DEFINITIONS[payment.deck]?.name ?? 'zdarzenie'}`;
      title = `Zapłać ${money(payment.amount)}`;
      lead = `„${esc(payment.note)}” ${canPay ? 'Przyłóż kartę, aby zapłacić.' : `Brakuje ${money(shortfall)} zł.`}`;
    }

    if (!canPay) {
      const after = payment.reason === 'rent' && recipient
        ? `<b>${targetName}</b> przejmie całą gotówkę i posesje gracza.`
        : 'Posesje gracza wrócą do banku.';
      notices.push({ tone: 'danger', html: `Brakuje <b>${money(shortfall)}</b>. Po przyłożeniu karty <b>${esc(player.name)}</b> zbankrutuje. ${after}` });
    }

    return {
      eyebrow,
      title,
      lead,
      visual: transferHtml(player, recipient, payment.amount),
      steps: standardSteps(1),
      tag: field ? `Pole ${field.cardCode}` : 'Karta',
      primary: { label: canPay ? 'Przyłóż kartę gracza' : 'Przyłóż kartę i ogłoś bankructwo', icon: 'card', action: 'scan-player' },
      secondaries: [],
      notices,
      extra: '',
      tone: canPay ? '' : 'danger',
    };
  }

  if (state.phase === 'await_end') {
    const field = FIELD_BY_INDEX.get(player.position);
    const ownership = field ? state.ownership[field.index] : null;
    const houses = ownership?.houses ?? 0;
    const building = houses === 5 ? 'hotel' : houses > 0 ? `${houses} ${houses === 1 ? 'dom' : 'domy'}` : ownership?.mortgaged ? 'zastawione' : 'bez budynków';
    const ownField = field && ownership?.ownerId === player.id;
    const doubles = state.doubles ?? 0;
    const doubleLabel = doubles >= 2
      ? 'Trzeci dublet — idę do więzienia'
      : doubles === 1
        ? 'Dublet — rzucam jeszcze raz (2. z rzędu)'
        : 'Dublet — rzucam jeszcze raz';
    const secondaries = [];
    if (!player.inJail) {
      secondaries.push({ label: doubleLabel, icon: doubles >= 2 ? 'jail' : 'dice', action: 'extra-roll' });
    }
    secondaries.push({ label: 'Zarządzaj posesjami', icon: 'building', action: 'open-panel' });
    return {
      eyebrow: player.inJail ? 'Więzienie' : 'Koniec ruchu',
      title: player.inJail ? 'Tura w więzieniu' : 'Postój rozliczony',
      lead: player.inJail
        ? 'Tura w więzieniu jest rozliczona. Zakończ turę, aby przejść do następnego gracza.'
        : 'Możesz jeszcze coś zbudować, sprzedać albo zastawić w panelu. Jeśli wypadł dublet, wybierz dodatkowy rzut — aplikacja liczy dublety z rzędu i po trzecim sama wyśle cię do więzienia. W przeciwnym razie zakończ turę.',
      visual: field && ownField
        ? fieldTagHtml(field, `${houses === 5 ? '<b>hotel</b>' : houses > 0 ? `<b>${houses} ${houses === 1 ? 'dom' : 'domy'}</b>` : '<b>twoja posesja</b>'} · ${esc(building)}`)
        : '',
      steps: standardSteps(2),
      tag: field ? `Pole ${field.cardCode}` : 'Koniec tury',
      primary: { label: 'Zakończ turę', icon: 'arrowRight', action: 'end-turn' },
      secondaries,
      notices: [],
      extra: '',
      tone: '',
    };
  }

  return {
    eyebrow: 'Gra',
    title: 'Odśwież grę',
    lead: 'Nie udało się rozpoznać bieżącego kroku. Odśwież stronę, aby wrócić do gry.',
    visual: '',
    steps: [],
    tag: '',
    primary: null,
    secondaries: [],
    notices: [],
    extra: '',
    tone: '',
  };
}

function actionButton(button, variant = 'primary') {
  if (!button) return '';
  const classes = variant === 'secondary' ? 'btn btn--on-dark' : 'btn btn--primary';
  return `<button type="button" class="${classes}" data-action="${button.action}"${button.disabled ? ' disabled' : ''}>${icon(button.icon)}<span>${esc(button.label)}</span></button>`;
}

function renderGame() {
  const view = buildGameView();
  const player = currentPlayer(state);
  const phaseLabel = player.inJail && state.phase === 'await_move' ? 'Więzienie' : PHASE_LABELS[state.phase] ?? 'Gra';
  const notices = view.notices.map((notice) => `<div class="notice notice--${notice.tone}" role="${notice.tone === 'danger' ? 'alert' : 'status'}">${icon(notice.tone === 'danger' ? 'alert' : 'info')}<div>${notice.html}</div></div>`).join('');
  const logEntries = recentLogs(5);
  const logHtml = logEntries.length
    ? `<ul class="log-list">${renderLogItems(logEntries)}</ul>`
    : '<p class="micro">Tu pojawią się ruchy i płatności.</p>';

  app.innerHTML = `${gameTopbar('Autozapis')}
  <main class="game-wrap">
    <div class="turnbar">
      <div class="turnbar__player">${avatarHtml(player)}<div><span class="eyebrow">Tura ${state.turn} · ${esc(phaseLabel)}</span><strong>${esc(player.name)}</strong></div></div>
      <div class="turnbar__cash"><span>Gotówka</span><strong>${money(player.balance)}</strong></div>
    </div>
    <div class="game-grid">
      <div class="game-col">
        <section class="stage${view.tone ? ` stage--${view.tone}` : ''}" data-phase="${state.phase}" aria-label="Bieżące zadanie">
          <div class="stage__top"><div class="steps">${renderSteps(view.steps)}</div><span class="stage__code">${esc(view.tag)}</span></div>
          <div class="stage__main">
            <div class="stage__copy"><p class="eyebrow">${esc(view.eyebrow)}</p><h1>${esc(view.title)}</h1><div class="stage__lead">${view.lead}</div></div>
            ${view.visual ? `<div class="stage__visual">${view.visual}</div>` : ''}
          </div>
          ${notices}
          ${view.extra ? `<div class="stage__extra">${view.extra}</div>` : ''}
          <div class="stage__actions">${actionButton(view.primary)}${(view.secondaries ?? []).map((button) => actionButton(button, 'secondary')).join('')}</div>
        </section>
        ${renderPlayers()}
      </div>
      <div class="game-side">
        <section class="panel-card" aria-labelledby="board-title">
          <div class="panel-card__head"><h2 id="board-title">Plansza</h2><span>Podgląd na żywo</span></div>
          ${renderMiniBoard()}
        </section>
        ${renderPlayerHand()}
        <section class="panel-card" aria-labelledby="log-title">
          <div class="panel-card__head"><h2 id="log-title">Ostatnie zdarzenia</h2><span>${state.log.length} ${state.log.length === 1 ? 'wpis' : 'wpisów'}</span></div>
          ${logHtml}
          <div class="log-card__more"><button type="button" class="linkbtn" data-action="open-history">Pełna historia</button></div>
        </section>
      </div>
    </div>
  </main>`;
}

// ---------------------------------------------------------------------------
// Koniec gry
// ---------------------------------------------------------------------------

function renderFinished() {
  const winner = (state.winnerId ? getPlayer(state, state.winnerId) : null) ?? activePlayers(state)[0] ?? state.players[0];
  const ranked = [...state.players].sort((a, b) => {
    const winnerDiff = Number(b.id === winner?.id) - Number(a.id === winner?.id);
    if (winnerDiff !== 0) return winnerDiff;
    const activeDiff = Number(b.active) - Number(a.active);
    if (activeDiff !== 0) return activeDiff;
    return b.balance - a.balance;
  });
  const results = ranked.map((player) => {
    const count = playerProperties(state, player.id).length;
    const meta = player.id === winner?.id ? 'Zwycięzca' : player.active ? 'Przy stole' : 'Bankrut';
    return `<div class="result-row${player.id === winner?.id ? ' is-winner' : ''}${player.active ? '' : ' is-out'}">
      ${avatarHtml(player)}
      <div class="result-row__main"><div class="result-row__name">${esc(player.name)}</div><div class="result-row__meta">${meta} · ${count} ${pluralProperties(count)}</div></div>
      <div class="result-row__cash">${money(player.balance)}</div>
    </div>`;
  }).join('');
  const logs = recentLogs(8);

  app.innerHTML = `<header class="topbar"><div class="topbar__inner">
      <div class="brand">${brandMark()}MONO HYBRYDA</div>
      <div class="topbar__side"><button type="button" class="btn btn--ghost btn--sm" data-action="open-print" data-tab="board">${icon('printer')}<span>Drukuj</span></button></div>
    </div></header>
    <main class="finished">
      <section class="finish-hero">
        <div class="finish-badge">${icon('trophy')}</div>
        <p class="eyebrow">Koniec gry</p>
        <h1>${esc(winner?.name ?? 'Koniec')} wygrywa!</h1>
        <p>Ostatni gracz przy stole. Gotówka: <b>${money(winner?.balance ?? 0)}</b>.</p>
        <div class="finish-actions">
          <button type="button" class="btn btn--primary btn--xl" data-action="new-game-from-finished">${icon('plus')}<span>Nowa gra</span></button>
          <button type="button" class="btn btn--on-dark btn--xl" data-action="go-landing">${icon('arrowLeft')}<span>Wróć do startu</span></button>
        </div>
      </section>
      <div class="finish-grid">
        <section class="results-card" aria-labelledby="results-title"><h2 id="results-title">Wyniki</h2>${results}</section>
        <section class="finish-log" aria-labelledby="finish-log-title"><h2 id="finish-log-title">Ostatnie zdarzenia</h2><ul class="log-list">${renderLogItems(logs)}</ul></section>
      </div>
    </main>`;
}

// ---------------------------------------------------------------------------
// Podgląd i druk zestawu
// ---------------------------------------------------------------------------

function replaceHash(hash) {
  try {
    window.history.replaceState(null, '', hash ? `#${hash}` : window.location.pathname + window.location.search);
  } catch (error) {
    console.warn('Nie udało się zmienić adresu widoku.', error);
  }
}

function fitPrintPreviews() {
  window.requestAnimationFrame(() => {
    document.querySelectorAll('#print-doc .paper-wrap').forEach((wrap) => {
      const paper = wrap.querySelector('.paper');
      if (!paper) return;
      const scale = wrap.clientWidth / paper.offsetWidth;
      paper.style.transform = `scale(${scale})`;
    });
  });
}

function renderPrintView() {
  const tab = PRINT_TABS.find((item) => item.id === ui.printTab) ?? PRINT_TABS[0];
  const variant = PRINT_VARIANTS.find((item) => item.id === ui.printVariant) ?? PRINT_VARIANTS[0];
  app.innerHTML = `<div class="print-view">
    <header class="print-bar">
      <button type="button" class="btn btn--ghost" data-action="print-back">${icon('arrowLeft')}<span>Wróć</span></button>
      <div class="print-bar__title"><p class="eyebrow">Drukowanie · MONO HYBRYDA</p><h1>Zestaw do gry</h1></div>
      <button type="button" class="btn btn--primary" data-action="print-now">${icon('printer')}<span>Drukuj / PDF</span></button>
    </header>
    <div class="print-tabs" role="tablist" aria-label="Co wydrukować">
      ${PRINT_TABS.map((item) => `<button type="button" role="tab" aria-selected="${item.id === tab.id}" class="print-tab${item.id === tab.id ? ' is-active' : ''}" data-action="print-tab" data-tab="${item.id}">${esc(item.label)} <small>${esc(item.meta)}</small></button>`).join('')}
    </div>
    <div class="print-variants" role="group" aria-label="Wersja wydruku">
      ${PRINT_VARIANTS.map((item) => `<button type="button" aria-pressed="${item.id === variant.id}" class="print-tab print-tab--variant${item.id === variant.id ? ' is-active' : ''}" data-action="print-variant" data-variant="${item.id}">${esc(item.label)} <small>${esc(item.meta)}</small></button>`).join('')}
    </div>
    <p class="print-help">${esc(tab.help)} ${esc(variant.note)} <strong>W oknie drukowania wyłącz nagłówki i stopki</strong> oraz włącz tło i grafiki, jeśli przeglądarka tego wymaga.</p>
    <div class="print-doc print-doc--${variant.id}" id="print-doc">${renderPrintDoc(tab.id, variant.id)}</div>
    <div class="print-foot">
      <button type="button" class="btn btn--ghost" data-action="print-back">${icon('arrowLeft')}<span>Wróć do aplikacji</span></button>
      <button type="button" class="btn btn--primary" data-action="print-now">${icon('printer')}<span>Drukuj / PDF</span></button>
    </div>
  </div>`;
  fitPrintPreviews();
  if (document.fonts?.ready) document.fonts.ready.then(fitPrintPreviews).catch(() => {});
}

async function openPrint(tab = 'board') {
  const nextTab = PRINT_TABS.some((item) => item.id === tab) ? tab : 'board';
  if (ui.screen !== 'print') ui.returnScreen = ui.screen;
  await closeOverlay();
  ui.printTab = nextTab;
  ui.screen = 'print';
  replaceHash(`druk/${HASH_BY_TAB[nextTab]}`);
  renderApp();
  window.scrollTo(0, 0);
}

function printTabAction(tab) {
  if (!PRINT_TABS.some((item) => item.id === tab)) return;
  ui.printTab = tab;
  replaceHash(`druk/${HASH_BY_TAB[tab]}`);
  renderApp();
  window.scrollTo(0, 0);
}

function printVariantAction(variant) {
  if (!PRINT_VARIANTS.some((item) => item.id === variant)) return;
  ui.printVariant = variant;
  renderApp();
}

function printBack() {
  const target = ui.returnScreen ?? 'landing';
  ui.screen = target === 'lobby' && state.players.length === 0 ? 'landing' : target;
  if (ui.screen === 'game' && state.status === 'lobby') ui.screen = screenFromState();
  ui.returnScreen = screenFromState();
  replaceHash('');
  renderApp();
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------------------
// Nakładki: zamykanie, potwierdzenia, pomoc, panel boczny
// ---------------------------------------------------------------------------

async function closeOverlay() {
  const current = activeOverlay;
  if (!current) return;
  activeOverlay = null;
  scanConfig = null;
  scanProcessing = false;
  if (current.type === 'scanner') await stopCamera();
  overlayRoot.innerHTML = '';
  document.body.classList.remove('overlay-open');
}

function openRules() {
  return closeOverlay().then(() => {
    overlayRoot.innerHTML = `<div class="modal-layer">
      <div class="modal modal--wide" role="dialog" aria-modal="true" aria-labelledby="rules-title" tabindex="-1">
        <button type="button" class="iconbtn iconbtn--sm modal__close" data-action="close-overlay" aria-label="Zamknij pomoc">${icon('close')}</button>
        <div class="modal__badge">${icon('info')} Pomoc</div>
        <h2 id="rules-title">Jak grać z telefonem</h2>
        <p>Telefon jest wspólnym bankiem i sędzią. Nie trzeba klikać „kup” ani „pobierz opłatę” — wystarczy skanować karty.</p>
        <div class="rules">
          <div class="rules__item"><span>${icon('dice')}</span><div><b>Rzut i skan pola</b><span>Rzuć prawdziwymi kostkami, przesuń pionek i zeskanuj kartę pola, na którym stanął. Aplikacja rozliczy postój. Pieniądze za przejście przez Start doda sama, gdy zeskanujesz pole o niższym numerze niż poprzednie.</span></div></div>
          <div class="rules__item"><span>${icon('card')}</span><div><b>Zakup posesji i licytacja</b><span>Gdy pole nie ma właściciela, aplikacja od razu poprosi o twoją kartę gracza. Przyłóż ją, a pieniądze znikną z salda i posesja będzie twoja. Możesz też wybrać „Nie kupuję” — wtedy pole trafia na licytację. Aplikacja pokazuje, kto licytuje, a ten gracz wpisuje kwotę i podbija albo się wycofuje. Ostatnia oferta wygrywa i gracz płaci ją od razu.</span></div></div>
          <div class="rules__item"><span>${icon('users')}</span><div><b>Czynsz za postój</b><span>Gdy staniesz na cudzym polu, zeskanuj kartę pola (może to zrobić właściciel). Aplikacja policzy czynsz i sama poprosi o twoją kartę gracza. Przyłóż ją, aby zapłacić. Przy mediach sam wpisz kwotę czynszu z rzutu kostkami i przyłóż kartę.</span></div></div>
          <div class="rules__item"><span>${icon('jail')}</span><div><b>Dublet i więzienie</b><span>Po rozliczeniu postoju wybierz „Dublet — rzucam jeszcze raz”, jeśli kostki pokazały dublet. Aplikacja liczy dublety z rzędu: trzeci dublet automatycznie wysyła gracza do więzienia i kończy turę. W więzieniu dublet zwalnia od razu, a bez dubletu możesz przyłożyć kartę gracza i zapłacić 50 zł kaucji. Potem zeskanuj pole, na którym stanął pionek.</span></div></div>
          <div class="rules__item"><span>${icon('spark')}</span><div><b>Karty, podatki, bankructwo</b><span>Pola Szansa i Kasa Społeczna losują kartę w aplikacji. Podatki i karty z opłatą rozliczysz kartą gracza — skaner otworzy się sam. Gdy brakuje gotówki, gracz bankrutuje.</span></div></div>
          <div class="rules__item"><span>${icon('building')}</span><div><b>Panel gry</b><span>Budowa, sprzedaż, zastaw i wykup są w panelu. Możesz z nich korzystać na początku tury i po rozliczeniu postoju. Tam też jest druk zestawu i pełna historia.</span></div></div>
        </div>
        <p class="rules__note">Prototyp nie ma ręcznych korekt salda ani handlu między graczami. Kamera działa przez HTTPS; gdy jej nie ma, wpisz kod z karty lub wybierz zdjęcie QR.</p>
        <div class="modal__actions"><button type="button" class="btn btn--primary" data-action="close-overlay">Rozumiem</button></div>
      </div>
    </div>`;
    activeOverlay = { type: 'modal' };
    document.body.classList.add('overlay-open');
    const layer = overlayRoot.querySelector('.modal-layer');
    layer.addEventListener('click', (event) => {
      if (event.target === layer) closeOverlay();
    });
    overlayRoot.querySelector('.modal')?.focus();
  });
}

function openConfirm({ title, text, confirmLabel = 'Potwierdź', cancelLabel = 'Anuluj', danger = false, onConfirm }) {
  return closeOverlay().then(() => {
    overlayRoot.innerHTML = `<div class="modal-layer">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title" tabindex="-1">
        <button type="button" class="iconbtn iconbtn--sm modal__close" data-action="close-overlay" aria-label="Zamknij">${icon('close')}</button>
        <div class="modal__badge">${icon(danger ? 'alert' : 'info')} Potwierdzenie</div>
        <h2 id="confirm-title">${esc(title)}</h2>
        <p>${text}</p>
        <div class="modal__actions">
          <button type="button" class="btn btn--ghost" data-action="close-overlay">${esc(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? 'btn--danger' : 'btn--primary'}" id="confirm-ok">${esc(confirmLabel)}</button>
        </div>
      </div>
    </div>`;
    activeOverlay = { type: 'modal' };
    document.body.classList.add('overlay-open');
    const layer = overlayRoot.querySelector('.modal-layer');
    layer.addEventListener('click', (event) => {
      if (event.target === layer) closeOverlay();
    });
    const ok = overlayRoot.querySelector('#confirm-ok');
    ok.focus();
    ok.addEventListener('click', async () => {
      await closeOverlay();
      onConfirm?.();
    });
  });
}

function openNameDialog(cardNumber) {
  const card = PLAYER_CARDS[cardNumber - 1];
  if (!card) return;
  return closeOverlay().then(() => {
    overlayRoot.innerHTML = `<div class="modal-layer">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="name-title" tabindex="-1">
        <button type="button" class="iconbtn iconbtn--sm modal__close" data-action="close-overlay" aria-label="Zamknij">${icon('close')}</button>
        <div class="modal__badge">${icon('card')} Karta ${card.cardCode} rozpoznana</div>
        <h2 id="name-title">Kto siada do gry?</h2>
        <p>Wpisz imię gracza. Karta <b>${card.cardCode}</b> będzie od teraz jego kartą płatniczą.</p>
        <form id="name-form" novalidate>
          <label class="field-label" for="player-name">Imię gracza</label>
          <input class="text-input" id="player-name" name="name" type="text" maxlength="20" autocomplete="off" placeholder="np. Anna" aria-describedby="name-error">
          <p class="form-error" id="name-error" role="alert" hidden></p>
          <div class="modal__actions">
            <button type="button" class="btn btn--ghost" data-action="close-overlay">Anuluj</button>
            <button type="submit" class="btn btn--primary">${icon('check')}<span>Dodaj gracza</span></button>
          </div>
        </form>
      </div>
    </div>`;
    activeOverlay = { type: 'modal' };
    document.body.classList.add('overlay-open');
    const layer = overlayRoot.querySelector('.modal-layer');
    const input = overlayRoot.querySelector('#player-name');
    const error = overlayRoot.querySelector('#name-error');
    const form = overlayRoot.querySelector('#name-form');
    layer.addEventListener('click', (event) => {
      if (event.target === layer) closeOverlay();
    });
    input.focus();
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const result = addPlayer(state, cardNumber, input.value);
      if (!result.ok) {
        error.textContent = result.error;
        error.hidden = false;
        input.focus();
        return;
      }
      const player = result.player;
      await closeOverlay();
      commit();
      showToast(`${player.name} dołącza do gry (karta ${player.cardCode}).`);
    });
  });
}

function manageActionState(field, ownership, player, canManage) {
  const groupFields = field.type === 'property' ? FIELDS.filter((item) => item.group === field.group) : [];
  const groupOwnership = groupFields.map((item) => state.ownership[item.index]).filter(Boolean);
  const fullGroup = field.type === 'property' && ownsFullGroup(state, player.id, field.group);
  const anyMortgaged = groupOwnership.some((item) => item.mortgaged);
  const anyBuildings = groupOwnership.some((item) => item.houses > 0);
  const minHouses = groupOwnership.length ? Math.min(...groupOwnership.map((item) => item.houses)) : 0;
  const maxOtherHouses = Math.max(0, ...groupFields.filter((item) => item.index !== field.index).map((item) => state.ownership[item.index]?.houses ?? 0));
  const canBuild = canManage && field.type === 'property' && !ownership.mortgaged && fullGroup && !anyMortgaged && ownership.houses < 5 && ownership.houses <= minHouses && player.balance >= field.houseCost;
  const canSell = canManage && field.type === 'property' && ownership.houses > 0 && ownership.houses >= maxOtherHouses;
  const canMortgage = canManage && !ownership.mortgaged && !anyBuildings;
  const buyBackCost = mortgageCost(field);
  const canUnmortgage = canManage && ownership.mortgaged && player.balance >= buyBackCost;
  return { canBuild, canSell, canMortgage, canUnmortgage, buyBackCost };
}

function manageItemHtml(field, player, canManage) {
  const ownership = state.ownership[field.index];
  if (!ownership) return '';
  const rent = calculateRent(state, field.index);
  const actions = manageActionState(field, ownership, player, canManage);
  const badge = ownership.mortgaged
    ? '<span class="badge badge--warn">Zastawione</span>'
    : field.type === 'property' && ownership.houses === 5
      ? '<span class="badge badge--gold">Hotel</span>'
      : field.type === 'property' && ownership.houses > 0
        ? `<span class="badge">${ownership.houses} ${ownership.houses === 1 ? 'dom' : 'domy'}</span>`
        : '';
  const rentText = ownership.mortgaged
    ? '<b>Brak czynszu</b> · pole zastawione'
    : field.type === 'utility'
      ? `<b>Czynsz: ${esc(rent.label)}</b>`
      : `<b>Czynsz: ${money(rent.amount)}</b> · ${esc(rent.label)}`;
  const buttons = [];

  if (field.type === 'property') {
    const buildLabel = ownership.houses === 4 ? `Hotel · ${money(field.houseCost)}` : `Dom · ${money(field.houseCost)}`;
    buttons.push(`<button type="button" class="btn btn--dark" data-action="panel-build" data-index="${field.index}"${actions.canBuild ? '' : ' disabled'}>${icon('plus')}<span>${esc(buildLabel)}</span></button>`);
    if (ownership.houses > 0) {
      const refund = Math.round(field.houseCost / 2);
      buttons.push(`<button type="button" class="btn btn--ghost" data-action="panel-sell" data-index="${field.index}"${actions.canSell ? '' : ' disabled'}>${icon('minus')}<span>Sprzedaj · +${money(refund)}</span></button>`);
    }
  }

  if (ownership.mortgaged) {
    buttons.push(`<button type="button" class="btn btn--ghost" data-action="panel-unmortgage" data-index="${field.index}"${actions.canUnmortgage ? '' : ' disabled'}>${icon('lock')}<span>Wykup · −${money(actions.buyBackCost)}</span></button>`);
  } else {
    buttons.push(`<button type="button" class="btn btn--ghost" data-action="panel-mortgage" data-index="${field.index}"${actions.canMortgage ? '' : ' disabled'}>${icon('lock')}<span>Zastaw · +${money(field.mortgage)}</span></button>`);
  }

  return `<article class="manage-item">
    <div class="manage-item__head">
      <span class="manage-item__strip" style="--fc:${field.color}"></span>
      <div class="manage-item__info">
        <div class="manage-item__kicker">${field.cardCode} · ${esc(field.groupName)}</div>
        <div class="manage-item__name">${esc(field.name)} ${badge}</div>
        <div class="manage-item__rent">${rentText}</div>
      </div>
    </div>
    <div class="manage-item__actions">${buttons.join('')}</div>
  </article>`;
}

function panelTemplate() {
  const player = currentPlayer(state);
  if (!player) return '';
  const canManage = canManageNow(state);
  const properties = playerProperties(state, player.id).sort((a, b) => a.index - b.index);
  const manageList = properties.length
    ? `<div class="manage-list">${properties.map((field) => manageItemHtml(field, player, canManage)).join('')}</div>`
    : `<div class="manage-empty">${icon('building')}<span>Nie masz jeszcze posesji. Kup pierwszą, skanując kartę pola, na którym stanie pionek.</span></div>`;
  const hint = canManage
    ? 'Buduj równomiernie w całej grupie kolorów. Sprzedaż i zastaw działają od razu.'
    : 'Teraz trwa płatność albo decyzja. Posesjami zarządzisz na początku tury lub po rozliczeniu postoju.';
  const allPlayers = state.players.map((item) => {
    const count = playerProperties(state, item.id).length;
    const meta = `${item.cardCode} · ${count} ${pluralProperties(count)}${item.active ? '' : ' · bankrut'}`;
    return `<div class="panel-player${item.active ? '' : ' is-out'}">${avatarHtml(item, true)}<div class="panel-player__main"><span class="panel-player__name">${esc(item.name)}${item.id === player.id ? ' (ty)' : ''}</span><span class="panel-player__meta">${esc(meta)}</span></div><span class="panel-player__cash">${money(item.balance)}</span></div>`;
  }).join('');

  return `<div class="panel-backdrop" data-action="close-overlay"></div>
  <aside class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title" tabindex="-1">
    <header class="panel__head">
      <div><p class="eyebrow">Opcje dodatkowe</p><h2 id="panel-title">Panel gry</h2></div>
      <button type="button" class="iconbtn" data-action="close-overlay" aria-label="Zamknij panel">${icon('close')}</button>
    </header>
    <div class="panel__body">
      <section class="panel__section">
        <h3 class="panel__section-title"><span>Twoje posesje</span><span class="pill">${esc(player.name)} · ${money(player.balance)}</span></h3>
        <p class="panel__hint">${esc(hint)}</p>
        ${manageList}
      </section>
      <section class="panel__section">
        <h3 class="panel__section-title">Wszyscy gracze</h3>
        <div class="panel-players">${allPlayers}</div>
        <details class="panel__details"${ui.panelHistoryOpen ? ' open' : ''}>
          <summary>Historia ruchów (${state.log.length})</summary>
          <div class="panel-log"><ul class="log-list">${renderLogItems([...state.log].reverse())}</ul></div>
        </details>
      </section>
      <section class="panel__section">
        <h3 class="panel__section-title">Poza grą</h3>
        <div class="panel__utilities">
          <button type="button" class="btn btn--ghost" data-action="panel-print">${icon('printer')}<span>Drukuj zestaw</span></button>
          <button type="button" class="btn btn--ghost" data-action="panel-rules">${icon('info')}<span>Zasady i pomoc</span></button>
          <button type="button" class="btn btn--ghost" data-action="panel-new-game">${icon('plus')}<span>Nowa gra</span></button>
        </div>
      </section>
    </div>
    <footer class="panel__foot">Gra zapisuje się automatycznie na tym telefonie</footer>
  </aside>`;
}

function renderPanel(preserveScroll = false) {
  const previous = preserveScroll ? overlayRoot.querySelector('.panel__body')?.scrollTop ?? 0 : 0;
  overlayRoot.innerHTML = panelTemplate();
  document.body.classList.add('overlay-open');
  const panel = overlayRoot.querySelector('.panel');
  const body = panel?.querySelector('.panel__body');
  if (!panel || !body) return;
  body.scrollTop = previous;
  if (ui.panelHistoryOpen) {
    const details = panel.querySelector('.panel__details');
    if (details) {
      details.open = true;
      details.addEventListener('toggle', () => {
        ui.panelHistoryOpen = details.open;
      });
      if (!preserveScroll) window.requestAnimationFrame(() => {
        body.scrollTop = body.scrollHeight;
      });
    }
  }
}

async function openPanel({ history = false } = {}) {
  await closeOverlay();
  ui.panelHistoryOpen = history;
  activeOverlay = { type: 'panel' };
  renderPanel();
  overlayRoot.querySelector('.panel')?.focus({ preventScroll: true });
}

async function handlePanelAction(action, index) {
  const field = FIELD_BY_INDEX.get(Number(index));
  if (!field) return;
  let result;
  let message = '';
  if (action === 'panel-build') {
    result = buildHouse(state, field.index);
    if (result.ok) message = result.houses === 5 ? `Hotel na polu ${field.name} stoi.` : `Budowa na polu ${field.name} zakończona.`;
  } else if (action === 'panel-sell') {
    result = sellBuilding(state, field.index);
    if (result.ok) message = `Sprzedano budynek na polu ${field.name}.`;
  } else if (action === 'panel-mortgage') {
    result = mortgageProperty(state, field.index);
    if (result.ok) message = `Pole ${field.name} jest zastawione.`;
  } else if (action === 'panel-unmortgage') {
    result = unmortgageProperty(state, field.index);
    if (result.ok) message = `Zastaw z pola ${field.name} zdjęty.`;
  } else {
    return;
  }
  if (!result.ok) {
    showToast(result.error, 'error');
    return;
  }
  saveState();
  renderApp();
  renderPanel(true);
  showToast(message);
}

// ---------------------------------------------------------------------------
// Skaner QR: kamera, zdjęcie QR i kod ręczny
// ---------------------------------------------------------------------------

function cameraSelectValue() {
  return cameraPref.deviceId ? `device:${cameraPref.deviceId}` : `facing:${cameraPref.facingMode}`;
}

function cameraOptionsHtml(devices) {
  const selected = cameraSelectValue();
  const sel = (value) => (value === selected ? ' selected' : '');
  const items = [
    `<option value="facing:environment"${sel('facing:environment')}>Tylna kamera (telefon)</option>`,
    `<option value="facing:user"${sel('facing:user')}>Przednia kamera (telefon leży na stole)</option>`,
  ];
  if (devices.length) {
    const deviceOptions = devices.map((device, index) => {
      const label = device.label || `Kamera ${index + 1}`;
      const value = `device:${device.deviceId}`;
      return `<option value="${esc(value)}"${sel(value)}>${esc(label)}</option>`;
    }).join('');
    items.push(`<optgroup label="Wykryte kamery">${deviceOptions}</optgroup>`);
  } else if (cameraPref.deviceId) {
    const value = `device:${cameraPref.deviceId}`;
    items.push(`<option value="${esc(value)}"${sel(value)}>Zapisana kamera</option>`);
  }
  return items.join('');
}

function cameraConstraint() {
  if (cameraPref.deviceId) return { deviceId: { exact: cameraPref.deviceId } };
  return { facingMode: cameraPref.facingMode };
}

async function refreshCameraList(session, run = null) {
  if (!navigator.mediaDevices?.enumerateDevices) return;
  let devices = [];
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    devices = all.filter((device) => device.kind === 'videoinput');
  } catch (error) {
    return;
  }
  if (activeOverlay?.type !== 'scanner' || activeOverlay.session !== session) return;
  if (run != null && run !== cameraRun) return;
  if (cameraPref.deviceId && devices.length && !devices.some((device) => device.deviceId === cameraPref.deviceId)) {
    cameraPref = { facingMode: cameraPref.facingMode, deviceId: '' };
    saveCameraPref();
  }
  const select = overlayRoot.querySelector('#camera-select');
  if (!select) return;
  const active = document.activeElement === select;
  select.innerHTML = cameraOptionsHtml(devices);
  select.value = cameraSelectValue();
  if (select.value !== cameraSelectValue()) select.selectedIndex = 0;
  if (active) select.focus({ preventScroll: true });
}

function applyCameraChoice(raw) {
  if (raw.startsWith('device:')) {
    cameraPref = { ...cameraPref, deviceId: raw.slice(7) };
  } else if (raw === 'facing:user' || raw === 'facing:environment') {
    cameraPref = { facingMode: raw.slice(7), deviceId: '' };
  } else {
    return;
  }
  saveCameraPref();
  if (activeOverlay?.type === 'scanner') startCamera(activeOverlay.session);
}

function scannerOptionsHtml() {
  if (state.status !== 'playing') return '';
  const view = buildGameView();
  const options = (view.secondaries ?? []).filter(
    (button) => !['scan-field', 'scan-player', 'scan-jail-bail'].includes(button.action),
  );
  return options
    .map((button) => `<button type="button" class="btn btn--on-dark btn--sm" data-action="scanner-option" data-option="${button.action}">${icon(button.icon)}<span>${esc(button.label)}</span></button>`)
    .join('');
}

function scannerHtml(config) {
  const inGame = state.status === 'playing';
  const player = inGame ? currentPlayer(state) : null;
  const options = scannerOptionsHtml();
  const side = inGame
    ? `<aside class="scanner__side">
        <div class="scanner__side-head"><span>Plansza</span><span>${esc(player?.name ?? '')}</span></div>
        <div class="scanner__board">${renderMiniBoard()}</div>
        ${options ? `<div class="scanner__side-head scanner__side-head--gap"><span>Skróty</span></div><div class="scanner__options">${options}</div>` : ''}
      </aside>`
    : '';
  return `<div class="scanner is-loading" role="dialog" aria-modal="true" aria-labelledby="scanner-title" tabindex="-1">
    <div class="scanner__inner${inGame ? ' is-wide' : ''}">
      <div class="scanner__top">
        <div><p class="eyebrow">Skaner QR</p><h2 id="scanner-title">${esc(config.title)}</h2></div>
        <button type="button" class="iconbtn iconbtn--light" data-action="close-overlay" aria-label="Zamknij skaner">${icon('close')}</button>
      </div>
      <div class="scanner__layout${inGame ? ' has-side' : ''}">
        <div class="scanner__col">
          <p class="scanner__hint">${config.hint}</p>
          <div class="scanner__stage">
            <div id="qr-reader"></div>
            <div class="scanner__placeholder"><span class="spinner" aria-hidden="true"></span><span>Uruchamiam kamerę…</span></div>
            <div class="scanner__frame" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
            <div class="scanner__status" hidden>Trzymaj kod w ramce</div>
          </div>
          <p class="scanner__error" id="scanner-error" role="alert" hidden></p>
          <form class="scanner__manual" id="scanner-manual-form" novalidate>
            <label for="scanner-manual-input">${esc(config.manualLabel || 'Kod z karty')}<span>${esc(config.manualHint || 'np. F07 lub P1')}</span></label>
            <div class="scanner__manual-row">
              <input id="scanner-manual-input" name="code" type="text" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc(config.manualPlaceholder || 'F07')}" aria-describedby="scanner-error">
              <button type="submit">OK</button>
            </div>
          </form>
          <div class="scanner__tools">
            <button type="button" class="btn btn--on-dark btn--sm" data-action="scanner-file">${icon('image')}<span>Wybierz zdjęcie QR</span></button>
            <button type="button" class="btn btn--on-dark btn--sm" data-action="scanner-retry" hidden>${icon('camera')}<span>Włącz kamerę</span></button>
            <label class="scanner__camera"><span>Kamera</span><select id="camera-select" aria-label="Wybierz kamerę">${cameraOptionsHtml([])}</select></label>
            <input type="file" id="qr-file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true">
          </div>
        </div>
        ${side}
      </div>
      <p class="scanner__foot">Kamera działa przez HTTPS (lub localhost). Kod wpisany ręcznie i zdjęcie QR zadziałają zawsze.</p>
    </div>
  </div>`;
}

async function openScanner(config) {
  await closeOverlay();
  scanConfig = config;
  scanProcessing = false;
  const session = Symbol('scan');
  overlayRoot.innerHTML = scannerHtml(config);
  activeOverlay = { type: 'scanner', session };
  document.body.classList.add('overlay-open');
  const scannerEl = overlayRoot.querySelector('.scanner');
  const input = overlayRoot.querySelector('#scanner-manual-input');
  const form = overlayRoot.querySelector('#scanner-manual-form');
  const fileInput = overlayRoot.querySelector('#qr-file');
  const cameraSelect = overlayRoot.querySelector('#camera-select');
  scannerEl?.focus({ preventScroll: true });
  cameraSelect?.addEventListener('change', () => applyCameraChoice(cameraSelect.value));
  refreshCameraList(session);

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    handleRawCode(input?.value ?? '', session).then((ok) => {
      if (!ok && input && activeOverlay?.session === session) {
        input.focus();
        input.select();
      }
    });
  });
  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) scanFromFile(file, session);
  });

  await startCamera(session);
}

function cameraErrorMessage(error) {
  if (window.isSecureContext === false) {
    return 'Kamera wymaga połączenia HTTPS. Na darmowym hostingu statycznym lub localhost działa od razu. Wpisz kod z karty albo wybierz zdjęcie QR.';
  }
  const name = error?.name ?? '';
  const text = String(error?.message ?? '');
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || /permission|denied/i.test(text)) {
    return 'Brak dostępu do kamery. Zezwól na kamerę w ustawieniach przeglądarki albo wpisz kod z karty ręcznie.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return 'Nie znaleziono kamery. Wpisz kod z karty ręcznie albo wybierz zdjęcie QR.';
  }
  if (name === 'CameraTimeout') {
    return 'Kamera nie odpowiedziała. Sprawdź zgodę na kamerę w przeglądarce, wpisz kod z karty albo wybierz zdjęcie QR.';
  }
  if (/secure|https/i.test(text)) {
    return 'Kamera wymaga połączenia HTTPS. Wpisz kod z karty albo wybierz zdjęcie QR.';
  }
  return 'Nie udało się uruchomić kamery. Wpisz kod z karty ręcznie albo wybierz zdjęcie QR.';
}

function showCameraError(session, message) {
  if (activeOverlay?.session !== session) return;
  const scannerEl = overlayRoot.querySelector('.scanner');
  if (!scannerEl) return;
  scannerEl.classList.remove('is-loading', 'is-file');
  scannerEl.classList.add('is-error');
  const placeholder = scannerEl.querySelector('.scanner__placeholder');
  const statusEl = scannerEl.querySelector('.scanner__status');
  const errorEl = scannerEl.querySelector('.scanner__error');
  const retry = scannerEl.querySelector('[data-action="scanner-retry"]');
  if (placeholder) {
    placeholder.hidden = false;
    placeholder.innerHTML = `${icon('camera')}<span></span>`;
    placeholder.querySelector('span').textContent = message;
  }
  if (statusEl) statusEl.hidden = true;
  if (errorEl) errorEl.hidden = true;
  if (retry) retry.hidden = false;
}

function showScanError(message, session) {
  if (activeOverlay?.session !== session) return;
  const errorEl = overlayRoot.querySelector('.scanner__error');
  if (!errorEl) return;
  errorEl.innerHTML = `${icon('alert')}<span></span>`;
  errorEl.querySelector('span').textContent = message;
  errorEl.hidden = false;
}

function hideScanError() {
  const errorEl = overlayRoot.querySelector('.scanner__error');
  if (errorEl) errorEl.hidden = true;
}

async function stopCamera() {
  cameraRun += 1;
  cameraActive = false;
  const instance = qrScanner;
  qrScanner = null;
  if (!instance) return;
  try {
    await instance.stop();
  } catch (error) {
    // Kamera mogła już być zatrzymana — to nie jest błąd dla użytkownika.
  }
  try {
    instance.clear();
  } catch (error) {
    // Element mógł już zostać usunięty z dokumentu.
  }
}

async function startCamera(session) {
  if (activeOverlay?.type !== 'scanner' || activeOverlay.session !== session) return;
  const scannerEl = overlayRoot.querySelector('.scanner');
  if (!scannerEl) return;
  const stage = scannerEl.querySelector('.scanner__stage');
  const placeholder = scannerEl.querySelector('.scanner__placeholder');
  const statusEl = scannerEl.querySelector('.scanner__status');
  const errorEl = scannerEl.querySelector('.scanner__error');
  const retry = scannerEl.querySelector('[data-action="scanner-retry"]');

  await stopCamera();
  if (activeOverlay?.session !== session || !stage) return;
  const run = ++cameraRun;
  scannerEl.classList.remove('is-error', 'is-file');
  scannerEl.classList.add('is-loading');
  if (placeholder) {
    placeholder.hidden = false;
    placeholder.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>Uruchamiam kamerę…</span>';
  }
  if (statusEl) statusEl.hidden = true;
  if (errorEl) errorEl.hidden = true;
  if (retry) retry.hidden = true;

  if (!navigator.mediaDevices?.getUserMedia) {
    showCameraError(session, 'Kamera wymaga połączenia HTTPS (lub localhost). Wpisz kod z karty albo wybierz zdjęcie QR.');
    return;
  }
  if (typeof window.Html5Qrcode !== 'function' || !window.Html5QrcodeSupportedFormats) {
    showCameraError(session, 'Nie udało się wczytać modułu kamery. Wpisz kod z karty ręcznie albo wybierz zdjęcie QR.');
    return;
  }

  let instance = null;
  try {
    const stageWidth = stage.clientWidth || 320;
    const boxSize = Math.max(180, Math.min(260, Math.floor(stageWidth * 0.68)));
    instance = new window.Html5Qrcode('qr-reader', {
      formatsToSupport: [window.Html5QrcodeSupportedFormats.QR_CODE],
      verbose: false,
    });
    qrScanner = instance;
    let startTimer = null;
    const timeout = new Promise((_, reject) => {
      startTimer = window.setTimeout(() => {
        const timeoutError = new Error('Kamera nie odpowiedziała w wyznaczonym czasie.');
        timeoutError.name = 'CameraTimeout';
        reject(timeoutError);
      }, 9000);
    });
    try {
      await Promise.race([
        instance.start(
          cameraConstraint(),
          { fps: 10, qrbox: { width: boxSize, height: boxSize }, aspectRatio: 1.0, disableFlip: false },
          (decodedText) => onQrDecoded(decodedText, session),
          () => {},
        ),
        timeout,
      ]);
    } finally {
      window.clearTimeout(startTimer);
    }
    if (activeOverlay?.session !== session || run !== cameraRun) {
      if (run === cameraRun) await stopCamera();
      else {
        try {
          await instance?.stop();
          instance?.clear();
        } catch (stopError) {
          // young instance — ignorujemy
        }
      }
      return;
    }
    cameraActive = true;
    scannerEl.classList.remove('is-loading', 'is-error', 'is-file');
    if (placeholder) placeholder.hidden = true;
    if (statusEl) {
      statusEl.hidden = false;
      statusEl.textContent = 'Trzymaj kod w ramce';
    }
    refreshCameraList(session, run);
  } catch (error) {
    if (qrScanner === instance) qrScanner = null;
    cameraActive = false;
    try {
      await instance?.stop();
    } catch (stopError) {
      // ignorujemy — start mógł się nie udać
    }
    try {
      instance?.clear();
    } catch (clearError) {
      // ignorujemy
    }
    if (activeOverlay?.session !== session || run !== cameraRun) return;
    if (cameraPref.deviceId && error?.name === 'OverconstrainedError') {
      cameraPref = { facingMode: cameraPref.facingMode, deviceId: '' };
      saveCameraPref();
      await refreshCameraList(session);
      return startCamera(session);
    }
    showCameraError(session, cameraErrorMessage(error));
  }
}

async function retryCamera() {
  if (activeOverlay?.type !== 'scanner') return;
  scanProcessing = false;
  hideScanError();
  await startCamera(activeOverlay.session);
}

function onQrDecoded(decodedText, session) {
  if (scanProcessing || activeOverlay?.type !== 'scanner' || activeOverlay.session !== session) return;
  handleRawCode(decodedText, session);
}

async function handleRawCode(raw, session) {
  if (scanProcessing || activeOverlay?.type !== 'scanner' || activeOverlay.session !== session) return false;
  const text = String(raw ?? '').trim();
  if (!text) {
    showScanError('Wpisz kod z karty — np. F07 dla pola albo P1 dla gracza.', session);
    return false;
  }
  scanProcessing = true;
  hideScanError();
  let result;
  try {
    result = await Promise.resolve(scanConfig?.onCode(text));
  } catch (error) {
    console.error('Błąd obsługi kodu:', error);
    result = { ok: false, error: 'Nie udało się przetworzyć kodu. Spróbuj jeszcze raz.' };
  }
  if (activeOverlay?.session !== session) {
    scanProcessing = false;
    return false;
  }
  if (!result?.ok) {
    scanProcessing = false;
    showScanError(result?.error || 'Nie udało się odczytać kodu. Spróbuj jeszcze raz.', session);
    return false;
  }
  const config = scanConfig;
  scanProcessing = false;
  try {
    navigator.vibrate?.(25);
  } catch (error) {
    // Wibracja jest opcjonalna.
  }
  await closeOverlay();
  try {
    await config?.onSuccess?.(result);
  } catch (error) {
    console.error('Błąd akcji po skanie:', error);
    showToast('Coś poszło nie tak. Spróbuj jeszcze raz.', 'error');
  }
  return true;
}

function setFileFallback(session) {
  if (activeOverlay?.session !== session) return;
  const scannerEl = overlayRoot.querySelector('.scanner');
  if (!scannerEl) return;
  scannerEl.classList.remove('is-loading', 'is-file');
  scannerEl.classList.add('is-error');
  const placeholder = scannerEl.querySelector('.scanner__placeholder');
  const statusEl = scannerEl.querySelector('.scanner__status');
  const retry = scannerEl.querySelector('[data-action="scanner-retry"]');
  if (placeholder) {
    placeholder.hidden = false;
    placeholder.innerHTML = `${icon('image')}<span>Kamera jest wyłączona. Włącz ją ponownie lub wpisz kod ręcznie.</span>`;
  }
  if (statusEl) statusEl.hidden = true;
  if (retry) retry.hidden = false;
}

async function scanFromFile(file, session) {
  if (scanProcessing || activeOverlay?.type !== 'scanner' || activeOverlay.session !== session) return;
  scanProcessing = true;
  hideScanError();
  await stopCamera();
  if (activeOverlay?.session !== session) {
    scanProcessing = false;
    return;
  }
  const scannerEl = overlayRoot.querySelector('.scanner');
  const placeholder = scannerEl?.querySelector('.scanner__placeholder');
  const statusEl = scannerEl?.querySelector('.scanner__status');
  const retry = scannerEl?.querySelector('[data-action="scanner-retry"]');
  if (scannerEl) {
    scannerEl.classList.remove('is-error');
    scannerEl.classList.add('is-file');
  }
  if (placeholder) {
    placeholder.hidden = false;
    placeholder.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>Czytam zdjęcie…</span>';
  }
  if (statusEl) statusEl.hidden = true;
  if (retry) retry.hidden = true;

  let instance = null;
  try {
    if (typeof window.Html5Qrcode !== 'function' || !window.Html5QrcodeSupportedFormats) {
      throw new Error('Brak biblioteki skanera.');
    }
    instance = new window.Html5Qrcode('qr-reader', {
      formatsToSupport: [window.Html5QrcodeSupportedFormats.QR_CODE],
      verbose: false,
    });
    const decodedText = await instance.scanFile(file, false);
    scanProcessing = false;
    const ok = await handleRawCode(decodedText, session);
    if (!ok && activeOverlay?.session === session) {
      setFileFallback(session);
    }
  } catch (error) {
    scanProcessing = false;
    if (activeOverlay?.session === session) {
      setFileFallback(session);
      showScanError('Nie udało się odczytać kodu ze zdjęcia. Zrób ostrzejsze zdjęcie QR przy dobrym świetle.', session);
    }
  } finally {
    try {
      instance?.clear();
    } catch (clearError) {
      // ignorujemy
    }
    const input = overlayRoot.querySelector('#qr-file');
    if (input) input.value = '';
  }
}

// ---------------------------------------------------------------------------
// Przepływy skanowania
// ---------------------------------------------------------------------------

function readPlayerCode(raw) {
  const parsed = parseCode(raw);
  if (!parsed) return { error: 'To nie jest kod z tej gry. Karta gracza ma kod P1–P6.' };
  if (parsed.kind !== 'player') return { error: `To karta pola (${parsed.code}). Przyłóż kartę gracza.` };
  return { parsed };
}

function readFieldCode(raw) {
  const parsed = parseCode(raw);
  if (!parsed) return { error: 'To nie jest kod z tej gry. Kod pola wygląda tak: F07.' };
  if (parsed.kind !== 'field') return { error: `To karta gracza (${parsed.code}). Zeskanuj kartę pola, na którym stoi pionek.` };
  return { parsed };
}

async function startAddPlayerFlow() {
  if (state.players.length >= MAX_PLAYERS) {
    showToast('Przy stole jest już 6 graczy.', 'error');
    return;
  }
  await openScanner({
    title: 'Skanuj kartę gracza',
    hint: 'Przyłóż <b>kartę gracza</b> do kamery. Kod zaczyna się od <b>P1</b>–<b>P6</b>.',
    manualLabel: 'Kod karty gracza',
    manualHint: 'np. P1',
    manualPlaceholder: 'P1',
    onCode: (raw) => {
      const { parsed, error } = readPlayerCode(raw);
      if (error) return { ok: false, error };
      const existing = getPlayerByCardNumber(state, parsed.number);
      if (existing) return { ok: false, error: `Karta ${parsed.code} jest już przypisana do gracza ${existing.name}.` };
      return { ok: true, cardNumber: parsed.number };
    },
    onSuccess: (result) => openNameDialog(result.cardNumber),
  });
}

async function startFieldScan() {
  if (state.status !== 'playing' || state.phase !== 'await_move') return;
  const player = currentPlayer(state);
  const jail = player.inJail;
  await openScanner({
    title: 'Skanuj kartę pola',
    hint: jail
      ? 'Przyłóż <b>kartę pola</b>, na którym stanął pionek po wyjściu z więzienia.'
      : 'Przyłóż <b>kartę pola</b>, na którym stanął pionek. Wolne pole od razu poprosi o twoją kartę gracza. Cudze pole policzy czynsz i też poprosi o kartę gracza.',
    manualLabel: 'Kod pola z karty',
    manualHint: 'np. F07',
    manualPlaceholder: 'F07',
    onCode: (raw) => {
      const { parsed, error } = readFieldCode(raw);
      if (error) return { ok: false, error };
      const result = scanField(state, parsed.index);
      if (!result.ok) return { ok: false, error: result.error };
      return { ok: true };
    },
    onSuccess: async () => {
      commit();
      await continueAfterFieldScan();
    },
  });
}

async function continueAfterFieldScan() {
  if (state.status !== 'playing') return;
  if (state.phase === 'await_payment') {
    await startPlayerCardScan();
    return;
  }
  if (state.phase !== 'await_purchase') return;
  const field = FIELD_BY_INDEX.get(state.pendingPurchase);
  const player = currentPlayer(state);
  if (field && player && player.balance >= field.price) await startPlayerCardScan();
}

async function startPlayerCardScan() {
  if (state.status !== 'playing') return;
  const player = currentPlayer(state);
  if (!player) return;

  if (state.phase === 'await_utility') {
    const pending = state.pendingUtility;
    const field = pending ? FIELD_BY_INDEX.get(pending.fieldIndex) : null;
    const owner = pending ? getPlayer(state, pending.ownerId) : null;
    const amount = pendingUtilityAmount;
    let toastText = '';
    await openScanner({
      title: 'Zapłać czynsz za media',
      hint: `Przyłóż kartę gracza <b>${player.cardCode}</b> (${esc(player.name)}), aby zapłacić <b>${money(amount)}</b> za pole <b>${esc(field?.name ?? '')}</b> dla <b>${esc(owner?.name ?? '')}</b>.`,
      manualLabel: 'Kod karty gracza',
      manualHint: 'np. P1',
      manualPlaceholder: player.cardCode,
      onCode: (raw) => {
        const { parsed, error } = readPlayerCode(raw);
        if (error) return { ok: false, error };
        const result = payUtility(state, parsed.number, amount);
        if (!result.ok) return { ok: false, error: result.error };
        pendingUtilityAmount = 0;
        if (result.action === 'paid') toastText = `Płatność przyjęta: ${money(amount)}.`;
        return { ok: true };
      },
      onSuccess: () => {
        commit();
        if (toastText) showToast(toastText);
      },
    });
    return;
  }

  if (state.phase === 'await_purchase') {
    const field = FIELD_BY_INDEX.get(state.pendingPurchase);
    let toastText = '';
    await openScanner({
      title: 'Potwierdź zakup',
      hint: `Przyłóż kartę gracza <b>${player.cardCode}</b> (${esc(player.name)}), aby kupić <b>${esc(field.name)}</b> za <b>${money(field.price)}</b>.`,
      manualLabel: 'Kod karty gracza',
      manualHint: 'np. P1',
      manualPlaceholder: player.cardCode,
      onCode: (raw) => {
        const { parsed, error } = readPlayerCode(raw);
        if (error) return { ok: false, error };
        const result = scanPlayerCard(state, parsed.number);
        if (!result.ok) return { ok: false, error: result.error };
        toastText = `${player.name} kupuje ${field.name}.`;
        return { ok: true };
      },
      onSuccess: () => {
        commit();
        if (toastText) showToast(toastText);
      },
    });
    return;
  }

  if (state.phase === 'await_payment') {
    const payment = state.pendingPayment;
    const title = payment.reason === 'rent'
      ? 'Zapłać czynsz'
      : payment.reason === 'tax'
        ? 'Zapłać podatek'
        : 'Zapłać kartą';
    const shortfall = Math.max(0, payment.amount - player.balance);
    let toastText = '';
    await openScanner({
      title,
      hint: `Przyłóż kartę gracza <b>${player.cardCode}</b> (${esc(player.name)}). Płatność: <b>${money(payment.amount)}</b>.${shortfall > 0 ? ' Brak środków — karta ogłosi bankructwo.' : ''}`,
      manualLabel: 'Kod karty gracza',
      manualHint: 'np. P1',
      manualPlaceholder: player.cardCode,
      onCode: (raw) => {
        const { parsed, error } = readPlayerCode(raw);
        if (error) return { ok: false, error };
        const result = scanPlayerCard(state, parsed.number);
        if (!result.ok) return { ok: false, error: result.error };
        if (result.action === 'paid') toastText = `Płatność przyjęta: ${money(payment.amount)}.`;
        return { ok: true };
      },
      onSuccess: () => {
        commit();
        if (toastText) showToast(toastText);
      },
    });
  }
}

async function startJailBailScan() {
  if (state.status !== 'playing' || state.phase !== 'await_move') return;
  const player = currentPlayer(state);
  if (!player.inJail) return;
  let toastText = '';
  await openScanner({
    title: 'Zapłać kaucję',
    hint: `Przyłóż kartę gracza <b>${player.cardCode}</b> (${esc(player.name)}), aby zapłacić <b>${money(JAIL_FINE)}</b> kaucji i wyjść z więzienia. Potem rzuć kostkami, przesuń pionek i zeskanuj pole.`,
    manualLabel: 'Kod karty gracza',
    manualHint: 'np. P1',
    manualPlaceholder: player.cardCode,
    onCode: (raw) => {
      const { parsed, error } = readPlayerCode(raw);
      if (error) return { ok: false, error };
      const result = payJailBail(state, parsed.number);
      if (!result.ok) return { ok: false, error: result.error };
      toastText = 'Kaucja przyjęta. Rzuć kostkami i przesuń pionek.';
      return { ok: true };
    },
    onSuccess: () => {
      commit();
      if (toastText) showToast(toastText);
    },
  });
}

// ---------------------------------------------------------------------------
// Reset i obsługa przycisków
// ---------------------------------------------------------------------------

async function resetToLobby() {
  await closeOverlay();
  state = createLobbyState();
  ui.screen = 'lobby';
  ui.printTab = 'board';
  ui.returnScreen = 'landing';
  ui.panelHistoryOpen = false;
  replaceHash('');
  saveState();
  renderApp();
  window.scrollTo(0, 0);
}

function confirmNewGame() {
  return openConfirm({
    title: 'Nowa gra?',
    text: 'Obecna rozgrywka zostanie usunięta z tego telefonu. Tej operacji nie można cofnąć.',
    confirmLabel: 'Zacznij od nowa',
    danger: true,
    onConfirm: () => resetToLobby(),
  });
}

function auctionToast(result) {
  if (result.action === 'auction-won') {
    return `${result.winner.name} wygrywa licytację pola ${result.field.name} za ${money(result.price)}.`;
  }
  if (result.action === 'auction-unsold') return `Nikt nie kupił pola ${result.field?.name ?? ''}.`;
  if (result.action === 'auction-bid') {
    return `Podbito do ${money(result.amount)}. Teraz licytuje ${currentBidder(state)?.name ?? ''}.`;
  }
  if (result.action === 'auction-pass') {
    return `Wycofanie przyjęte. Teraz licytuje ${currentBidder(state)?.name ?? ''}.`;
  }
  return '';
}

async function handleAction(action, target) {
  switch (action) {
    case 'close-overlay':
      await closeOverlay();
      return;
    case 'scanner-file':
      document.getElementById('qr-file')?.click();
      return;
    case 'scanner-retry':
      await retryCamera();
      return;
    case 'scanner-option': {
      const option = target.dataset.option;
      await closeOverlay();
      if (option) await handleAction(option, target);
      return;
    }
    case 'start-new':
      if (hasSavedGame()) await confirmNewGame();
      else await resetToLobby();
      return;
    case 'continue-game':
      await closeOverlay();
      ui.screen = screenFromState();
      ui.returnScreen = ui.screen;
      renderApp();
      window.scrollTo(0, 0);
      return;
    case 'go-landing':
      await closeOverlay();
      ui.screen = 'landing';
      renderApp();
      window.scrollTo(0, 0);
      return;
    case 'open-rules':
      await openRules();
      return;
    case 'open-print':
      await openPrint(target.dataset.tab || 'board');
      return;
    case 'print-back':
      printBack();
      return;
    case 'print-tab':
      printTabAction(target.dataset.tab || 'board');
      return;
    case 'print-variant':
      printVariantAction(target.dataset.variant || 'full');
      return;
    case 'print-now':
      window.print();
      return;
    case 'add-player':
      await startAddPlayerFlow();
      return;
    case 'remove-lobby-player': {
      const result = removePlayer(state, target.dataset.player);
      if (!result.ok) showToast(result.error, 'error');
      else {
        saveState();
        renderApp();
      }
      return;
    }
    case 'start-game': {
      const result = startGame(state);
      if (!result.ok) {
        showToast(result.error, 'error');
        return;
      }
      saveState();
      renderApp();
      window.scrollTo(0, 0);
      showToast(`Gra rozpoczęta. Zaczyna ${state.players[0].name}.`);
      return;
    }
    case 'scan-field':
      await startFieldScan();
      return;
    case 'scan-player': {
      if (state.status === 'playing' && state.phase === 'await_utility') {
        const input = document.getElementById('utility-amount');
        const amount = Number(input?.value);
        if (!Number.isInteger(amount) || amount <= 0 || amount > 100000) {
          showToast('Wpisz kwotę czynszu — liczbę całkowitą większą od zera.', 'error');
          input?.focus();
          return;
        }
        pendingUtilityAmount = amount;
      }
      await startPlayerCardScan();
      return;
    }
    case 'scan-jail-bail':
      await startJailBailScan();
      return;
    case 'extra-roll': {
      const result = extraRoll(state);
      if (!result.ok) {
        showToast(result.error, 'error');
        return;
      }
      commitAndShowStage();
      if (result.action === 'third-double-jail') showToast('Trzeci dublet — gracz idzie do więzienia.');
      return;
    }
    case 'decline': {
      const result = declinePurchase(state);
      if (!result.ok) {
        showToast(result.error, 'error');
        return;
      }
      commitAndShowStage();
      if (result.action === 'auction-start') {
        showToast(`Zaczyna się licytacja. Pierwszy licytuje ${result.bidder.name}.`);
      }
      return;
    }
    case 'auction-bid': {
      const input = document.getElementById('auction-amount');
      const raw = input?.value.trim() ?? '';
      const amount = Number(raw);
      if (!input || !raw || !Number.isInteger(amount) || amount <= 0) {
        showToast('Wpisz kwotę — liczbę całkowitą większą od zera.', 'error');
        input?.focus();
        return;
      }
      const result = auctionBid(state, amount);
      if (!result.ok) {
        showToast(result.error, 'error');
        input.focus();
        input.select?.();
        return;
      }
      commitAndShowStage();
      const text = auctionToast(result);
      if (text) showToast(text);
      return;
    }
    case 'auction-pass': {
      const result = auctionPass(state);
      if (!result.ok) {
        showToast(result.error, 'error');
        return;
      }
      commitAndShowStage();
      const text = auctionToast(result);
      if (text) showToast(text);
      return;
    }
    case 'end-turn': {
      const result = endTurnAction(state);
      if (!result.ok) showToast(result.error, 'error');
      else commitAndShowStage();
      return;
    }
    case 'open-panel':
      await openPanel();
      return;
    case 'open-history':
      await openPanel({ history: true });
      return;
    case 'panel-build':
    case 'panel-sell':
    case 'panel-mortgage':
    case 'panel-unmortgage':
      await handlePanelAction(action, target.dataset.index);
      return;
    case 'panel-print':
      await openPrint('board');
      return;
    case 'panel-rules':
      await closeOverlay();
      await openRules();
      return;
    case 'panel-new-game':
      await confirmNewGame();
      return;
    case 'new-game-from-finished':
      await resetToLobby();
      return;
    default:
      console.warn('Nieznana akcja:', action);
  }
}

function renderApp() {
  if (ui.screen === 'print') {
    renderPrintView();
    return;
  }
  if (state.status === 'finished') {
    renderFinished();
    return;
  }
  if (state.status === 'playing') {
    renderGame();
    return;
  }
  if (ui.screen === 'lobby') {
    renderLobby();
    return;
  }
  renderLanding();
}

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target.closest('[data-action]') : null;
  if (!target || target.disabled) return;
  handleAction(target.dataset.action, target).catch((error) => {
    console.error('Błąd akcji:', error);
    showToast('Coś poszło nie tak. Spróbuj jeszcze raz.', 'error');
  });
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && activeOverlay) {
    event.preventDefault();
    closeOverlay();
    return;
  }
  if (event.key === 'Enter' && event.target instanceof Element && event.target.id === 'auction-amount') {
    event.preventDefault();
    handleAction('auction-bid', event.target).catch((error) => {
      console.error('Błąd akcji:', error);
      showToast('Coś poszło nie tak. Spróbuj jeszcze raz.', 'error');
    });
  }
});

window.addEventListener('resize', () => {
  if (ui.screen === 'print') fitPrintPreviews();
});

applyHashRoute();
renderApp();
