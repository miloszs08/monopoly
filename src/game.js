// Logika gry. Brak zależności od DOM — dzięki temu ten sam kod działa w
// przeglądarce i w testach uruchamianych przez `node --test`.

import {
  FIELDS,
  FIELD_BY_INDEX,
  DECK_DEFINITIONS,
  RAILROAD_RENTS,
  START_BALANCE,
  START_SALARY,
  JAIL_FINE,
  JAIL_POSITION,
  MIN_PLAYERS,
  MAX_PLAYERS,
  PLAYER_CARDS,
  formatMoney,
} from './data.js?v=20270101b';

const MANAGED_PHASES = ['await_move', 'await_end'];

// ---------------------------------------------------------------------------
// Pomocnicze
// ---------------------------------------------------------------------------

function ok(extra = {}) {
  return { ok: true, ...extra };
}

function fail(error) {
  return { ok: false, error };
}

export function createLobbyState() {
  return {
    version: 1,
    status: 'lobby',
    players: [],
    currentPlayerId: null,
    turn: 1,
    phase: 'lobby',
    ownership: {},
    pendingPurchase: null,
    pendingPayment: null,
    pendingUtility: null,
    auction: null,
    decks: { chance: [], community: [] },
    deckIndexes: { chance: 0, community: 0 },
    log: [],
    logSeq: 0,
    winnerId: null,
    doubles: 0,
  };
}

export function getPlayer(state, playerId) {
  return state.players.find((player) => player.id === playerId) ?? null;
}

export function getPlayerByCardNumber(state, cardNumber) {
  return state.players.find((player) => player.cardNumber === Number(cardNumber)) ?? null;
}

export function currentPlayer(state) {
  return getPlayer(state, state.currentPlayerId);
}

export function activePlayers(state) {
  return state.players.filter((player) => player.active);
}

export function getOwner(state, fieldIndex) {
  const ownership = state.ownership[fieldIndex];
  return ownership ? getPlayer(state, ownership.ownerId) : null;
}

export function playerProperties(state, playerId) {
  return FIELDS.filter((field) => state.ownership[field.index]?.ownerId === playerId);
}

export function canManageNow(state) {
  return state.status === 'playing' && MANAGED_PHASES.includes(state.phase);
}

export function addLog(state, text, extra = {}) {
  state.logSeq += 1;
  state.log.push({
    id: state.logSeq,
    turn: state.turn,
    text,
    ...extra,
  });
  if (state.log.length > 240) state.log.splice(0, state.log.length - 240);
  return state.log[state.log.length - 1];
}

function houseWord(count) {
  if (count === 1) return 'dom';
  if (count >= 2 && count <= 4) return 'domy';
  return 'hotel';
}

function clearPending(state) {
  state.pendingPurchase = null;
  state.pendingPayment = null;
  state.pendingUtility = null;
  state.auction = null;
}

function shuffle(list, rng) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ---------------------------------------------------------------------------
// Lobby
// ---------------------------------------------------------------------------

export function addPlayer(state, cardNumber, rawName) {
  if (state.status !== 'lobby') return fail('Graczy można dodawać tylko przed rozpoczęciem gry.');
  const number = Number(cardNumber);
  if (!Number.isInteger(number) || number < 1 || number > MAX_PLAYERS) {
    return fail('To nie jest karta gracza z tej gry.');
  }
  const card = PLAYER_CARDS[number - 1];
  if (state.players.some((player) => player.cardNumber === number)) {
    const owner = state.players.find((player) => player.cardNumber === number);
    return fail(`Karta ${card.cardCode} jest już przypisana do gracza ${owner.name}.`);
  }
  const name = String(rawName ?? '').replace(/\s+/g, ' ').trim();
  if (!name) return fail('Wpisz imię gracza.');
  if (name.length > 20) return fail('Imię może mieć najwyżej 20 znaków.');
  if (state.players.some((player) => player.name.toLocaleLowerCase('pl') === name.toLocaleLowerCase('pl'))) {
    return fail(`Gracz o imieniu ${name} już jest w grze. Wybierz inne imię.`);
  }
  if (state.players.length >= MAX_PLAYERS) return fail('W grze może być najwyżej 6 graczy.');

  const player = {
    id: `p${number}`,
    cardNumber: number,
    cardCode: card.cardCode,
    name,
    color: card.color,
    colorDark: card.dark,
    colorText: card.text,
    balance: START_BALANCE,
    position: 0,
    inJail: false,
    jailRolls: 0,
    active: true,
  };
  state.players.push(player);
  return ok({ player });
}

export function removePlayer(state, playerId) {
  if (state.status !== 'lobby') return fail('Gracza można usunąć tylko z poczekalni.');
  const before = state.players.length;
  state.players = state.players.filter((player) => player.id !== playerId);
  return before === state.players.length ? fail('Nie znaleziono gracza.') : ok();
}

export function startGame(state, rng = Math.random) {
  if (state.status !== 'lobby') return fail('Gra już się rozpoczęła.');
  if (state.players.length < MIN_PLAYERS) {
    return fail(`Potrzebujesz co najmniej ${MIN_PLAYERS} graczy.`);
  }

  state.status = 'playing';
  state.phase = 'await_move';
  state.turn = 1;
  state.currentPlayerId = state.players[0].id;
  state.ownership = {};
  clearPending(state);
  state.log = [];
  state.logSeq = 0;
  state.winnerId = null;
  state.doubles = 0;

  for (const player of state.players) {
    player.balance = START_BALANCE;
    player.position = 0;
    player.inJail = false;
    player.jailRolls = 0;
    player.active = true;
  }

  for (const [deckKey, definition] of Object.entries(DECK_DEFINITIONS)) {
    state.decks[deckKey] = shuffle(
      definition.cards.map((card) => card.id),
      rng,
    );
    state.deckIndexes[deckKey] = 0;
  }

  addLog(state, `Gra rozpoczęta. Zaczyna ${state.players[0].name}.`, { kind: 'system' });
  return ok();
}

// ---------------------------------------------------------------------------
// Czynsz
// ---------------------------------------------------------------------------

export function ownsFullGroup(state, ownerId, group) {
  const groupFields = FIELDS.filter((field) => field.group === group);
  return (
    groupFields.length > 0 &&
    groupFields.every((field) => state.ownership[field.index]?.ownerId === ownerId)
  );
}

export function calculateRent(state, fieldIndex, diceSum = null) {
  const field = FIELD_BY_INDEX.get(fieldIndex);
  const ownership = state.ownership[fieldIndex];
  if (!field || !ownership) return { amount: 0, label: 'Brak właściciela' };
  if (ownership.mortgaged) return { amount: 0, label: 'Pole zastawione' };

  if (field.type === 'property') {
    if (ownership.houses >= 5) {
      return { amount: field.rents[5], label: 'hotel' };
    }
    if (ownership.houses > 0) {
      return { amount: field.rents[ownership.houses], label: houseWord(ownership.houses) };
    }
    const fullGroup = ownsFullGroup(state, ownership.ownerId, field.group);
    return {
      amount: field.rents[0] * (fullGroup ? 2 : 1),
      label: fullGroup ? 'podstawa ×2 za całą grupę' : 'stawka podstawowa',
    };
  }

  if (field.type === 'railroad') {
    const count = FIELDS.filter(
      (candidate) =>
        candidate.type === 'railroad' && state.ownership[candidate.index]?.ownerId === ownership.ownerId,
    ).length;
    const amount = RAILROAD_RENTS[Math.max(0, Math.min(RAILROAD_RENTS.length - 1, count - 1))];
    return { amount, label: `${count} ${count === 1 ? 'dworzec' : 'dworce'}` };
  }

  if (field.type === 'utility') {
    const count = FIELDS.filter(
      (candidate) =>
        candidate.type === 'utility' && state.ownership[candidate.index]?.ownerId === ownership.ownerId,
    ).length;
    const multiplier = count >= 2 ? 10 : 4;
    const sum = Number.isFinite(Number(diceSum)) && Number(diceSum) > 0 ? Number(diceSum) : null;
    return {
      amount: sum ? multiplier * sum : 0,
      label: sum ? `${multiplier} × ${sum} oczek` : `${multiplier} × suma oczek`,
    };
  }

  return { amount: 0, label: 'Brak czynszu' };
}

// ---------------------------------------------------------------------------
// Ruch, kości, więzienie
// ---------------------------------------------------------------------------

function finishGame(state, winner) {
  state.status = 'finished';
  state.phase = 'finished';
  state.winnerId = winner?.id ?? null;
  clearPending(state);
  addLog(
    state,
    winner
      ? `Koniec gry. Wygrywa ${winner.name} z gotówką ${formatMoney(winner.balance)}.`
      : 'Koniec gry.',
    { kind: 'win', playerId: winner?.id },
  );
  return ok();
}

function sendToJail(state, player) {
  player.position = JAIL_POSITION;
  player.inJail = true;
  player.jailRolls = 0;
  state.doubles = 0;
  clearPending(state);
  addLog(state, `${player.name} trafia do więzienia.`, { kind: 'jail', playerId: player.id });
}

function nextActivePlayerId(state, fromPlayerId) {
  const count = state.players.length;
  const fromIndex = state.players.findIndex((player) => player.id === fromPlayerId);
  for (let step = 1; step <= count; step += 1) {
    const candidate = state.players[(fromIndex + step + count) % count];
    if (candidate?.active) return candidate.id;
  }
  return null;
}

/** Po rozliczeniu postoju gracz decyduje: dublet (dodatkowy ruch) albo koniec tury. */
function finishAction(state) {
  if (state.status !== 'playing') return;
  clearPending(state);
  state.phase = 'await_end';
}

function endTurn(state) {
  clearPending(state);
  state.doubles = 0;

  const nextId = nextActivePlayerId(state, state.currentPlayerId);
  if (!nextId) {
    const survivors = activePlayers(state);
    finishGame(state, survivors[0] ?? null);
    return;
  }
  state.currentPlayerId = nextId;
  state.turn += 1;
  state.phase = 'await_move';
}

/**
 * Gracz wyrzucił dublet: ten sam gracz rzuca i skanuje pole jeszcze raz.
 * Trzeci dublet z rzędu wysyła gracza do więzienia i kończy turę — aplikacja
 * liczy dublety sama, więc nie ma osobnego przycisku „idź do więzienia”.
 */
export function extraRoll(state) {
  if (state.status !== 'playing' || state.phase !== 'await_end') {
    return fail('Dodatkowy rzut można wybrać tylko po rozliczeniu postoju.');
  }
  const player = currentPlayer(state);
  if (!player?.active) return fail('Brak aktywnego gracza.');
  if (player.inJail) return fail('W więzieniu nie ma dodatkowego rzutu.');
  const doubles = state.doubles ?? 0;
  if (doubles >= 2) {
    addLog(state, `${player.name} wyrzucił trzeci dublet z rzędu i idzie do więzienia.`, {
      kind: 'jail',
      playerId: player.id,
    });
    sendToJail(state, player);
    endTurn(state);
    return ok({ action: 'third-double-jail' });
  }
  state.doubles = doubles + 1;
  clearPending(state);
  state.phase = 'await_move';
  addLog(state, `${player.name} ma dublet i rzuca ponownie (${state.doubles}. dublet z rzędu).`, {
    kind: 'roll',
    playerId: player.id,
  });
  return ok({ action: 'extra-roll', doubles: state.doubles });
}

/** Trzeci dublet z rzędu: gracz idzie do więzienia, a tura przechodzi dalej. */
export function goToJail(state) {
  if (state.status !== 'playing' || !MANAGED_PHASES.includes(state.phase)) {
    return fail('Do więzienia można wysłać tylko na początku tury albo po rozliczeniu postoju.');
  }
  const player = currentPlayer(state);
  if (!player?.active) return fail('Brak aktywnego gracza.');
  if (player.inJail) return fail('Ten gracz już jest w więzieniu.');
  addLog(state, `${player.name} idzie do więzienia.`, { kind: 'jail', playerId: player.id });
  sendToJail(state, player);
  endTurn(state);
  return ok({ action: 'jail' });
}

// ---------------------------------------------------------------------------
// Karty pól
// ---------------------------------------------------------------------------

function drawCard(state, deckKey, rng = Math.random) {
  const definition = DECK_DEFINITIONS[deckKey];
  if (!definition) return null;

  let deck = state.decks[deckKey];
  let index = state.deckIndexes[deckKey] ?? 0;
  if (!Array.isArray(deck) || deck.length === 0 || index >= deck.length) {
    deck = shuffle(
      definition.cards.map((card) => card.id),
      rng,
    );
    state.decks[deckKey] = deck;
    state.deckIndexes[deckKey] = 0;
    index = 0;
  }

  const cardId = deck[index];
  state.deckIndexes[deckKey] = index + 1;
  return definition.cards.find((card) => card.id === cardId) ?? null;
}

function applyCardEffect(state, player, card, deckKey) {
  const effect = card.effect;

  if (effect.type === 'receive') {
    player.balance += effect.amount;
    addLog(state, `${player.name} otrzymuje ${formatMoney(effect.amount)} z banku.`, {
      kind: 'money-in',
      amount: effect.amount,
      playerId: player.id,
    });
    finishAction(state);
    return ok({ action: 'card-receive', card, amount: effect.amount });
  }

  if (effect.type === 'start') {
    player.position = 0;
    player.balance += START_SALARY;
    addLog(state, `${player.name} przechodzi na Start i odbiera ${formatMoney(START_SALARY)}.`, {
      kind: 'money-in',
      amount: START_SALARY,
      playerId: player.id,
    });
    finishAction(state);
    return ok({ action: 'card-start', card, amount: START_SALARY });
  }

  if (effect.type === 'pay') {
    state.pendingPayment = {
      amount: effect.amount,
      toPlayerId: null,
      reason: 'card',
      fieldIndex: null,
      note: card.text,
      deck: deckKey,
    };
    state.pendingPurchase = null;
    state.pendingUtility = null;
    state.phase = 'await_payment';
    return ok({ action: 'card-pay-pending', card, amount: effect.amount });
  }

  if (effect.type === 'jail') {
    sendToJail(state, player);
    finishAction(state);
    return ok({ action: 'card-jail', card });
  }

  return fail('Nieznany efekt karty.');
}

export function scanField(state, fieldIndex) {
  if (state.status !== 'playing' || state.phase !== 'await_move') {
    return fail('Teraz nie skanujesz pola. Najpierw rozlicz bieżącą płatność albo zakończ turę.');
  }
  const player = currentPlayer(state);
  const field = FIELD_BY_INDEX.get(Number(fieldIndex));
  if (!player?.active) return fail('Brak aktywnego gracza.');
  if (!field) return fail('Nieprawidłowe pole.');

  if (player.inJail) {
    if (field.index === JAIL_POSITION) {
      return fail('Jesteś w więzieniu. Po dubletcie albo kaucji skanuj pole, na którym stanie pionek.');
    }
    player.inJail = false;
    player.jailRolls = 0;
    addLog(state, `${player.name} wychodzi z więzienia.`, { kind: 'jail', playerId: player.id });
  }

  const previousPosition = player.position;
  player.position = field.index;
  if (field.index < previousPosition) {
    player.balance += START_SALARY;
    addLog(state, `${player.name} przechodzi przez Start i odbiera ${formatMoney(START_SALARY)}.`, {
      kind: 'money-in',
      amount: START_SALARY,
      playerId: player.id,
    });
  }
  addLog(state, `${player.name} zatrzymuje się na polu: ${field.name} (${field.cardCode}).`, {
    kind: 'move',
    playerId: player.id,
  });

  const ownership = state.ownership[field.index];

  if (field.buyable) {
    if (!ownership) {
      state.pendingPurchase = field.index;
      state.pendingPayment = null;
      state.pendingUtility = null;
      state.phase = 'await_purchase';
      return ok({ action: 'purchase-pending', field });
    }

    if (ownership.ownerId === player.id) {
      finishAction(state);
      addLog(state, `${player.name} stoi na własnej posesji: ${field.name}.`, {
        kind: 'info',
        playerId: player.id,
      });
      return ok({ action: 'own-field', field, ownership });
    }

    const owner = getPlayer(state, ownership.ownerId);
    if (ownership.mortgaged) {
      addLog(state, `${field.name} jest zastawione. ${player.name} nie płaci czynszu.`, {
        kind: 'info',
        playerId: player.id,
      });
      finishAction(state);
      return ok({ action: 'rent-skipped', field });
    }

    if (field.type === 'utility') {
      state.pendingUtility = { fieldIndex: field.index, ownerId: owner.id };
      state.pendingPurchase = null;
      state.pendingPayment = null;
      state.phase = 'await_utility';
      return ok({ action: 'utility-due', field, owner });
    }

    const rent = calculateRent(state, field.index);
    state.pendingPayment = {
      amount: rent.amount,
      toPlayerId: owner.id,
      reason: 'rent',
      fieldIndex: field.index,
      note: rent.label,
    };
    state.pendingPurchase = null;
    state.pendingUtility = null;
    state.phase = 'await_payment';
    return ok({ action: 'rent-due', field, owner, rent });
  }

  if (field.type === 'go' || field.type === 'jail' || field.type === 'freeparking') {
    finishAction(state);
    return ok({ action: 'noop', field });
  }

  if (field.type === 'gotojail') {
    sendToJail(state, player);
    finishAction(state);
    return ok({ action: 'go-to-jail', field });
  }

  if (field.type === 'tax') {
    state.pendingPayment = {
      amount: field.amount,
      toPlayerId: null,
      reason: 'tax',
      fieldIndex: field.index,
      note: field.name,
    };
    state.pendingPurchase = null;
    state.pendingUtility = null;
    state.phase = 'await_payment';
    return ok({ action: 'tax-due', field, amount: field.amount });
  }

  if (field.type === 'chance' || field.type === 'community') {
    const deckKey = field.type;
    const card = drawCard(state, deckKey);
    if (!card) return fail('Talia kart jest pusta.');
    addLog(state, `${player.name} losuje kartę (${DECK_DEFINITIONS[deckKey].name}): „${card.text}”`, {
      kind: 'card',
      playerId: player.id,
    });
    const result = applyCardEffect(state, player, card, deckKey);
    return { ...result, card, deckKey };
  }

  return fail('Tego pola nie da się teraz rozliczyć.');
}

export function declinePurchase(state) {
  if (state.status !== 'playing' || state.phase !== 'await_purchase') {
    return fail('Teraz nie ma decyzji o zakupie.');
  }
  const player = currentPlayer(state);
  const field = FIELD_BY_INDEX.get(state.pendingPurchase);
  if (!field) return fail('Brak pola do kupienia.');

  clearPending(state);
  const startIndex = state.players.findIndex((candidate) => candidate.id === state.currentPlayerId);
  const order = [];
  for (let step = 0; step < state.players.length; step += 1) {
    const candidate = state.players[(startIndex + step + state.players.length) % state.players.length];
    if (candidate?.active) order.push(candidate.id);
  }
  state.auction = {
    fieldIndex: field.index,
    order,
    index: 0,
    highestBid: 0,
    highestBidderId: null,
    passed: [],
  };
  state.phase = 'await_auction';
  const first = getPlayer(state, order[0]);
  addLog(state, `${player.name} nie kupuje pola ${field.name}. Licytacja: pierwszy licytuje ${first.name}.`, {
    kind: 'info',
    playerId: player.id,
  });
  return ok({ action: 'auction-start', field, bidder: first });
}

// ---------------------------------------------------------------------------
// Licytacja pola (gdy gracz nie kupi pola od razu)
// ---------------------------------------------------------------------------

export function currentBidder(state) {
  if (!state.auction) return null;
  return getPlayer(state, state.auction.order[state.auction.index]);
}

function auctionRemaining(auction) {
  return auction.order.filter((id) => !auction.passed.includes(id));
}

function nextBidderIndex(auction) {
  const count = auction.order.length;
  for (let step = 1; step <= count; step += 1) {
    const candidate = (auction.index + step) % count;
    if (!auction.passed.includes(auction.order[candidate])) return candidate;
  }
  return -1;
}

function finishAuction(state, winner = null, price = 0) {
  const auction = state.auction;
  const field = auction ? FIELD_BY_INDEX.get(auction.fieldIndex) : null;
  if (field && winner) {
    winner.balance -= price;
    state.ownership[field.index] = { ownerId: winner.id, houses: 0, mortgaged: false };
    addLog(state, `${winner.name} wygrywa licytację pola ${field.name} za ${formatMoney(price)}.`, {
      kind: 'buy',
      amount: -price,
      playerId: winner.id,
    });
  } else if (field) {
    addLog(state, `Nikt nie kupuje pola ${field.name}.`, { kind: 'info' });
  }
  finishAction(state);
  return winner
    ? ok({ action: 'auction-won', field, winner, price })
    : ok({ action: 'auction-unsold', field });
}

function afterAuctionStep(state) {
  const auction = state.auction;
  const remaining = auctionRemaining(auction);
  if (remaining.length === 0) return finishAuction(state);
  if (remaining.length === 1 && auction.highestBidderId === remaining[0]) {
    return finishAuction(state, getPlayer(state, remaining[0]), auction.highestBid);
  }
  const nextIndex = nextBidderIndex(auction);
  if (nextIndex < 0) {
    return finishAuction(state, auction.highestBidderId ? getPlayer(state, auction.highestBidderId) : null, auction.highestBid);
  }
  auction.index = nextIndex;
  return ok({ action: 'auction-continue' });
}

export function auctionBid(state, amount) {
  if (state.status !== 'playing' || state.phase !== 'await_auction' || !state.auction) {
    return fail('Teraz nie ma licytacji.');
  }
  const auction = state.auction;
  const bidder = currentBidder(state);
  const field = FIELD_BY_INDEX.get(auction.fieldIndex);
  if (!bidder || !field) return fail('Brak danych licytacji.');

  const value = Number(amount);
  const minimum = auction.highestBid + 1;
  if (!Number.isInteger(value) || value <= 0 || value > 100000) {
    return fail('Wpisz kwotę — liczbę całkowitą większą od zera.');
  }
  if (value < minimum) {
    return fail(`Minimalna oferta to ${formatMoney(minimum)}.`);
  }
  if (value > bidder.balance) {
    return fail(`Brakuje ${formatMoney(value - bidder.balance)}. ${bidder.name} ma ${formatMoney(bidder.balance)}.`);
  }

  auction.highestBid = value;
  auction.highestBidderId = bidder.id;
  addLog(state, `${bidder.name} licytuje pole ${field.name} za ${formatMoney(value)}.`, {
    kind: 'bid',
    amount: value,
    playerId: bidder.id,
  });
  const step = afterAuctionStep(state);
  if (step.action === 'auction-won' || step.action === 'auction-unsold') return step;
  return ok({ action: 'auction-bid', amount: value, bidder });
}

export function auctionPass(state) {
  if (state.status !== 'playing' || state.phase !== 'await_auction' || !state.auction) {
    return fail('Teraz nie ma licytacji.');
  }
  const auction = state.auction;
  const bidder = currentBidder(state);
  const field = FIELD_BY_INDEX.get(auction.fieldIndex);
  if (!bidder || !field) return fail('Brak danych licytacji.');
  if (auction.highestBidderId === bidder.id) {
    return fail('Najwyższa oferta nie może się wycofać.');
  }
  if (!auction.passed.includes(bidder.id)) auction.passed.push(bidder.id);
  addLog(state, `${bidder.name} wycofuje się z licytacji pola ${field.name}.`, {
    kind: 'info',
    playerId: bidder.id,
  });
  const step = afterAuctionStep(state);
  if (step.action === 'auction-won' || step.action === 'auction-unsold') return step;
  return ok({ action: 'auction-pass' });
}

export function endTurnAction(state) {
  if (state.status !== 'playing' || !MANAGED_PHASES.includes(state.phase)) {
    return fail('Nie ma teraz tury do zakończenia. Najpierw rozlicz płatność albo decyzję.');
  }
  endTurn(state);
  return ok();
}

/**
 * Czynsz za media: aplikacja nie zna wyniku kostek, więc gracz wpisuje kwotę
 * (4 × albo 10 × suma oczek), a karta gracza potwierdza i pobiera płatność.
 */
export function payUtility(state, cardNumber, amount) {
  if (state.status !== 'playing' || state.phase !== 'await_utility') {
    return fail('Teraz nie ma czynszu za media.');
  }
  const pending = state.pendingUtility;
  const field = pending ? FIELD_BY_INDEX.get(pending.fieldIndex) : null;
  const payer = currentPlayer(state);
  const owner = pending ? getPlayer(state, pending.ownerId) : null;
  if (!field || !payer || !owner) return fail('Brak danych do rozliczenia czynszu.');
  if (Number(cardNumber) !== payer.cardNumber) {
    const other = getPlayerByCardNumber(state, cardNumber);
    return fail(
      `Czynsz płaci ${payer.name} (karta ${payer.cardCode}). Przyłożono kartę ${other?.name ?? 'innego gracza'}.`,
    );
  }
  const value = Number(amount);
  if (!Number.isInteger(value) || value <= 0 || value > 100000) {
    return fail('Wpisz kwotę czynszu — liczbę całkowitą większą od zera.');
  }

  state.pendingPayment = {
    amount: value,
    toPlayerId: owner.id,
    reason: 'rent',
    fieldIndex: field.index,
    note: 'media: suma oczek z rzutu',
  };
  state.pendingUtility = null;
  state.phase = 'await_payment';
  return settlePendingPayment(state);
}

// ---------------------------------------------------------------------------
// Płatności i bankructwo
// ---------------------------------------------------------------------------

function transferProperties(state, fromPlayerId, toPlayerId) {
  let count = 0;
  for (const ownership of Object.values(state.ownership)) {
    if (ownership.ownerId === fromPlayerId) {
      ownership.ownerId = toPlayerId;
      count += 1;
    }
  }
  return count;
}

function clearPropertiesToBank(state, playerId) {
  let count = 0;
  for (const [key, ownership] of Object.entries(state.ownership)) {
    if (ownership.ownerId === playerId) {
      delete state.ownership[key];
      count += 1;
    }
  }
  return count;
}

function processBankruptcy(state, payer, creditorId) {
  const creditor = creditorId ? getPlayer(state, creditorId) : null;
  const remaining = payer.balance;

  if (creditor?.active) {
    creditor.balance += remaining;
    const count = transferProperties(state, payer.id, creditor.id);
    addLog(
      state,
      `${payer.name} bankrutuje. ${creditor.name} przejmuje ${formatMoney(remaining)} i ${count} ${count === 1 ? 'nieruchomość' : count >= 2 && count <= 4 ? 'nieruchomości' : 'nieruchomości'}.`,
      { kind: 'bankrupt', playerId: payer.id },
    );
  } else {
    const count = clearPropertiesToBank(state, payer.id);
    addLog(
      state,
      `${payer.name} bankrutuje. Bank zatrzymuje ${formatMoney(remaining)}, a ${count} ${count === 1 ? 'nieruchomość wraca' : 'nieruchomości wracają'} do banku.`,
      { kind: 'bankrupt', playerId: payer.id },
    );
  }

  payer.balance = 0;
  payer.active = false;
  clearPending(state);

  const survivors = activePlayers(state);
  if (survivors.length <= 1) {
    finishGame(state, survivors[0] ?? null);
    return;
  }
  endTurn(state);
}

function settlePendingPayment(state) {
  const player = currentPlayer(state);
  const payment = state.pendingPayment;
  if (!player || !payment) return fail('Brak oczekującej płatności.');

  const amount = payment.amount;

  if (player.balance < amount) {
    const shortfall = amount - player.balance;
    addLog(
      state,
      `${player.name} ma ${formatMoney(player.balance)}, a potrzebuje ${formatMoney(amount)}. Brakuje ${formatMoney(shortfall)}.`,
      { kind: 'bankrupt', playerId: player.id },
    );
    processBankruptcy(state, player, payment.toPlayerId);
    return ok({ action: 'bankrupt', amount, shortfall });
  }

  const recipient = payment.toPlayerId ? getPlayer(state, payment.toPlayerId) : null;
  const field = payment.fieldIndex != null ? FIELD_BY_INDEX.get(payment.fieldIndex) : null;
  const reason = payment.reason;

  player.balance -= amount;
  if (recipient) recipient.balance += amount;

  if (reason === 'rent') {
    addLog(
      state,
      `${player.name} płaci ${formatMoney(amount)} czynszu dla ${recipient.name} (${field.name}).`,
      { kind: 'rent', amount: -amount, playerId: player.id },
    );
  } else if (reason === 'tax') {
    addLog(state, `${player.name} płaci ${formatMoney(amount)} podatku do banku (${field.name}).`, {
      kind: 'money-out',
      amount: -amount,
      playerId: player.id,
    });
  } else if (reason === 'card') {
    addLog(state, `${player.name} płaci ${formatMoney(amount)} zgodnie z kartą: „${payment.note}”.`, {
      kind: 'money-out',
      amount: -amount,
      playerId: player.id,
    });
  }

  clearPending(state);
  finishAction(state);
  return ok({ action: 'paid', amount, reason });
}

/**
 * Uniwersalne przyłożenie karty gracza. W zależności od fazy potwierdza zakup
 * albo wnosi oczekiwaną płatność (czynsz, podatek, karta, kaucja).
 */
export function scanPlayerCard(state, cardNumber) {
  if (state.status !== 'playing') return fail('Gra nie jest w toku.');
  if (state.phase !== 'await_purchase' && state.phase !== 'await_payment') {
    return fail('Teraz nie trzeba przykładać karty gracza.');
  }

  const player = currentPlayer(state);
  if (!player?.active) return fail('Brak aktywnego gracza.');

  if (state.phase === 'await_purchase') {
    const field = FIELD_BY_INDEX.get(state.pendingPurchase);
    if (!field) return fail('Brak pola do kupienia.');
    if (Number(cardNumber) !== player.cardNumber) {
      const other = getPlayerByCardNumber(state, cardNumber);
      return fail(
        `To karta ${other?.name ?? 'innego gracza'}. Zakup potwierdza ${player.name} (karta ${player.cardCode}).`,
      );
    }
    if (player.balance < field.price) {
      return fail(
        `Brakuje ${formatMoney(field.price - player.balance)} na zakup. Wybierz „Nie kupuję”.`,
      );
    }

    player.balance -= field.price;
    state.ownership[field.index] = { ownerId: player.id, houses: 0, mortgaged: false };
    state.pendingPurchase = null;
    addLog(state, `${player.name} kupuje ${field.name} za ${formatMoney(field.price)}.`, {
      kind: 'buy',
      amount: -field.price,
      playerId: player.id,
    });
    finishAction(state);
    return ok({ action: 'bought', field, price: field.price });
  }

  const payment = state.pendingPayment;
  if (!payment) return fail('Brak oczekującej płatności.');
  if (Number(cardNumber) !== player.cardNumber) {
    const other = getPlayerByCardNumber(state, cardNumber);
    return fail(
      `Tę płatność wnosi ${player.name} (karta ${player.cardCode}). Przyłożono kartę ${other?.name ?? 'innego gracza'}.`,
    );
  }
  return settlePendingPayment(state);
}

/** Kaucja za wyjście z więzienia: kartę gracza przykłada gracz, który jest w więzieniu. */
export function payJailBail(state, cardNumber) {
  if (state.status !== 'playing' || state.phase !== 'await_move') {
    return fail('Kaucję można zapłacić tylko na początku swojej tury.');
  }
  const player = currentPlayer(state);
  if (!player?.active) return fail('Brak aktywnego gracza.');
  if (!player.inJail) return fail('Ten gracz nie jest w więzieniu.');
  if (Number(cardNumber) !== player.cardNumber) {
    const other = getPlayerByCardNumber(state, cardNumber);
    return fail(
      `Kaucję płaci ${player.name} (karta ${player.cardCode}). Przyłożono kartę ${other?.name ?? 'innego gracza'}.`,
    );
  }
  if (player.balance < JAIL_FINE) {
    return fail(`Brakuje ${formatMoney(JAIL_FINE - player.balance)} na kaucję. Zastaw coś w panelu i spróbuj jeszcze raz.`);
  }
  player.balance -= JAIL_FINE;
  player.inJail = false;
  player.jailRolls = 0;
  addLog(state, `${player.name} płaci ${formatMoney(JAIL_FINE)} kaucji i wychodzi z więzienia.`, {
    kind: 'money-out',
    amount: -JAIL_FINE,
    playerId: player.id,
  });
  return ok({ action: 'paid-bail', amount: JAIL_FINE });
}

// ---------------------------------------------------------------------------
// Zarządzanie posesjami (panel boczny)
// ---------------------------------------------------------------------------

function requireManagedField(state, fieldIndex) {
  if (!canManageNow(state)) {
    return { error: 'Zarządzać posesjami można na początku tury lub po rozliczeniu postoju.' };
  }
  const player = currentPlayer(state);
  const field = FIELD_BY_INDEX.get(Number(fieldIndex));
  const ownership = state.ownership[fieldIndex];
  if (!player || !field) return { error: 'Nieprawidłowe pole.' };
  if (!ownership) return { error: 'To pole nie należy do nikogo.' };
  if (ownership.ownerId !== player.id) {
    return { error: `Możesz zarządzać tylko swoimi posesjami. To pole należy do ${getPlayer(state, ownership.ownerId)?.name ?? 'innego gracza'}.` };
  }
  return { player, field, ownership };
}

export function buildHouse(state, fieldIndex) {
  const context = requireManagedField(state, fieldIndex);
  if (context.error) return fail(context.error);
  const { player, field, ownership } = context;

  if (field.type !== 'property' || !field.houseCost) {
    return fail('Na dworcach i w mediach nie można budować.');
  }
  if (ownership.mortgaged) return fail('To pole jest zastawione. Najpierw zdejmij zastaw.');
  if (ownership.houses >= 5) return fail('Na tym polu stoi już hotel.');
  if (!ownsFullGroup(state, player.id, field.group)) {
    return fail('Kup wszystkie pola w tej grupie kolorów, aby móc budować.');
  }

  const groupFields = FIELDS.filter((candidate) => candidate.group === field.group);
  const groupOwnership = groupFields.map((candidate) => state.ownership[candidate.index]);
  if (groupOwnership.some((item) => item.mortgaged)) {
    return fail('W tej grupie jest zastawione pole. Najpierw zdejmij zastaw.');
  }
  const minHouses = Math.min(...groupOwnership.map((item) => item.houses));
  if (ownership.houses > minHouses) {
    return fail('Buduj równomiernie. Na innym polu tej grupy jest mniej budynków.');
  }
  if (player.balance < field.houseCost) {
    return fail(`Brakuje ${formatMoney(field.houseCost - player.balance)} na budowę.`);
  }

  player.balance -= field.houseCost;
  ownership.houses += 1;
  const label = ownership.houses === 5 ? 'hotel' : `${ownership.houses} ${houseWord(ownership.houses)}`;
  addLog(state, `${player.name} stawia na polu ${field.name}: ${label} (${formatMoney(field.houseCost)}).`, {
    kind: 'build',
    amount: -field.houseCost,
    playerId: player.id,
  });
  return ok({ action: 'built', houses: ownership.houses });
}

export function sellBuilding(state, fieldIndex) {
  const context = requireManagedField(state, fieldIndex);
  if (context.error) return fail(context.error);
  const { player, field, ownership } = context;

  if (field.type !== 'property' || !field.houseCost) {
    return fail('Na tym polu nie ma budynków.');
  }
  if (ownership.houses <= 0) return fail('Nie ma tu budynku do sprzedania.');

  const groupFields = FIELDS.filter((candidate) => candidate.group === field.group);
  const others = groupFields
    .filter((candidate) => candidate.index !== field.index)
    .map((candidate) => state.ownership[candidate.index]?.houses ?? 0);
  const maxOther = Math.max(...others);
  if (ownership.houses < maxOther) {
    return fail('Sprzedawaj równomiernie. Najpierw sprzedaj budynek z pola, na którym jest ich więcej.');
  }

  const wasHotel = ownership.houses === 5;
  const refund = Math.round(field.houseCost / 2);
  ownership.houses -= 1;
  player.balance += refund;
  addLog(
    state,
    `${player.name} sprzedaje ${wasHotel ? 'hotel' : 'budynek'} na polu ${field.name} za ${formatMoney(refund)}.`,
    { kind: 'sell', amount: refund, playerId: player.id },
  );
  return ok({ action: 'sold', houses: ownership.houses, refund });
}

export function mortgageProperty(state, fieldIndex) {
  const context = requireManagedField(state, fieldIndex);
  if (context.error) return fail(context.error);
  const { player, field, ownership } = context;

  if (ownership.mortgaged) return fail('To pole jest już zastawione.');
  if (field.type === 'property') {
    const groupFields = FIELDS.filter((candidate) => candidate.group === field.group);
    const hasBuildings = groupFields.some((candidate) => (state.ownership[candidate.index]?.houses ?? 0) > 0);
    if (hasBuildings) {
      return fail('Najpierw sprzedaj wszystkie budynki w tej grupie kolorów.');
    }
  }

  ownership.mortgaged = true;
  player.balance += field.mortgage;
  addLog(state, `${player.name} zastawia pole ${field.name} i otrzymuje ${formatMoney(field.mortgage)}.`, {
    kind: 'mortgage',
    amount: field.mortgage,
    playerId: player.id,
  });
  return ok({ action: 'mortgaged', amount: field.mortgage });
}

export function unmortgageProperty(state, fieldIndex) {
  const context = requireManagedField(state, fieldIndex);
  if (context.error) return fail(context.error);
  const { player, field, ownership } = context;

  if (!ownership.mortgaged) return fail('To pole nie jest zastawione.');
  const cost = Math.round(field.mortgage * 1.1);
  if (player.balance < cost) {
    return fail(`Brakuje ${formatMoney(cost - player.balance)} na zdjęcie zastawu. Koszt to ${formatMoney(cost)}.`);
  }

  player.balance -= cost;
  ownership.mortgaged = false;
  addLog(state, `${player.name} zdejmuje zastaw z pola ${field.name} (${formatMoney(cost)}).`, {
    kind: 'unmortgage',
    amount: -cost,
    playerId: player.id,
  });
  return ok({ action: 'unmortgaged', cost });
}

export function mortgageCost(field) {
  return Math.round(field.mortgage * 1.1);
}
