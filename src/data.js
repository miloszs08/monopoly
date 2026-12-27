// Dane gry: plansza, grupy kolorów, karty i talie.
// Wszystkie kwoty są w złotych. Układ pól jest zgodny z klasyczną planszą 11 × 11.

export const APP_NAME = 'MONO HYBRYDA';
export const QR_PREFIX = 'MH1';
export const STORAGE_KEY = 'mono-hybryda:v1';
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const START_BALANCE = 1500;
export const START_SALARY = 200;
export const JAIL_FINE = 50;
export const JAIL_POSITION = 10;

export const COLORS = {
  ink: '#17352E',
  paper: '#F4EEDF',
  coral: '#F0543A',
};

export const GROUPS = {
  brown: { name: 'Brązowe', color: '#7A4B32', tint: '#E9D9CE', text: '#FFFFFF' },
  lightblue: { name: 'Błękitne', color: '#7CC4E4', tint: '#DDEEF5', text: '#17352E' },
  pink: { name: 'Różowe', color: '#D95790', tint: '#F4DDE8', text: '#FFFFFF' },
  orange: { name: 'Pomarańczowe', color: '#ED8A31', tint: '#F8E4CF', text: '#17352E' },
  red: { name: 'Czerwone', color: '#D9473A', tint: '#F4D9D5', text: '#FFFFFF' },
  yellow: { name: 'Żółte', color: '#F0C33C', tint: '#F8EDC9', text: '#17352E' },
  green: { name: 'Zielone', color: '#2E8F5B', tint: '#D8EBDD', text: '#FFFFFF' },
  darkblue: { name: 'Granatowe', color: '#244C8C', tint: '#D7E0EF', text: '#FFFFFF' },
  rail: { name: 'Dworce', color: '#354956', tint: '#DCE3E5', text: '#FFFFFF' },
  utility: { name: 'Media', color: '#6D8C86', tint: '#DFE8E5', text: '#FFFFFF' },
  special: { name: 'Pole specjalne', color: '#17352E', tint: '#DFE8E2', text: '#FFFFFF' },
};

export const PLAYER_COLORS = [
  { id: 'p1', name: 'Koral', color: '#F0543A', dark: '#9E2F1F', text: '#FFFFFF' },
  { id: 'p2', name: 'Morski', color: '#168A7A', dark: '#0D584E', text: '#FFFFFF' },
  { id: 'p3', name: 'Miód', color: '#E3A72B', dark: '#8A6110', text: '#17352E' },
  { id: 'p4', name: 'Błękit', color: '#3F6FD8', dark: '#244694', text: '#FFFFFF' },
  { id: 'p5', name: 'Fiolet', color: '#8357D6', dark: '#4F318F', text: '#FFFFFF' },
  { id: 'p6', name: 'Róż', color: '#D44A8C', dark: '#8A2858', text: '#FFFFFF' },
];

export const RAILROAD_RENTS = [25, 50, 100, 200];

const fields = [
  {
    index: 0,
    type: 'go',
    name: 'Start',
    mini: 'Start',
    icon: 'start',
    desc: 'Odbierz 200 zł za każde przejście przez Start.',
  },
  {
    index: 1,
    type: 'property',
    name: 'Lublin',
    mini: 'Lublin',
    group: 'brown',
    price: 60,
    rents: [2, 10, 30, 90, 160, 250],
    houseCost: 50,
    mortgage: 30,
  },
  { index: 2, type: 'chance', name: 'Szansa', mini: 'Szansa', icon: 'chance', desc: 'Zeskanuj i wylosuj kartę szansy.' },
  {
    index: 3,
    type: 'property',
    name: 'Bydgoszcz',
    mini: 'Bydg.',
    group: 'brown',
    price: 60,
    rents: [4, 20, 60, 180, 320, 450],
    houseCost: 50,
    mortgage: 30,
  },
  {
    index: 4,
    type: 'tax',
    name: 'Podatek dochodowy',
    mini: 'Podatek',
    icon: 'tax',
    amount: 200,
    desc: 'Zapłać 200 zł do banku.',
  },
  {
    index: 5,
    type: 'railroad',
    name: 'Dworzec Północ',
    mini: 'Dworzec Płn.',
    icon: 'train',
    group: 'rail',
    price: 200,
    mortgage: 100,
  },
  {
    index: 6,
    type: 'property',
    name: 'Łódź',
    mini: 'Łódź',
    group: 'lightblue',
    price: 100,
    rents: [6, 30, 90, 270, 400, 550],
    houseCost: 50,
    mortgage: 50,
  },
  { index: 7, type: 'chance', name: 'Szansa', mini: 'Szansa', icon: 'chance', desc: 'Zeskanuj i wylosuj kartę szansy.' },
  {
    index: 8,
    type: 'property',
    name: 'Szczecin',
    mini: 'Szczecin',
    group: 'lightblue',
    price: 100,
    rents: [6, 30, 90, 270, 400, 550],
    houseCost: 50,
    mortgage: 50,
  },
  {
    index: 9,
    type: 'property',
    name: 'Gdynia',
    mini: 'Gdynia',
    group: 'lightblue',
    price: 120,
    rents: [8, 40, 100, 300, 450, 600],
    houseCost: 50,
    mortgage: 60,
  },
  {
    index: 10,
    type: 'jail',
    name: 'Więzienie',
    mini: 'Więzienie',
    icon: 'jail',
    desc: 'Tylko odwiedziny. Kaucja za wyjście: 50 zł.',
  },
  {
    index: 11,
    type: 'property',
    name: 'Częstochowa',
    mini: 'Częstoch.',
    group: 'pink',
    price: 140,
    rents: [10, 50, 150, 450, 625, 750],
    houseCost: 100,
    mortgage: 70,
  },
  {
    index: 12,
    type: 'utility',
    name: 'Elektrownia',
    mini: 'Prąd',
    icon: 'bolt',
    group: 'utility',
    price: 150,
    mortgage: 75,
  },
  {
    index: 13,
    type: 'property',
    name: 'Toruń',
    mini: 'Toruń',
    group: 'pink',
    price: 140,
    rents: [10, 50, 150, 450, 625, 750],
    houseCost: 100,
    mortgage: 70,
  },
  {
    index: 14,
    type: 'property',
    name: 'Kielce',
    mini: 'Kielce',
    group: 'pink',
    price: 160,
    rents: [12, 60, 180, 500, 700, 900],
    houseCost: 100,
    mortgage: 80,
  },
  {
    index: 15,
    type: 'railroad',
    name: 'Dworzec Południe',
    mini: 'Dworzec Płd.',
    icon: 'train',
    group: 'rail',
    price: 200,
    mortgage: 100,
  },
  {
    index: 16,
    type: 'property',
    name: 'Białystok',
    mini: 'Białyst.',
    group: 'orange',
    price: 180,
    rents: [14, 70, 200, 550, 750, 950],
    houseCost: 100,
    mortgage: 90,
  },
  {
    index: 17,
    type: 'community',
    name: 'Kasa Społeczna',
    mini: 'Kasa',
    icon: 'community',
    desc: 'Zeskanuj i wylosuj kartę kasy społecznej.',
  },
  {
    index: 18,
    type: 'property',
    name: 'Katowice',
    mini: 'Katow.',
    group: 'orange',
    price: 180,
    rents: [14, 70, 200, 550, 750, 950],
    houseCost: 100,
    mortgage: 90,
  },
  {
    index: 19,
    type: 'property',
    name: 'Rzeszów',
    mini: 'Rzeszów',
    group: 'orange',
    price: 200,
    rents: [16, 80, 220, 600, 800, 1000],
    houseCost: 100,
    mortgage: 100,
  },
  {
    index: 20,
    type: 'freeparking',
    name: 'Parking',
    mini: 'Parking',
    icon: 'parking',
    desc: 'Bezpłatny postój. Nic nie płacisz.',
  },
  {
    index: 21,
    type: 'property',
    name: 'Gdańsk',
    mini: 'Gdańsk',
    group: 'red',
    price: 220,
    rents: [18, 90, 250, 700, 875, 1050],
    houseCost: 150,
    mortgage: 110,
  },
  { index: 22, type: 'chance', name: 'Szansa', mini: 'Szansa', icon: 'chance', desc: 'Zeskanuj i wylosuj kartę szansy.' },
  {
    index: 23,
    type: 'property',
    name: 'Wrocław',
    mini: 'Wrocław',
    group: 'red',
    price: 220,
    rents: [18, 90, 250, 700, 875, 1050],
    houseCost: 150,
    mortgage: 110,
  },
  {
    index: 24,
    type: 'property',
    name: 'Poznań',
    mini: 'Poznań',
    group: 'red',
    price: 240,
    rents: [20, 100, 300, 750, 925, 1100],
    houseCost: 150,
    mortgage: 120,
  },
  {
    index: 25,
    type: 'railroad',
    name: 'Dworzec Wschód',
    mini: 'Dworzec Wsch.',
    icon: 'train',
    group: 'rail',
    price: 200,
    mortgage: 100,
  },
  {
    index: 26,
    type: 'property',
    name: 'Olsztyn',
    mini: 'Olsztyn',
    group: 'yellow',
    price: 260,
    rents: [22, 110, 330, 800, 975, 1150],
    houseCost: 150,
    mortgage: 130,
  },
  {
    index: 27,
    type: 'property',
    name: 'Opole',
    mini: 'Opole',
    group: 'yellow',
    price: 260,
    rents: [22, 110, 330, 800, 975, 1150],
    houseCost: 150,
    mortgage: 130,
  },
  {
    index: 28,
    type: 'utility',
    name: 'Wodociągi',
    mini: 'Woda',
    icon: 'drop',
    group: 'utility',
    price: 150,
    mortgage: 75,
  },
  {
    index: 29,
    type: 'property',
    name: 'Zielona Góra',
    mini: 'Ziel. Góra',
    group: 'yellow',
    price: 280,
    rents: [24, 120, 360, 850, 1025, 1200],
    houseCost: 150,
    mortgage: 140,
  },
  {
    index: 30,
    type: 'gotojail',
    name: 'Idź do więzienia',
    mini: 'Do więz.',
    icon: 'gotojail',
    desc: 'Nie przechodzisz przez Start. Kaucja: 50 zł.',
  },
  {
    index: 31,
    type: 'property',
    name: 'Zakopane',
    mini: 'Zakop.',
    group: 'green',
    price: 300,
    rents: [26, 130, 390, 900, 1100, 1275],
    houseCost: 200,
    mortgage: 150,
  },
  {
    index: 32,
    type: 'property',
    name: 'Sopot',
    mini: 'Sopot',
    group: 'green',
    price: 300,
    rents: [26, 130, 390, 900, 1100, 1275],
    houseCost: 200,
    mortgage: 150,
  },
  {
    index: 33,
    type: 'community',
    name: 'Kasa Społeczna',
    mini: 'Kasa',
    icon: 'community',
    desc: 'Zeskanuj i wylosuj kartę kasy społecznej.',
  },
  {
    index: 34,
    type: 'property',
    name: 'Bielsko-Biała',
    mini: 'Bielsko-B.',
    group: 'green',
    price: 320,
    rents: [28, 150, 450, 1000, 1200, 1400],
    houseCost: 200,
    mortgage: 160,
  },
  {
    index: 35,
    type: 'railroad',
    name: 'Dworzec Zachód',
    mini: 'Dworzec Zach.',
    icon: 'train',
    group: 'rail',
    price: 200,
    mortgage: 100,
  },
  { index: 36, type: 'chance', name: 'Szansa', mini: 'Szansa', icon: 'chance', desc: 'Zeskanuj i wylosuj kartę szansy.' },
  {
    index: 37,
    type: 'property',
    name: 'Warszawa',
    mini: 'Warsz.',
    group: 'darkblue',
    price: 350,
    rents: [35, 175, 500, 1100, 1300, 1500],
    houseCost: 200,
    mortgage: 175,
  },
  {
    index: 38,
    type: 'tax',
    name: 'Podatek od luksusu',
    mini: 'Luksus',
    icon: 'tax',
    amount: 100,
    desc: 'Zapłać 100 zł do banku.',
  },
  {
    index: 39,
    type: 'property',
    name: 'Kraków',
    mini: 'Kraków',
    group: 'darkblue',
    price: 400,
    rents: [50, 200, 600, 1400, 1700, 2000],
    houseCost: 200,
    mortgage: 200,
  },
];

export const FIELDS = fields.map((field) => {
  const group = field.group ? GROUPS[field.group] : GROUPS.special;
  const code = String(field.index).padStart(2, '0');
  return {
    ...field,
    cardCode: `F${code}`,
    qr: `${QR_PREFIX}-F${code}`,
    color: group.color,
    tint: group.tint,
    groupName: group.name,
    groupText: group.text,
    buyable: field.type === 'property' || field.type === 'railroad' || field.type === 'utility',
  };
});

export const PLAYER_CARDS = PLAYER_COLORS.map((player, index) => ({
  ...player,
  number: index + 1,
  cardCode: `P${index + 1}`,
  qr: `${QR_PREFIX}-P${index + 1}`,
}));

export const CHANCE_CARDS = [
  { id: 'ch01', text: 'Przechodzisz na Start. Odbierz 200 zł.', effect: { type: 'start' } },
  { id: 'ch02', text: 'Bank wypłaca dywidendę. Odbierz 50 zł.', effect: { type: 'receive', amount: 50 } },
  { id: 'ch03', text: 'Remontujesz mieszkanie. Zapłać 100 zł.', effect: { type: 'pay', amount: 100 } },
  { id: 'ch04', text: 'Idziesz do więzienia. Nie przechodzisz przez Start.', effect: { type: 'jail' } },
  { id: 'ch05', text: 'Pomyłka banku na twoją korzyść. Odbierz 150 zł.', effect: { type: 'receive', amount: 150 } },
  { id: 'ch06', text: 'Twój wynalazek zostaje opatentowany. Odbierz 100 zł.', effect: { type: 'receive', amount: 100 } },
  { id: 'ch07', text: 'Masz mandat za przekroczenie prędkości. Zapłać 50 zł.', effect: { type: 'pay', amount: 50 } },
  { id: 'ch08', text: 'Wygrywasz konkurs fotograficzny. Odbierz 75 zł.', effect: { type: 'receive', amount: 75 } },
  { id: 'ch09', text: 'Twój hotel odnosi sukces. Odbierz 200 zł.', effect: { type: 'receive', amount: 200 } },
  { id: 'ch10', text: 'Naprawiasz samochód. Zapłać 75 zł.', effect: { type: 'pay', amount: 75 } },
  { id: 'ch11', text: 'Wracasz na Start. Odbierz 200 zł.', effect: { type: 'start' } },
  { id: 'ch12', text: 'Zapominasz o opłacie za parking. Zapłać 150 zł.', effect: { type: 'pay', amount: 150 } },
];

export const COMMUNITY_CARDS = [
  { id: 'sp01', text: 'Wypłata z funduszu. Odbierz 100 zł.', effect: { type: 'receive', amount: 100 } },
  { id: 'sp02', text: 'Składka na fundusz. Zapłać 50 zł.', effect: { type: 'pay', amount: 50 } },
  { id: 'sp03', text: 'Prognoza pogody sprzyja sprzedaży. Odbierz 25 zł.', effect: { type: 'receive', amount: 25 } },
  { id: 'sp04', text: 'Idziesz do więzienia. Nie przechodzisz przez Start.', effect: { type: 'jail' } },
  { id: 'sp05', text: 'Otrzymujesz spadek. Odbierz 200 zł.', effect: { type: 'receive', amount: 200 } },
  { id: 'sp06', text: 'Ubezpieczenie zwraca koszty leczenia. Odbierz 100 zł.', effect: { type: 'receive', amount: 100 } },
  { id: 'sp07', text: 'Kupujesz lekarstwa. Zapłać 50 zł.', effect: { type: 'pay', amount: 50 } },
  { id: 'sp08', text: 'Bank zwraca nadpłatę. Odbierz 50 zł.', effect: { type: 'receive', amount: 50 } },
  { id: 'sp09', text: 'Członkostwo w klubie kosztuje. Zapłać 100 zł.', effect: { type: 'pay', amount: 100 } },
  { id: 'sp10', text: 'Odbierasz prezent urodzinowy od banku. Odbierz 30 zł.', effect: { type: 'receive', amount: 30 } },
  { id: 'sp11', text: 'Naprawa dachu. Zapłać 75 zł.', effect: { type: 'pay', amount: 75 } },
  { id: 'sp12', text: 'Przechodzisz na Start. Odbierz 200 zł.', effect: { type: 'start' } },
];

export const DECK_DEFINITIONS = {
  chance: { name: 'Szansa', cards: CHANCE_CARDS },
  community: { name: 'Kasa Społeczna', cards: COMMUNITY_CARDS },
};

export const FIELD_BY_INDEX = new Map(FIELDS.map((field) => [field.index, field]));

export function formatMoney(amount) {
  const value = Math.round(Number(amount) || 0);
  const sign = value < 0 ? '−' : '';
  const digits = String(Math.abs(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  return `${sign}${digits} zł`;
}

export function formatSignedMoney(amount) {
  const value = Math.round(Number(amount) || 0);
  if (value > 0) return `+${formatMoney(value)}`;
  if (value < 0) return `−${formatMoney(Math.abs(value))}`;
  return formatMoney(0);
}

export function fieldCodeLabel(field) {
  return field.cardCode;
}

export function diceSumLabel(dice) {
  if (!dice) return '';
  return `${dice.d1} + ${dice.d2} = ${dice.sum}`;
}

export const BOARD_LAYOUT = FIELDS.map((field) => {
  const i = field.index;
  let row;
  let col;
  let side = 'bottom';
  if (i === 0) [row, col] = [11, 11];
  else if (i < 10) [row, col] = [11, 11 - i];
  else if (i === 10) [row, col] = [11, 1];
  else if (i < 20) [row, col] = [21 - i, 1];
  else if (i === 20) [row, col] = [1, 1];
  else if (i < 30) [row, col] = [1, i - 19];
  else if (i === 30) [row, col] = [1, 11];
  else [row, col] = [i - 29, 11];

  if (i >= 11 && i <= 19) side = 'left';
  else if (i >= 21 && i <= 29) side = 'top';
  else if (i >= 31 && i <= 39) side = 'right';
  else if (i === 20 || i === 30) side = 'top';
  else side = 'bottom';

  return { index: i, row, col, side };
});

export const LAYOUT_BY_INDEX = new Map(BOARD_LAYOUT.map((item) => [item.index, item]));
