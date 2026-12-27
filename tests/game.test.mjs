import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addPlayer,
  buildHouse,
  calculateRent,
  canManageNow,
  createLobbyState,
  currentPlayer,
  declinePurchase,
  endTurnAction,
  jailChoice,
  mortgageCost,
  mortgageProperty,
  removePlayer,
  rollDice,
  scanField,
  scanJailExit,
  scanPlayerCard,
  sellBuilding,
  startGame,
  unmortgageProperty,
} from '../src/game.js';
import { parseCode, fieldPayload, playerPayload } from '../src/codes.js';
import { FIELDS } from '../src/data.js';

function lobby(names = ['Anna', 'Piotr']) {
  const state = createLobbyState();
  names.forEach((name, index) => {
    const result = addPlayer(state, index + 1, name);
    assert.equal(result.ok, true, result.error);
  });
  return state;
}

function started(names = ['Anna', 'Piotr']) {
  const state = lobby(names);
  const result = startGame(state, () => 0.42);
  assert.equal(result.ok, true, result.error);
  return state;
}

function owner(state, fieldIndex, playerId, houses = 0, mortgaged = false) {
  state.ownership[fieldIndex] = { ownerId: playerId, houses, mortgaged };
}

function setTurn(state, playerId, phase = 'await_roll') {
  state.currentPlayerId = playerId;
  state.phase = phase;
}

function assertError(result, fragment) {
  assert.equal(result.ok, false);
  if (fragment) assert.match(result.error, fragment);
}

// ---------------------------------------------------------------------------
// Lobby i start
// ---------------------------------------------------------------------------

test('lobby: karta, imię i minimum dwóch graczy', () => {
  const state = createLobbyState();
  assertError(startGame(state), /co najmniej/);

  assert.equal(addPlayer(state, 1, '  Anna  ').ok, true);
  assertError(addPlayer(state, 1, 'Piotr'), /już przypisana/);
  assertError(addPlayer(state, 2, 'anna'), /już jest w grze/);
  assertError(addPlayer(state, 2, '   '), /Wpisz imię/);
  assertError(addPlayer(state, 7, 'Ola'), /karta gracza/);

  assert.equal(addPlayer(state, 2, 'Piotr').ok, true);
  assert.equal(removePlayer(state, 'p2').ok, true);
  assertError(startGame(state), /co najmniej/);
  assert.equal(addPlayer(state, 2, 'Piotr').ok, true);

  const started = startGame(state, () => 0.42);
  assert.equal(started.ok, true);
  assert.equal(state.status, 'playing');
  assert.equal(state.phase, 'await_roll');
  assert.equal(state.currentPlayerId, 'p1');
  assert.equal(state.turn, 1);
  assert.equal(state.players[0].balance, 1500);
  assert.equal(state.decks.chance.length, 12);
  assert.equal(state.decks.community.length, 12);
});

// ---------------------------------------------------------------------------
// Zakup, czynsz, dublet
// ---------------------------------------------------------------------------

test('zakup: przejście przez Start, zła karta, zakup i automatyczne przekazanie tury', () => {
  const state = started();
  state.players[0].position = 38;

  const rolled = rollDice(state, { d1: 1, d2: 2 });
  assert.equal(rolled.ok, true);
  assert.equal(state.players[0].position, 1);
  assert.equal(state.players[0].balance, 1700, 'przejście przez Start daje 200 zł');
  assert.equal(state.phase, 'await_field');
  assert.equal(state.pendingLanding, 1);

  assertError(scanField(state, 2), /Zeskanuj kartę pola, na którym stoisz/);
  assert.equal(scanField(state, 1).action, 'purchase-pending');
  assert.equal(state.phase, 'await_purchase');

  assertError(scanPlayerCard(state, 2), /Zakup potwierdza Anna/);
  assert.equal(state.phase, 'await_purchase', 'błędna karta nie zmienia stanu');

  const bought = scanPlayerCard(state, 1);
  assert.equal(bought.ok, true);
  assert.equal(state.ownership[1].ownerId, 'p1');
  assert.equal(state.players[0].balance, 1640);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.phase, 'await_roll');
  assert.equal(state.turn, 2);
});

test('zakup: brak środków i rezygnacja', () => {
  const state = started();
  state.players[0].position = 37;
  rollDice(state, { d1: 1, d2: 1 }); // dublet, pole 39 (Kraków, 400 zł)
  assert.equal(state.pendingLanding, 39);
  scanField(state, 39);
  state.players[0].balance = 100;

  assertError(scanPlayerCard(state, 1), /Brakuje 300 zł/);
  assert.equal(state.ownership[39], undefined);

  assert.equal(declinePurchase(state).ok, true);
  assert.equal(state.currentPlayerId, 'p1', 'po dubletcie gracz rzuca ponownie');
  assert.equal(state.phase, 'await_roll');
});

test('czynsz: właściciel skanuje pole, płatnik przykłada swoją kartę', () => {
  const state = started();
  owner(state, 1, 'p1');
  setTurn(state, 'p2');
  state.players[1].position = 38;

  rollDice(state, { d1: 1, d2: 2 });
  assert.equal(state.phase, 'await_field');
  const due = scanField(state, 1);
  assert.equal(due.ok, true);
  assert.equal(due.action, 'rent-due');
  assert.equal(state.phase, 'await_payment');
  assert.equal(state.pendingPayment.amount, 2);
  assert.equal(state.pendingPayment.toPlayerId, 'p1');

  assertError(scanPlayerCard(state, 1), /Tę płatność wnosi Piotr/);
  assert.equal(scanPlayerCard(state, 2).ok, true);

  assert.equal(state.players[1].balance, 1698);
  assert.equal(state.players[0].balance, 1502);
  assert.equal(state.currentPlayerId, 'p1');
  assert.equal(state.phase, 'await_roll');
});

test('czynsz: podwojenie za całą grupę, dworce i media', () => {
  const state = started();
  owner(state, 1, 'p1');
  owner(state, 3, 'p1');
  assert.equal(calculateRent(state, 1).amount, 4, 'cała grupa brązowa bez budynków = 2 × 2 zł');
  assert.equal(calculateRent(state, 3).amount, 8);

  owner(state, 5, 'p1');
  assert.equal(calculateRent(state, 5).amount, 25);
  owner(state, 15, 'p1');
  assert.equal(calculateRent(state, 5).amount, 50);
  owner(state, 25, 'p1');
  assert.equal(calculateRent(state, 5).amount, 100);
  owner(state, 35, 'p1');
  assert.equal(calculateRent(state, 5).amount, 200);

  owner(state, 12, 'p1');
  assert.equal(calculateRent(state, 12, 9).amount, 36);
  owner(state, 28, 'p1');
  assert.equal(calculateRent(state, 12, 9).amount, 90);

  state.players[0].balance = 5000;
  assert.equal(buildHouse(state, 1).ok, true);
  assert.equal(calculateRent(state, 1).amount, 10, 'czynsz z jednym domem');
});

test('dublet daje ponowny rzut, a zwykły rzut kończy turę', () => {
  const state = started();
  state.players[0].position = 5;

  rollDice(state, { d1: 2, d2: 2 });
  assert.equal(state.pendingLanding, 9);
  scanField(state, 9);
  assert.equal(scanPlayerCard(state, 1).ok, true);
  assert.equal(state.currentPlayerId, 'p1');
  assert.equal(state.phase, 'await_roll');
  assert.equal(state.turn, 1);
  assert.equal(state.doublesCount, 1);

  rollDice(state, { d1: 1, d2: 2 });
  assert.equal(state.pendingLanding, 12);
  scanField(state, 12);
  assert.equal(declinePurchase(state).ok, true);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.phase, 'await_roll');
  assert.equal(state.turn, 2);
});

test('trzeci dublet z rzędu kończy turę w więzieniu', () => {
  const state = started();
  state.decks.chance = ['ch03']; // karta: zapłać 100 zł
  state.deckIndexes.chance = 0;

  rollDice(state, { d1: 1, d2: 1 }); // Start -> Szansa (2)
  scanField(state, 2);
  assert.equal(state.phase, 'await_payment');
  assert.equal(scanPlayerCard(state, 1).ok, true);
  assert.equal(state.phase, 'await_roll');
  assert.equal(state.doublesCount, 1);

  rollDice(state, { d1: 1, d2: 1 }); // Szansa (2) -> Podatek (4)
  scanField(state, 4);
  assert.equal(state.phase, 'await_payment');
  assert.equal(scanPlayerCard(state, 1).ok, true);
  assert.equal(state.phase, 'await_roll');
  assert.equal(state.doublesCount, 2);

  const third = rollDice(state, { d1: 1, d2: 1 });
  assert.equal(third.action, 'triple-double-jail');
  assert.equal(state.players[0].inJail, true);
  assert.equal(state.players[0].position, 10);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.phase, 'await_roll');
});

// ---------------------------------------------------------------------------
// Więzienie
// ---------------------------------------------------------------------------

test('więzienie: dublet zwalnia i przenosi od razu', () => {
  const state = started();
  const player = state.players[0];
  player.position = 10;
  player.inJail = true;

  const result = rollDice(state, { d1: 2, d2: 2 });
  assert.equal(result.action, 'jail-exit-move');
  assert.equal(player.inJail, false);
  assert.equal(player.position, 14);
  assert.equal(state.phase, 'await_field');
  assert.equal(state.currentPlayerId, 'p1');
});

test('więzienie: brak dubletu daje wybór, a kaucja przenosi o wynik rzutu', () => {
  const state = started();
  const player = state.players[0];
  player.position = 10;
  player.inJail = true;

  assert.equal(rollDice(state, { d1: 3, d2: 4 }).action, 'jail-choice');
  assert.equal(state.phase, 'jail_choice');
  assert.equal(player.jailRolls, 1);

  assert.equal(jailChoice(state, 'pay').ok, true);
  assert.equal(state.phase, 'await_payment');
  assert.equal(state.pendingPayment.amount, 50);
  assertError(scanPlayerCard(state, 2), /Tę płatność wnosi Anna/);
  assert.equal(scanPlayerCard(state, 1).ok, true);

  assert.equal(player.balance, 1450);
  assert.equal(player.inJail, false);
  assert.equal(player.position, 17);
  assert.equal(state.phase, 'await_field');
  assert.equal(state.pendingLanding, 17);
  assert.equal(state.currentPlayerId, 'p1');
});

test('więzienie: jedna karta gracza wystarcza do zapłaty kaucji po nieudanym rzucie', () => {
  const state = started();
  const player = state.players[0];
  player.position = 10;
  player.inJail = true;

  rollDice(state, { d1: 2, d2: 5 });
  assert.equal(state.phase, 'jail_choice');
  assertError(scanJailExit(state, 2), /Kaucję płaci Anna/);
  assert.equal(state.phase, 'jail_choice', 'błędna karta nie uruchamia płatności');

  const result = scanJailExit(state, 1);
  assert.equal(result.ok, true);
  assert.equal(player.balance, 1450);
  assert.equal(player.inJail, false);
  assert.equal(player.position, 17);
  assert.equal(state.phase, 'await_field');
});

test('więzienie: zostanie kończy turę, trzecia próba wymusza kaucję', () => {
  const state = started();
  const player = state.players[0];
  player.position = 10;
  player.inJail = true;

  rollDice(state, { d1: 2, d2: 3 });
  assert.equal(jailChoice(state, 'stay').ok, true);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(player.inJail, true);
  assert.equal(player.position, 10);

  setTurn(state, 'p1');
  player.jailRolls = 2;
  const third = rollDice(state, { d1: 1, d2: 2 });
  assert.equal(third.action, 'jail-fine-due');
  assert.equal(state.phase, 'await_payment');
  assert.equal(state.pendingPayment.amount, 50);
  assert.equal(scanPlayerCard(state, 1).ok, true);
  assert.equal(player.position, 13);
  assert.equal(player.balance, 1450);
  assert.equal(player.inJail, false);
});

// ---------------------------------------------------------------------------
// Karty, podatki, pola specjalne
// ---------------------------------------------------------------------------

test('Szansa: karta z premią, karta z opłatą, Start i więzienie', () => {
  // Premia + dublet => ten sam gracz rzuca ponownie.
  let state = started();
  state.players[0].position = 5;
  state.decks.chance = ['ch05'];
  state.deckIndexes.chance = 0;
  rollDice(state, { d1: 1, d2: 1 });
  const premium = scanField(state, 7);
  assert.equal(premium.action, 'card-receive');
  assert.equal(state.players[0].balance, 1650);
  assert.equal(state.currentPlayerId, 'p1');
  assert.equal(state.phase, 'await_roll');

  // Karta "Przejdź na Start" zabiera na pole 0 i daje 200 zł.
  state = started();
  state.players[0].position = 2;
  state.decks.chance = ['ch01'];
  state.deckIndexes.chance = 0;
  rollDice(state, { d1: 2, d2: 3 });
  const start = scanField(state, 7);
  assert.equal(start.action, 'card-start');
  assert.equal(state.players[0].position, 0);
  assert.equal(state.players[0].balance, 1700);
  assert.equal(state.currentPlayerId, 'p2');

  // Karta z opłatą czeka na kartę gracza.
  state = started();
  state.players[0].position = 2;
  state.decks.chance = ['ch03'];
  state.deckIndexes.chance = 0;
  rollDice(state, { d1: 2, d2: 3 });
  scanField(state, 7);
  assert.equal(state.phase, 'await_payment');
  assert.equal(state.pendingPayment.reason, 'card');
  assert.equal(state.pendingPayment.amount, 100);
  assert.equal(scanPlayerCard(state, 1).ok, true);
  assert.equal(state.players[0].balance, 1400);
  assert.equal(state.currentPlayerId, 'p2');

  // Karta "Idź do więzienia".
  state = started();
  state.players[0].position = 2;
  state.decks.chance = ['ch04'];
  state.deckIndexes.chance = 0;
  rollDice(state, { d1: 2, d2: 3 });
  scanField(state, 7);
  assert.equal(state.players[0].inJail, true);
  assert.equal(state.players[0].position, 10);
  assert.equal(state.currentPlayerId, 'p2');
});

test('Kasa Społeczna i podatek dochodowy', () => {
  const state = started();
  state.players[0].position = 14;
  state.decks.community = ['sp01'];
  state.deckIndexes.community = 0;

  rollDice(state, { d1: 1, d2: 2 }); // 14 -> 17 (Kasa Społeczna)
  const card = scanField(state, 17);
  assert.equal(card.action, 'card-receive');
  assert.equal(state.players[0].balance, 1600);
  assert.equal(state.currentPlayerId, 'p2');

  setTurn(state, 'p2');
  state.players[1].position = 0;
  rollDice(state, { d1: 2, d2: 2 }); // 0 -> 4 (podatek)
  const tax = scanField(state, 4);
  assert.equal(tax.action, 'tax-due');
  assert.equal(state.pendingPayment.amount, 200);
  assert.equal(scanPlayerCard(state, 2).ok, true);
  assert.equal(state.players[1].balance, 1300);
  assert.equal(state.currentPlayerId, 'p2', 'dublet pozwala rzucić ponownie');
  assert.equal(state.phase, 'await_roll');
});

test('pole "Idź do więzienia" i własna posesja', () => {
  let state = started();
  state.players[0].position = 27;
  rollDice(state, { d1: 1, d2: 2 }); // 27 -> 30
  const field = FIELDS[30];
  assert.equal(field.type, 'gotojail');
  assert.equal(scanField(state, 30).action, 'go-to-jail');
  assert.equal(state.players[0].inJail, true);
  assert.equal(state.players[0].position, 10);
  assert.equal(state.currentPlayerId, 'p2');

  state = started();
  owner(state, 23, 'p1');
  state.players[0].position = 20;
  rollDice(state, { d1: 1, d2: 2 }); // 20 -> 23
  const own = scanField(state, 23);
  assert.equal(own.action, 'own-field');
  assert.equal(state.phase, 'await_end');
  assertError(buildHouse(state, 23), /Kup wszystkie pola/);
  assert.equal(endTurnAction(state).ok, true);
  assert.equal(state.currentPlayerId, 'p2');
});

// ---------------------------------------------------------------------------
// Bankructwo
// ---------------------------------------------------------------------------

test('bankructwo: podatek przy dwóch graczach kończy grę', () => {
  const state = started();
  owner(state, 1, 'p1');
  state.players[0].balance = 50;
  state.players[0].position = 0;

  rollDice(state, { d1: 2, d2: 2 }); // dublet, 0 -> 4 (podatek 200)
  scanField(state, 4);
  const result = scanPlayerCard(state, 1);
  assert.equal(result.action, 'bankrupt');

  assert.equal(state.players[0].active, false);
  assert.equal(state.players[0].balance, 0);
  assert.equal(state.ownership[1], undefined);
  assert.equal(state.status, 'finished');
  assert.equal(state.winnerId, 'p2');
  assert.equal(state.phase, 'finished');
});

test('bankructwo: czynsz oddaje resztę i posesje właścicielowi, tura przechodzi dalej', () => {
  const state = started(['Anna', 'Piotr', 'Ewa']);
  owner(state, 1, 'p2', 5); // hotel: czynsz 250 zł
  owner(state, 3, 'p1');
  state.players[0].position = 38;

  rollDice(state, { d1: 1, d2: 2 }); // 38 -> 1, przejście przez Start
  state.players[0].balance = 10;
  const due = scanField(state, 1);
  assert.equal(due.action, 'rent-due');
  assert.equal(state.pendingPayment.amount, 250);

  const result = scanPlayerCard(state, 1);
  assert.equal(result.action, 'bankrupt');
  assert.equal(state.players[0].active, false);
  assert.equal(state.players[1].balance, 1510);
  assert.equal(state.players[2].balance, 1500);
  assert.equal(state.ownership[3].ownerId, 'p2');
  assert.equal(state.ownership[1].ownerId, 'p2');
  assert.equal(state.status, 'playing');
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.phase, 'await_roll');
});

// ---------------------------------------------------------------------------
// Budowa, sprzedaż, zastaw
// ---------------------------------------------------------------------------

test('budowa: cała grupa, równomiernie, hotel i sprzedaż', () => {
  const state = started();
  owner(state, 6, 'p1');
  owner(state, 8, 'p1');
  owner(state, 9, 'p1');

  assertError(buildHouse(state, 5), /nie należy/);
  assert.equal(buildHouse(state, 6).ok, true);
  assertError(buildHouse(state, 6), /Buduj równomiernie/);
  assert.equal(buildHouse(state, 8).ok, true);
  assert.equal(buildHouse(state, 9).ok, true);

  // Wyrównane budowanie do hotelu na polu 6.
  for (const index of [6, 8, 9, 6, 8, 9, 6, 8, 9, 6]) {
    const result = buildHouse(state, index);
    assert.equal(result.ok, true, result.error);
  }
  assert.equal(state.ownership[6].houses, 5);
  assert.equal(state.ownership[8].houses, 4);
  assert.equal(state.ownership[9].houses, 4);
  assert.equal(state.players[0].balance, 1500 - 13 * 50);
  assertError(buildHouse(state, 6), /stoi już hotel/);
  assert.equal(calculateRent(state, 6).amount, 550);

  assert.equal(sellBuilding(state, 6).ok, true);
  assert.equal(state.ownership[6].houses, 4);
  assert.equal(state.players[0].balance, 1500 - 13 * 50 + 25);
  assert.equal(sellBuilding(state, 8).ok, true);
  assert.equal(state.ownership[8].houses, 3);
  assert.equal(sellBuilding(state, 9).ok, true);
  assert.equal(state.ownership[9].houses, 3);
  assert.equal(state.players[0].balance, 1500 - 13 * 50 + 3 * 25);
  assertError(sellBuilding(state, 9), /równomiernie/);
});

test('zastaw: blokuje budowę, nie daje czynszu, wykup z 10%', () => {
  const state = started();
  for (const index of [21, 23, 24]) owner(state, index, 'p1');

  assert.equal(mortgageProperty(state, 21).ok, true);
  assert.equal(state.ownership[21].mortgaged, true);
  assert.equal(state.players[0].balance, 1500 + 110);
  assert.equal(calculateRent(state, 21).amount, 0);
  assertError(mortgageProperty(state, 21), /już zastawione/);
  assertError(buildHouse(state, 23), /zastawione pole/);

  const cost = mortgageCost(FIELDS[21]);
  assert.equal(cost, 121);
  assert.equal(unmortgageProperty(state, 21).ok, true);
  assert.equal(state.players[0].balance, 1500 + 110 - 121);
  assert.equal(state.ownership[21].mortgaged, false);
  assertError(unmortgageProperty(state, 21), /nie jest zastawione/);
});

test('zastaw: nie można zastawić pola z budynkami w grupie', () => {
  const state = started();
  for (const index of [21, 23, 24]) owner(state, index, 'p1');
  state.ownership[23].houses = 1;
  assertError(mortgageProperty(state, 21), /Najpierw sprzedaj/);
});

test('zarządzanie tylko w swojej turze i tylko swoimi polami', () => {
  const state = started();
  owner(state, 1, 'p1');
  assert.equal(canManageNow(state), true);
  assertError(buildHouse(state, 1), /Kup wszystkie/);

  setTurn(state, 'p2');
  assertError(mortgageProperty(state, 1), /tylko swoimi posesjami/);

  setTurn(state, 'p1', 'await_payment');
  assert.equal(canManageNow(state), false);
  assertError(mortgageProperty(state, 1), /przed rzutem/);
  owner(state, 5, 'p1');
  setTurn(state, 'p1', 'await_roll');
  assert.equal(mortgageProperty(state, 5).ok, true, 'dworzec można zastawić bez budynków');
});

// ---------------------------------------------------------------------------
// Kody
// ---------------------------------------------------------------------------

test('kody QR: pełny zapis, skróty i odrzucanie obcych kodów', () => {
  assert.equal(fieldPayload(7), 'MH1-F07');
  assert.equal(playerPayload(3), 'MH1-P3');

  assert.deepEqual(parseCode(' MH1-F07 '), { kind: 'field', index: 7, code: 'F07' });
  assert.deepEqual(parseCode('mh1:f7'), { kind: 'field', index: 7, code: 'F07' });
  assert.deepEqual(parseCode('F39'), { kind: 'field', index: 39, code: 'F39' });
  assert.deepEqual(parseCode('F0'), { kind: 'field', index: 0, code: 'F00' });
  assert.deepEqual(parseCode('MH1-P1'), { kind: 'player', number: 1, id: 'p1', code: 'P1' });
  assert.deepEqual(parseCode('p06'), { kind: 'player', number: 6, id: 'p6', code: 'P6' });

  assert.equal(parseCode('F40'), null);
  assert.equal(parseCode('P7'), null);
  assert.equal(parseCode('P0'), null);
  assert.equal(parseCode('https://example.com'), null);
  assert.equal(parseCode(''), null);
  assert.equal(parseCode(null), null);
});
