import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addPlayer,
  auctionBid,
  auctionPass,
  buildHouse,
  calculateRent,
  canManageNow,
  payUtility,
  createLobbyState,
  currentBidder,
  currentPlayer,
  declinePurchase,
  endTurnAction,
  extraRoll,
  goToJail,
  mortgageCost,
  mortgageProperty,
  payJailBail,
  removePlayer,
  scanField,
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

function setTurn(state, playerId, phase = 'await_move') {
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
  assert.equal(state.phase, 'await_move');
  assert.equal(state.currentPlayerId, 'p1');
  assert.equal(state.turn, 1);
  assert.equal(state.players[0].balance, 1500);
  assert.equal(state.decks.chance.length, 12);
  assert.equal(state.decks.community.length, 12);
});

// ---------------------------------------------------------------------------
// Skan pola, zakup, czynsz
// ---------------------------------------------------------------------------

test('zakup: skan pola po przejściu przez Start, zakup i koniec tury', () => {
  const state = started();
  state.players[0].position = 38;

  const scan = scanField(state, 1);
  assert.equal(scan.action, 'purchase-pending');
  assert.equal(state.players[0].position, 1);
  assert.equal(state.players[0].balance, 1700, 'przejście przez Start daje 200 zł');
  assert.equal(state.phase, 'await_purchase');
  assert.equal(state.pendingPurchase, 1);

  assertError(scanPlayerCard(state, 2), /Zakup potwierdza Anna/);
  assert.equal(state.phase, 'await_purchase', 'błędna karta nie zmienia stanu');

  const bought = scanPlayerCard(state, 1);
  assert.equal(bought.ok, true);
  assert.equal(state.ownership[1].ownerId, 'p1');
  assert.equal(state.players[0].balance, 1640);
  assert.equal(state.currentPlayerId, 'p1');
  assert.equal(state.phase, 'await_end', 'po zakupie gracz wybiera dublet albo koniec tury');

  assert.equal(endTurnAction(state).ok, true);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.phase, 'await_move');
  assert.equal(state.turn, 2);
});

test('zakup: brak środków, rezygnacja i dublet', () => {
  const state = started();
  state.players[0].position = 37;
  scanField(state, 39); // Kraków, 400 zł
  assert.equal(state.phase, 'await_purchase');
  state.players[0].balance = 100;

  assertError(scanPlayerCard(state, 1), /Brakuje 300 zł/);
  assert.equal(state.ownership[39], undefined);

  assert.equal(declinePurchase(state).ok, true);
  assert.equal(state.phase, 'await_auction', 'rezygnacja z zakupu zaczyna licytację');
  assert.equal(currentBidder(state).id, 'p1', 'pierwszy licytuje gracz, który zrezygnował');
  assert.equal(auctionPass(state).ok, true);
  assert.equal(currentBidder(state).id, 'p2');
  const unsold = auctionPass(state);
  assert.equal(unsold.action, 'auction-unsold');
  assert.equal(state.phase, 'await_end');

  const again = extraRoll(state);
  assert.equal(again.ok, true);
  assert.equal(state.currentPlayerId, 'p1', 'po dubletcie gracz rusza się ponownie');
  assert.equal(state.phase, 'await_move');
  assert.equal(state.turn, 1);

  assertError(extraRoll(state), /po rozliczeniu/);
});

test('licytacja: podbicie, wycofanie i wygrana najwyższą ofertą', () => {
  const state = started();
  state.players[0].position = 37;
  scanField(state, 39); // Kraków, 400 zł
  assert.equal(declinePurchase(state).ok, true);
  assert.equal(state.phase, 'await_auction');
  assert.equal(currentBidder(state).id, 'p1');
  assert.equal(state.pendingPurchase, null);
  assert.equal(state.turn, 1);

  assertError(auctionBid(state, 0), /wpisz kwotę/i);
  assertError(auctionBid(state, 100.5), /wpisz kwotę/i);
  assertError(auctionBid(state, 2000), /Brakuje/);
  assert.equal(state.players[0].balance, 1500, 'błędna oferta nie zmienia salda');

  const first = auctionBid(state, 100);
  assert.equal(first.ok, true);
  assert.equal(first.action, 'auction-bid');
  assert.equal(currentBidder(state).id, 'p2');
  assertError(auctionBid(state, 100), /Minimalna oferta to 101 zł/);
  assertError(auctionBid(state, 50), /Minimalna oferta/);

  const second = auctionBid(state, 120);
  assert.equal(second.ok, true);
  assert.equal(currentBidder(state).id, 'p1');

  const pass = auctionPass(state); // Anna się wycofuje — Piotr wygrywa za 120 zł
  assert.equal(pass.ok, true);
  assert.equal(pass.action, 'auction-won');
  assert.equal(pass.winner.id, 'p2');
  assert.equal(pass.price, 120);
  assert.equal(state.ownership[39].ownerId, 'p2');
  assert.equal(state.players[1].balance, 1380);
  assert.equal(state.players[0].balance, 1500);
  assert.equal(state.auction, null);
  assert.equal(state.phase, 'await_end');
  assert.equal(state.currentPlayerId, 'p1', 'tura wraca do gracza, który zrezygnował');
  assert.equal(state.turn, 1);
  assertError(auctionBid(state, 10), /Teraz nie ma licytacji/);
});

test('licytacja: po wycofaniu pierwszego gracza drugi kupuje za minimalną ofertę', () => {
  const state = started();
  state.players[0].position = 37;
  scanField(state, 39); // Kraków, 400 zł
  declinePurchase(state);

  const pass = auctionPass(state); // Anna się wycofuje
  assert.equal(pass.ok, true);
  assert.equal(pass.action, 'auction-pass');
  assert.equal(currentBidder(state).id, 'p2');
  assert.equal(state.phase, 'await_auction', 'Piotr nadal może licytować');

  const bid = auctionBid(state, 1);
  assert.equal(bid.ok, true);
  assert.equal(bid.action, 'auction-won');
  assert.equal(bid.winner.id, 'p2');
  assert.equal(bid.price, 1);
  assert.equal(state.players[1].balance, 1499);
  assert.equal(state.ownership[39].ownerId, 'p2');
  assert.equal(state.phase, 'await_end');
});

test('czynsz: skan pola, karta płatnika i koniec tury', () => {
  const state = started();
  owner(state, 1, 'p1');
  setTurn(state, 'p2');
  state.players[1].position = 38;

  const due = scanField(state, 1);
  assert.equal(due.ok, true);
  assert.equal(due.action, 'rent-due');
  assert.equal(state.phase, 'await_payment');
  assert.equal(state.pendingPayment.amount, 2);
  assert.equal(state.pendingPayment.toPlayerId, 'p1');

  assertError(scanField(state, 3), /Teraz nie skanujesz pola/);

  assertError(scanPlayerCard(state, 1), /Tę płatność wnosi Piotr/);
  assert.equal(scanPlayerCard(state, 2).ok, true);

  assert.equal(state.players[1].balance, 1698);
  assert.equal(state.players[0].balance, 1502);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.phase, 'await_end');

  assert.equal(endTurnAction(state).ok, true);
  assert.equal(state.currentPlayerId, 'p1');
  assert.equal(state.phase, 'await_move');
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
  assert.equal(calculateRent(state, 12).label, '4 × suma oczek');

  state.players[0].balance = 5000;
  assert.equal(buildHouse(state, 1).ok, true);
  assert.equal(calculateRent(state, 1).amount, 10, 'czynsz z jednym domem');
});

test('media: gracz wpisuje kwotę czynszu i płaci kartą', () => {
  const state = started();
  owner(state, 12, 'p1');
  owner(state, 28, 'p1');
  setTurn(state, 'p2');

  const due = scanField(state, 12);
  assert.equal(due.action, 'utility-due');
  assert.equal(state.phase, 'await_utility');

  assertError(payUtility(state, 2, 0), /wpisz kwotę/i);
  assertError(payUtility(state, 2, 12.5), /wpisz kwotę/i);
  assertError(payUtility(state, 1, 70), /Czynsz płaci Piotr/);
  assert.equal(state.phase, 'await_utility', 'błędna karta nie zmienia tury');

  const paid = payUtility(state, 2, 70);
  assert.equal(paid.ok, true);
  assert.equal(paid.action, 'paid');
  assert.equal(state.players[1].balance, 1430);
  assert.equal(state.players[0].balance, 1570);
  assert.equal(state.phase, 'await_end');
});

test('dublet daje dodatkowy ruch tego samego gracza', () => {
  const state = started();
  state.players[0].position = 5;

  assert.equal(scanField(state, 9).ok, true);
  assert.equal(scanPlayerCard(state, 1).ok, true);
  assert.equal(state.phase, 'await_end');

  assert.equal(extraRoll(state).ok, true);
  assert.equal(state.currentPlayerId, 'p1');
  assert.equal(state.phase, 'await_move');
  assert.equal(state.turn, 1);

  assert.equal(scanField(state, 12).ok, true);
  assert.equal(declinePurchase(state).ok, true);
  assert.equal(auctionPass(state).ok, true);
  assert.equal(auctionPass(state).ok, true);
  assert.equal(state.phase, 'await_end');
  assert.equal(endTurnAction(state).ok, true);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.phase, 'await_move');
  assert.equal(state.turn, 2);
});

test('trzeci dublet z rzędu wysyła gracza do więzienia i kończy turę', () => {
  const state = started();
  state.players[0].position = 5;

  const result = goToJail(state);
  assert.equal(result.ok, true);
  assert.equal(state.players[0].inJail, true);
  assert.equal(state.players[0].position, 10);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.phase, 'await_move');

  setTurn(state, 'p1');
  assertError(goToJail(state), /już jest w więzieniu/);
});

test('trzeci dublet z rzędu automatycznie wysyła do więzienia', () => {
  const state = started();
  state.players[0].position = 5;
  state.phase = 'await_end';

  const first = extraRoll(state);
  assert.equal(first.ok, true);
  assert.equal(first.action, 'extra-roll');
  assert.equal(state.doubles, 1);
  assert.equal(state.phase, 'await_move');
  assert.equal(state.players[0].inJail, false);

  state.phase = 'await_end';
  const second = extraRoll(state);
  assert.equal(second.ok, true);
  assert.equal(state.doubles, 2);
  assert.equal(state.phase, 'await_move');

  state.phase = 'await_end';
  const third = extraRoll(state);
  assert.equal(third.ok, true);
  assert.equal(third.action, 'third-double-jail');
  assert.equal(state.players[0].inJail, true);
  assert.equal(state.players[0].position, 10);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.phase, 'await_move');
  assert.equal(state.doubles, 0, 'licznik dubletów zeruje się po turze');

  setTurn(state, 'p1');
  state.phase = 'await_end';
  assertError(extraRoll(state), /W więzieniu/);
});

test('koniec tury bez skanowania i zarządzanie tylko na początku i końcu tury', () => {
  const state = started();
  assert.equal(canManageNow(state), true);
  assert.equal(endTurnAction(state).ok, true);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.turn, 2);

  setTurn(state, 'p1', 'await_payment');
  assert.equal(canManageNow(state), false);
  assertError(endTurnAction(state), /Najpierw rozlicz/);
  assertError(scanField(state, 1), /Teraz nie skanujesz/);
});

// ---------------------------------------------------------------------------
// Więzienie
// ---------------------------------------------------------------------------

test('więzienie: wyjście dubletem = skan pola, na którym stanął pionek', () => {
  const state = started();
  const player = state.players[0];
  player.position = 10;
  player.inJail = true;

  assertError(scanField(state, 10), /Jesteś w więzieniu/);
  assert.equal(player.inJail, true);

  const result = scanField(state, 14);
  assert.equal(result.action, 'purchase-pending');
  assert.equal(player.inJail, false);
  assert.equal(player.position, 14);
  assert.equal(state.currentPlayerId, 'p1');
  assert.equal(state.phase, 'await_purchase');
});

test('więzienie: kaucję płaci się kartą gracza, pionek stoi dalej', () => {
  const state = started();
  const player = state.players[0];
  player.position = 10;
  player.inJail = true;

  assertError(payJailBail(state, 2), /Kaucję płaci Anna/);
  assert.equal(player.inJail, true, 'błędna karta nie zmienia stanu');

  const result = payJailBail(state, 1);
  assert.equal(result.ok, true);
  assert.equal(player.balance, 1450);
  assert.equal(player.inJail, false);
  assert.equal(player.position, 10);
  assert.equal(state.phase, 'await_move');
  assert.equal(state.currentPlayerId, 'p1');

  assertError(payJailBail(state, 1), /nie jest w więzieniu/);

  const moved = scanField(state, 17);
  assert.equal(moved.action, 'card-receive');
  assert.equal(player.position, 17);
});

test('więzienie: brak środków na kaucję, zostanie kończy turę', () => {
  const state = started();
  const player = state.players[0];
  player.position = 10;
  player.inJail = true;
  player.balance = 20;

  assertError(payJailBail(state, 1), /Brakuje 30 zł/);
  assert.equal(player.inJail, true);

  assert.equal(endTurnAction(state).ok, true);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(player.inJail, true);
  assert.equal(player.position, 10);
});

// ---------------------------------------------------------------------------
// Karty, podatki, pola specjalne
// ---------------------------------------------------------------------------

test('Szansa: karta z premią, karta z opłatą, Start i więzienie', () => {
  // Premia: postój rozliczony, gracz sam wybiera koniec tury albo dublet.
  let state = started();
  state.players[0].position = 5;
  state.decks.chance = ['ch05'];
  state.deckIndexes.chance = 0;
  const premium = scanField(state, 7);
  assert.equal(premium.action, 'card-receive');
  assert.equal(state.players[0].balance, 1650);
  assert.equal(state.currentPlayerId, 'p1');
  assert.equal(state.phase, 'await_end');

  // Karta "Przejdź na Start" zabiera na pole 0 i daje 200 zł.
  state = started();
  state.players[0].position = 2;
  state.decks.chance = ['ch01'];
  state.deckIndexes.chance = 0;
  const start = scanField(state, 7);
  assert.equal(start.action, 'card-start');
  assert.equal(state.players[0].position, 0);
  assert.equal(state.players[0].balance, 1700);
  assert.equal(state.phase, 'await_end');

  // Karta z opłatą czeka na kartę gracza.
  state = started();
  state.players[0].position = 2;
  state.decks.chance = ['ch03'];
  state.deckIndexes.chance = 0;
  scanField(state, 7);
  assert.equal(state.phase, 'await_payment');
  assert.equal(state.pendingPayment.reason, 'card');
  assert.equal(state.pendingPayment.amount, 100);
  assert.equal(scanPlayerCard(state, 1).ok, true);
  assert.equal(state.players[0].balance, 1400);
  assert.equal(state.phase, 'await_end');

  // Karta "Idź do więzienia".
  state = started();
  state.players[0].position = 2;
  state.decks.chance = ['ch04'];
  state.deckIndexes.chance = 0;
  scanField(state, 7);
  assert.equal(state.players[0].inJail, true);
  assert.equal(state.players[0].position, 10);
  assert.equal(state.phase, 'await_end');
  assertError(extraRoll(state), /W więzieniu/);
});

test('Kasa Społeczna i podatek dochodowy', () => {
  const state = started();
  state.players[0].position = 14;
  state.decks.community = ['sp01'];
  state.deckIndexes.community = 0;

  const card = scanField(state, 17);
  assert.equal(card.action, 'card-receive');
  assert.equal(state.players[0].balance, 1600);
  assert.equal(state.phase, 'await_end');

  assert.equal(endTurnAction(state).ok, true);
  assert.equal(state.currentPlayerId, 'p2');
  state.players[1].position = 0;
  const tax = scanField(state, 4);
  assert.equal(tax.action, 'tax-due');
  assert.equal(state.pendingPayment.amount, 200);
  assert.equal(scanPlayerCard(state, 2).ok, true);
  assert.equal(state.players[1].balance, 1300);
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.phase, 'await_end');
});

test('pole "Idź do więzienia" i własna posesja', () => {
  let state = started();
  state.players[0].position = 27;
  const field = FIELDS[30];
  assert.equal(field.type, 'gotojail');
  assert.equal(scanField(state, 30).action, 'go-to-jail');
  assert.equal(state.players[0].inJail, true);
  assert.equal(state.players[0].position, 10);
  assert.equal(state.phase, 'await_end');
  assert.equal(endTurnAction(state).ok, true);
  assert.equal(state.currentPlayerId, 'p2');

  state = started();
  owner(state, 23, 'p1');
  state.players[0].position = 20;
  const own = scanField(state, 23);
  assert.equal(own.action, 'own-field');
  assert.equal(state.phase, 'await_end');
  assert.equal(state.players[0].balance, 1500, 'postój na własnym polu nie daje premii za Start');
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

  scanField(state, 4); // podatek 200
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
  state.players[0].balance = 10;

  const due = scanField(state, 1); // 38 -> 1, przejście przez Start
  assert.equal(due.action, 'rent-due');
  assert.equal(state.pendingPayment.amount, 250);

  const result = scanPlayerCard(state, 1);
  assert.equal(result.action, 'bankrupt');
  assert.equal(state.players[0].active, false);
  assert.equal(state.players[1].balance, 1710, 'Piotr dostaje resztę 210 zł');
  assert.equal(state.players[2].balance, 1500);
  assert.equal(state.ownership[3].ownerId, 'p2');
  assert.equal(state.ownership[1].ownerId, 'p2');
  assert.equal(state.status, 'playing');
  assert.equal(state.currentPlayerId, 'p2');
  assert.equal(state.phase, 'await_move');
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
  assertError(mortgageProperty(state, 1), /na początku tury/);
  owner(state, 5, 'p1');
  setTurn(state, 'p1', 'await_move');
  assert.equal(mortgageProperty(state, 5).ok, true, 'dworzec można zastawić bez budynków');

  setTurn(state, 'p1', 'await_end');
  assert.equal(canManageNow(state), true);
  assert.equal(unmortgageProperty(state, 5).ok, true);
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
