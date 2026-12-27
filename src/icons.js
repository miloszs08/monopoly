// Lekkie ikony SVG rysowane w jednym stylu. Bez zewnętrznej biblioteki ikon.

const ICONS = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1.1" fill="currentColor" stroke="none"/><circle cx="9" cy="15" r="1.1" fill="currentColor" stroke="none"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 9.5h19M6 15h4"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  flag: '<path d="M6 21V4"/><path d="M6 5h11l-2.2 4 2.2 4H6"/>',
  train: '<rect x="6" y="3" width="12" height="13" rx="3"/><path d="M6 10h12M9 20l2-4M15 20l-2-4M8 20h8"/><circle cx="9" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="13" r="1" fill="currentColor" stroke="none"/>',
  bolt: '<path d="M13 2L5 13h6l-1 9 9-12h-6z"/>',
  drop: '<path d="M12 3s6 6.2 6 11a6 6 0 01-12 0c0-4.8 6-11 6-11z"/>',
  chance: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.7 2.7 0 115 1.4c-.8.8-2.3 1.3-2.3 2.8"/><circle cx="12.2" cy="17" r="1" fill="currentColor" stroke="none"/>',
  community: '<path d="M12 20s-7.2-4.4-7.2-10.2A4 4 0 0112 7.2a4 4 0 017.2 2.6C19.2 15.6 12 20 12 20z"/>',
  tax: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  jail: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 8v9M12 8v9M16 8v9M4 8h16"/>',
  parking: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M9.5 17V7.5h3.4a2.9 2.9 0 010 5.8H9.5"/>',
  gotojail: '<path d="M13 4h5a2 2 0 012 2v12a2 2 0 01-2 2h-5"/><path d="M4 12h11M11 8l4 4-4 4"/>',
  start: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5z" fill="currentColor" stroke="none"/>',
  printer: '<path d="M7 8V3h10v5M7 17H4a2 2 0 01-2-2v-4a2 2 0 012-2h16a2 2 0 012 2v4a2 2 0 01-2 2h-3"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0112 0"/><path d="M16 5.2a3.2 3.2 0 010 5.6M17.5 14.4A5.4 5.4 0 0121 19.5"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/><path d="M6 6V5a2 2 0 012-2h8"/>',
  history: '<path d="M3 12a9 9 0 103-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  camera: '<path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V8a1 1 0 011-1z"/><circle cx="12" cy="13" r="3.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9" r="1.5"/><path d="M4 17l5-5 4 4 2.5-2.5L20 18"/>',
  alert: '<path d="M12 3l9.5 17h-19z"/><path d="M12 9v5"/><circle cx="12" cy="17" r="1" fill="currentColor" stroke="none"/>',
  spark: '<path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 018 0v3"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5.5 9.5V21h13V9.5M10 21v-6h4v6"/>',
  chevronRight: '<path d="M9 5l7 7-7 7"/>',
  bank: '<path d="M3 9l9-6 9 6M4 10h16M6 10v8M10 10v8M14 10v8M18 10v8M3 21h18"/>',
  transfer: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
  building: '<path d="M4 21V9l8-5 8 5v12M9 21v-5h6v5M8 11h.01M12 11h.01M16 11h.01"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H4v2a3 3 0 003 3M16 6h4v2a3 3 0 01-3 3M12 13v4M8 21h8M9 17h6"/>',
  download: '<path d="M12 3v12M7 11l5 5 5-5M4 20h16"/>',
};

export function icon(name, className = '', size = 20) {
  const body = ICONS[name] ?? ICONS.spark;
  return `<svg class="icon${className ? ` ${className}` : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

export function fieldIcon(field) {
  switch (field.type) {
    case 'go':
      return icon('start');
    case 'jail':
      return icon('jail');
    case 'freeparking':
      return icon('parking');
    case 'gotojail':
      return icon('gotojail');
    case 'chance':
      return icon('chance');
    case 'community':
      return icon('community');
    case 'tax':
      return icon('tax');
    case 'railroad':
      return icon('train');
    case 'utility':
      return field.icon === 'drop' ? icon('drop') : icon('bolt');
    default:
      return icon('building');
  }
}
