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
} from './data.js';

const MANAGED_PHASES = ['await_roll', 'await_end'];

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
    pendingLanding: null,
    pendingPurchase: null,
    pendingPayment: null,
    pendingRoll: null,
    lastDice: null,
    pendingExtraRoll: false,
    doublesCount: 0,
    decks: { chance: [], community: [] },
    deckIndexes: { chance: 0, community: 0 },
    log: [],
    logSeq: 0,
    winnerId: null,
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
  state.pendingLanding = null;
  state.pendingPurchase = null;
  state.pendingPayment = null;
  state.pendingRoll = null;
}

function randomDie() {
  return Math.floor(Math.random() * 6) + 1;
}

function shuffle(list, rng) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normaliseDice(forced) {
  if (!forced) return { d1: randomDie(), d2: randomDie() };
  const d1 = Number(forced.d1);
  const d2 = Number(forced.d2);
  if (![d1, d2].every((value) => Number.isInteger(value) && value >= 1 && value <= 6)) {
    return null;
  }
  return { d1, d2 };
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
  state.phase = 'await_roll';
  state.turn = 1;
  state.currentPlayerId = state.players[0].id;
  state.ownership = {};
  clearPending(state);
  state.pendingExtraRoll = false;
  state.doublesCount = 0;
  state.lastDice = null;
  state.log = [];
  state.logSeq = 0;
  state.winnerId = null;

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

export function calculateRent(state, fieldIndex, diceSum = state.lastDice?.sum) {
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
    const sum = Number.isFinite(Number(diceSum)) ? Number(diceSum) : 7;
    const multiplier = count >= 2 ? 10 : 4;
    return { amount: multiplier * sum, label: `${multiplier} × ${sum} oczek` };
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
  state.pendingExtraRoll = false;
  state.doublesCount = 0;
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
  state.pendingExtraRoll = false;
  state.doublesCount = 0;
  clearPending(state);
  addLog(state, `${player.name} trafia do więzienia.`, { kind: 'jail', playerId: player.id });
}

function moveAndLand(state, player, steps) {
  const raw = player.position + steps;
  const target = raw % 40;
  const passedStart = raw >= 40;

  player.position = target;
  state.pendingLanding = target;
  state.pendingPurchase = null;
  state.pendingPayment = null;
  state.pendingRoll = null;
  state.phase = 'await_field';

  if (passedStart) {
    player.balance += START_SALARY;
    addLog(state, `${player.name} przechodzi przez Start i odbiera ${formatMoney(START_SALARY)}.`, {
      kind: 'money-in',
      amount: START_SALARY,
      playerId: player.id,
    });
  }

  const field = FIELD_BY_INDEX.get(target);
  addLog(state, `${player.name} zatrzymuje się na polu: ${field.name} (${field.cardCode}).`, {
    kind: 'move',
    playerId: player.id,
  });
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

/** Kończy turę lub zostawia przy stole tego samego gracza, jeśli miał dublet. */
function finishTurnAfterAction(state) {
  if (state.status !== 'playing') return;
  clearPending(state);
  const player = currentPlayer(state);

  if (
    state.pendingExtraRoll &&
    player?.active &&
    !player.inJail &&
    state.doublesCount > 0
  ) {
    state.phase = 'await_roll';
    addLog(state, `${player.name} ma dublet i rzuca ponownie.`, {
      kind: 'roll',
      playerId: player.id,
    });
    return;
  }

  endTurn(state);
}

function endTurn(state) {
  clearPending(state);
  state.pendingExtraRoll = false;
  state.doublesCount = 0;

  const nextId = nextActivePlayerId(state, state.currentPlayerId);
  if (!nextId) {
    const survivors = activePlayers(state);
    finishGame(state, survivors[0] ?? null);
    return;
  }
  state.currentPlayerId = nextId;
  state.turn += 1;
  state.phase = 'await_roll';
}

export function rollDice(state, forced = null) {
  if (state.status !== 'playing' || state.phase !== 'await_roll') {
    return fail('Teraz nie można rzucić kośćmi.');
  }
  const player = currentPlayer(state);
  if (!player?.active) return fail('Brak aktywnego gracza.');

  const rolled = normaliseDice(forced);
  if (!rolled) return fail('Kostki muszą mieć wartości od 1 do 6.');

  const dice = {
    d1: rolled.d1,
    d2: rolled.d2,
    sum: rolled.d1 + rolled.d2,
    isDouble: rolled.d1 === rolled.d2,
  };
  state.lastDice = dice;

  addLog(state, `${player.name} rzuca ${dice.d1} + ${dice.d2} = ${dice.sum}.`, {
    kind: 'roll',
    playerId: player.id,
  });

  if (player.inJail) {
    state.pendingExtraRoll = false;
    state.doublesCount = 0;

    if (dice.isDouble) {
      player.inJail = false;
      player.jailRolls = 0;
      addLog(state, `${player.name} wyrzuca dublet i wychodzi z więzienia.`, {
        kind: 'jail',
        playerId: player.id,
      });
      moveAndLand(state, player, dice.sum);
      return ok({ action: 'jail-exit-move', dice });
    }

    player.jailRolls += 1;
    if (player.jailRolls >= 3) {
      state.pendingPayment = {
        amount: JAIL_FINE,
        toPlayerId: null,
        reason: 'jail',
        fieldIndex: null,
        note: 'Kaucja za wyjście z więzienia',
      };
      state.pendingRoll = dice;
      state.pendingLanding = null;
      state.phase = 'await_payment';
      addLog(state, `${player.name} nie wyrzucił dubletu w trzeciej próbie. Musi zapłacić kaucję.`, {
        kind: 'jail',
        playerId: player.id,
      });
      return ok({ action: 'jail-fine-due', dice });
    }

    state.pendingRoll = dice;
    state.pendingLanding = null;
    state.phase = 'jail_choice';
    return ok({ action: 'jail-choice', dice });
  }

  if (dice.isDouble) {
    state.doublesCount += 1;
    if (state.doublesCount >= 3) {
      addLog(state, `${player.name} wyrzuca trzeciego dubleta z rzędu.`, {
        kind: 'jail',
        playerId: player.id,
      });
      sendToJail(state, player);
      endTurn(state);
      return ok({ action: 'triple-double-jail', dice });
    }
    state.pendingExtraRoll = true;
  } else {
    state.doublesCount = 0;
    state.pendingExtraRoll = false;
  }

  moveAndLand(state, player, dice.sum);
  return ok({ action: 'move', dice });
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
    finishTurnAfterAction(state);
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
    finishTurnAfterAction(state);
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
    state.pendingLanding = null;
    state.pendingPurchase = null;
    state.phase = 'await_payment';
    return ok({ action: 'card-pay-pending', card, amount: effect.amount });
  }

  if (effect.type === 'jail') {
    sendToJail(state, player);
    finishTurnAfterAction(state);
    return ok({ action: 'card-jail', card });
  }

  return fail('Nieznany efekt karty.');
}

export function scanField(state, fieldIndex) {
  if (state.status !== 'playing' || state.phase !== 'await_field') {
    return fail('Teraz nie trzeba skanować karty pola.');
  }
  const player = currentPlayer(state);
  const expectedIndex = state.pendingLanding;
  const field = FIELD_BY_INDEX.get(Number(fieldIndex));
  if (!player || !field) return fail('Nieprawidłowe pole.');
  if (field.index !== expectedIndex) {
    const expectedField = FIELD_BY_INDEX.get(expectedIndex);
    return fail(
      `To karta pola ${field.name} (${field.cardCode}). Zeskanuj kartę pola, na którym stoisz: ${expectedField.name} (${expectedField.cardCode}).`,
    );
  }

  const ownership = state.ownership[field.index];

  if (field.buyable) {
    if (!ownership) {
      state.pendingPurchase = field.index;
      state.pendingLanding = null;
      state.phase = 'await_purchase';
      return ok({ action: 'purchase-pending', field });
    }

    if (ownership.ownerId === player.id) {
      state.pendingLanding = null;
      state.pendingPurchase = null;
      state.pendingPayment = null;
      state.phase = 'await_end';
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
      finishTurnAfterAction(state);
      return ok({ action: 'rent-skipped', field });
    }

    const rent = calculateRent(state, field.index);
    state.pendingPayment = {
      amount: rent.amount,
      toPlayerId: owner.id,
      reason: 'rent',
      fieldIndex: field.index,
      note: rent.label,
    };
    state.pendingLanding = null;
    state.pendingPurchase = null;
    state.phase = 'await_payment';
    return ok({ action: 'rent-due', field, owner, rent });
  }

  state.pendingLanding = null;

  if (field.type === 'go' || field.type === 'jail' || field.type === 'freeparking') {
    finishTurnAfterAction(state);
    return ok({ action: 'noop', field });
  }

  if (field.type === 'gotojail') {
    sendToJail(state, player);
    finishTurnAfterAction(state);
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
  addLog(state, `${player.name} nie kupuje pola ${field.name}.`, {
    kind: 'info',
    playerId: player.id,
  });
  finishTurnAfterAction(state);
  return ok();
}

export function endTurnAction(state) {
  if (state.status !== 'playing' || state.phase !== 'await_end') {
    return fail('Nie ma teraz tury do zakończenia.');
  }
  finishTurnAfterAction(state);
  return ok();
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
  state.pendingExtraRoll = false;
  state.doublesCount = 0;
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
  const pendingRoll = state.pendingRoll;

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
  } else if (reason === 'jail') {
    addLog(state, `${player.name} płaci ${formatMoney(amount)} kaucji.`, {
      kind: 'money-out',
      amount: -amount,
      playerId: player.id,
    });
  }

  state.pendingPayment = null;
  state.pendingRoll = null;
  state.pendingLanding = null;
  state.pendingPurchase = null;

  if (reason === 'jail') {
    player.inJail = false;
    player.jailRolls = 0;
    addLog(state, `${player.name} wychodzi z więzienia i przesuwa się o ${pendingRoll.sum} pól.`, {
      kind: 'jail',
      playerId: player.id,
    });
    moveAndLand(state, player, pendingRoll.sum);
    return ok({ action: 'paid-jail', amount });
  }

  finishTurnAfterAction(state);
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
    finishTurnAfterAction(state);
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

/**
 * Skrót dla przycisku „zapłać kaucję i wyjdź”: jedna karta gracza załatwia
 * wybór i płatność. Błędna karta nie zmienia stanu gry.
 */
export function scanJailExit(state, cardNumber) {
  if (state.status !== 'playing' || state.phase !== 'jail_choice') {
    return fail('Teraz nie ma wyboru w więzieniu.');
  }
  const player = currentPlayer(state);
  if (!player?.active) return fail('Brak aktywnego gracza.');
  if (Number(cardNumber) !== player.cardNumber) {
    const other = getPlayerByCardNumber(state, cardNumber);
    return fail(
      `Kaucję płaci ${player.name} (karta ${player.cardCode}). Przyłożono kartę ${other?.name ?? 'innego gracza'}.`,
    );
  }
  const choice = jailChoice(state, 'pay');
  if (!choice.ok) return choice;
  return scanPlayerCard(state, cardNumber);
}

export function jailChoice(state, choice) {
  if (state.status !== 'playing' || state.phase !== 'jail_choice') {
    return fail('Teraz nie ma wyboru w więzieniu.');
  }
  const player = currentPlayer(state);
  if (!player) return fail('Brak aktywnego gracza.');

  if (choice === 'stay') {
    addLog(state, `${player.name} zostaje w więzieniu.`, { kind: 'jail', playerId: player.id });
    finishTurnAfterAction(state);
    return ok({ action: 'stayed' });
  }

  if (choice === 'pay') {
    state.pendingPayment = {
      amount: JAIL_FINE,
      toPlayerId: null,
      reason: 'jail',
      fieldIndex: null,
      note: 'Kaucja za wyjście z więzienia',
    };
    state.phase = 'await_payment';
    return ok({ action: 'jail-fine-pending' });
  }

  return fail('Nieznany wybór.');
}

// ---------------------------------------------------------------------------
// Zarządzanie posesjami (panel boczny)
// ---------------------------------------------------------------------------

function requireManagedField(state, fieldIndex) {
  if (!canManageNow(state)) {
    return { error: 'Zarządzać posesjami można przed rzutem lub po postoju na własnym polu.' };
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
