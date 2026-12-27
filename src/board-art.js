// Ilustracje pól planszy do druku. Wektorowe SVG w jednym stylu — ostre w druku
// i bez zdjęć. Kolory pochodzą z grupy pola (--fc, --ftint) ustawionej na komórce.

const INK = '#17352E';
const CREAM = '#FFFDF7';
const GOLD = '#E9B33C';
const CORAL = '#F0543A';
const TEAL = '#168A7A';
const BLUE = '#9FD4EC';

function wrap(field, body) {
  return `<svg class="board-art" viewBox="0 0 200 100" role="img" aria-label="Ilustracja: ${field.name}" preserveAspectRatio="xMidYMid meet">
    <rect x="1.4" y="1.4" width="197.2" height="97.2" rx="13" fill="var(--ftint)" stroke="${INK}" stroke-width="2.4"/>
    ${body}
  </svg>`;
}

function group(body) {
  return `<g fill="${CREAM}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${body}</g>`;
}

function ground(d = 'M3 82 Q60 74 120 80 T197 80 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z') {
  return `<path d="${d}" fill="var(--fc)"/>`;
}

function sun(cx = 166, cy = 26, r = 10) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${GOLD}"/>`;
}

const CITY_SCENES = {
  // Lublin — zamek i kaplica na wzgórzu
  1: () => `${sun()}
    ${ground('M3 84 Q70 72 130 82 T197 78 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <rect x="60" y="42" width="30" height="40" rx="3"/>
      <path d="M53 44 L75 20 L97 44 Z" fill="var(--fc)"/>
      <rect x="90" y="54" width="34" height="28"/>
      <path d="M90 54 L107 38 L124 54 Z" fill="var(--fc)"/>
      <rect x="100" y="26" width="14" height="30"/>
      <path d="M95 28 L107 8 L119 28 Z" fill="var(--fc)"/>
      <rect x="70" y="56" width="9" height="13" rx="4.5"/>
      <path d="M106 58 V68 H112 V58"/>
      <path d="M132 80 V60 H150 V80"/>
      <path d="M136 60 V52 H146 V60"/>
      <path d="M78 82 V68 H88 V82"/>
    `)}`,

  // Bydgoszcz — spichlerze i most nad Brdą
  3: () => `${sun(30, 26, 9)}
    ${ground('M3 76 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    <path d="M3 76 H197 V66 Q150 62 100 66 T3 66 Z" fill="${BLUE}"/>
    ${group(`
      <rect x="22" y="40" width="28" height="34"/>
      <path d="M18 42 L36 22 L54 42 Z" fill="var(--fc)"/>
      <path d="M27 48 V60 H31 V48 Z M38 48 V60 H42 V48 Z"/>
      <rect x="72" y="34" width="34" height="40"/>
      <path d="M68 36 L89 14 L110 36 Z" fill="var(--fc)"/>
      <path d="M80 44 V58 H85 V44 Z M92 44 V58 H97 V44 Z"/>
      <rect x="132" y="42" width="30" height="32"/>
      <path d="M128 44 L147 24 L166 44 Z" fill="var(--fc)"/>
      <path d="M140 50 V62 H145 V50 Z"/>
    `)}
    ${group(`
      <path d="M10 74 H190" stroke-width="3"/>
      <path d="M30 88 Q60 66 90 88 M90 88 Q120 66 150 88 M150 88 Q172 72 190 86" fill="none"/>
      <path d="M14 74 V88 M186 74 V88"/>
    `)}`,

  // Łódź — fabryki z kominami
  6: () => `${sun(170, 24, 9)}
    <path d="M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="var(--fc)"/>
    ${group(`
      <path d="M24 86 V56 H84 V86 Z"/>
      <path d="M24 56 L36 44 L48 56 L60 44 L72 56 L84 44 L84 56 Z" fill="var(--fc)"/>
      <path d="M50 46 V18 H60 V46 Z"/>
      <path d="M48 18 H62 V23 H48 Z"/>
      <path d="M92 86 V64 H150 V86 Z"/>
      <path d="M92 64 L104 52 L116 64 L128 52 L140 64 L152 52 L152 64 Z" fill="var(--fc)"/>
      <path d="M122 52 V22 H131 V52 Z"/>
      <path d="M120 22 H133 V27 H120 Z"/>
      <rect x="34" y="64" width="8" height="10" fill="${GOLD}"/>
      <rect x="54" y="64" width="8" height="10" fill="${GOLD}"/>
      <rect x="104" y="72" width="8" height="9" fill="${GOLD}"/>
      <rect x="124" y="72" width="8" height="9" fill="${GOLD}"/>
      <rect x="160" y="70" width="24" height="16"/>
      <path d="M156 70 L172 58 L188 70 Z" fill="var(--fc)"/>
    `)}
    <path d="M62 12 q8 -6 16 0 q8 -6 16 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`,

  // Szczecin — dźwigi portowe i statek
  8: () => `${sun(168, 24, 9)}
    ${ground('M3 80 Q70 74 130 80 T197 78 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    <path d="M3 80 H197 V66 Q150 60 100 66 T3 68 Z" fill="${BLUE}"/>
    ${group(`
      <path d="M34 86 V40 L58 28 M34 46 H72 M58 28 V44" fill="none"/>
      <path d="M62 30 L86 30 L86 44" fill="none"/>
      <rect x="76" y="40" width="14" height="10" fill="${GOLD}"/>
      <path d="M30 86 H48 M28 78 H44"/>
      <path d="M104 78 H164 L156 60 H112 Z" fill="var(--fc)"/>
      <rect x="124" y="48" width="20" height="12"/>
      <path d="M144 60 V46 M132 46 V38" fill="none"/>
      <path d="M112 78 Q134 90 156 78"/>
    `)}`,

  // Gdynia — statek i klif
  9: () => `${sun(160, 26, 10)}
    <path d="M3 70 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="${BLUE}"/>
    <path d="M3 72 Q60 62 120 70 T197 66 V78 Q140 80 70 76 T3 80 Z" fill="var(--fc)"/>
    ${group(`
      <path d="M52 68 H150 L138 48 H64 Z"/>
      <rect x="82" y="30" width="30" height="18"/>
      <path d="M86 34 H108 M96 30 V26 M96 26 H112" fill="none"/>
      <path d="M54 84 q12 8 24 0 t24 0 t24 0 t24 0" fill="none"/>
      <path d="M22 64 L40 34 L58 64 Z" fill="${CREAM}"/>
      <path d="M44 64 V42 H52 V64 Z"/>
    `)}
    <circle cx="170" cy="42" r="7" fill="${GOLD}" stroke="${INK}" stroke-width="2.4"/>`,

  // Częstochowa — Jasna Góra
  11: () => `${sun(30, 26, 9)}
    ${ground('M3 84 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <rect x="56" y="54" width="90" height="30"/>
      <path d="M56 54 H146 L146 48 H56 Z" fill="var(--fc)"/>
      <rect x="92" y="28" width="18" height="56"/>
      <path d="M88 30 H114 L101 8 Z" fill="var(--fc)"/>
      <path d="M101 4 V16 M96 9 H106" fill="none"/>
      <rect x="70" y="42" width="12" height="12"/>
      <path d="M66 44 L76 32 L86 44 Z" fill="var(--fc)"/>
      <rect x="122" y="44" width="14" height="10"/>
      <path d="M118 46 L129 34 L140 46 Z" fill="var(--fc)"/>
      <path d="M98 84 V66 H106 V84"/>
      <rect x="74" y="64" width="6" height="9" fill="${GOLD}"/>
      <rect x="124" y="62" width="6" height="9" fill="${GOLD}"/>
    `)}`,

  // Toruń — ratusz, Krzywa Wieża i piernik
  13: () => `${sun(168, 24, 9)}
    ${ground('M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <path d="M52 86 V54 H108 V86 Z"/>
      <path d="M48 56 H112 L80 30 Z" fill="var(--fc)"/>
      <rect x="74" y="16" width="12" height="16"/>
      <path d="M70 18 L80 2 L90 18 Z" fill="var(--fc)"/>
      <path d="M62 86 V66 H72 V86 M88 86 V66 H98 V86"/>
      <circle cx="80" cy="48" r="6" fill="${GOLD}"/>
      <path d="M128 86 L134 52 L148 54 L144 86 Z"/>
      <path d="M131 46 L141 48 L140 38 L132 36 Z" fill="var(--fc)"/>
      <rect x="160" y="64" width="24" height="22" rx="7" fill="${GOLD}"/>
      <path d="M166 70 h.01 M178 70 h.01 M166 80 h.01 M178 80 h.01 M172 75 h.01" stroke-width="3"/>
    `)}`,

  // Kielce — pałac z kolumnami
  14: () => `${sun(30, 24, 9)}
    ${ground('M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <rect x="56" y="46" width="88" height="40"/>
      <path d="M50 46 H150 L142 34 H58 Z" fill="var(--fc)"/>
      <path d="M74 34 H126 L118 22 H82 Z" fill="${CREAM}"/>
      <path d="M100 22 V12 M100 12 H112 V18 H100" fill="${CORAL}"/>
      <path d="M64 50 V82 M80 50 V82 M100 50 V82 M120 50 V82 M136 50 V82" fill="none" stroke-width="3"/>
      <path d="M56 68 H144" fill="none"/>
      <circle cx="30" cy="66" r="14" fill="var(--fc)"/>
      <path d="M30 80 V86" fill="none"/>
      <circle cx="168" cy="64" r="16" fill="var(--fc)"/>
      <path d="M168 80 V86" fill="none"/>
    `)}`,

  // Białystok — pałac Branickich z bramą
  16: () => `${sun(166, 24, 9)}
    ${ground('M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <rect x="60" y="46" width="80" height="40"/>
      <path d="M56 48 H144 L134 34 H66 Z" fill="var(--fc)"/>
      <path d="M72 34 H128 L120 20 H80 Z"/>
      <rect x="96" y="24" width="8" height="10" fill="${GOLD}"/>
      <path d="M74 50 V82 M86 50 V82 M100 50 V82 M114 50 V82 M126 50 V82" fill="none" stroke-width="2.6"/>
      <rect x="34" y="48" width="18" height="38"/>
      <path d="M30 48 L43 28 L56 48 Z" fill="var(--fc)"/>
      <rect x="148" y="48" width="18" height="38"/>
      <path d="M144 48 L157 28 L170 48 Z" fill="var(--fc)"/>
      <path d="M34 70 H52 M148 70 H166" fill="none"/>
    `)}`,

  // Katowice — szyb kopalniany i Spodek
  18: () => `${sun(30, 26, 9)}
    ${ground('M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <path d="M58 86 L70 24 H78 L90 86" fill="none" stroke-width="3"/>
      <path d="M64 56 H84 M60 70 H88" fill="none" stroke-width="3"/>
      <circle cx="74" cy="22" r="9" fill="var(--fc)"/>
      <path d="M74 22 L62 30 M74 22 L86 30" fill="none"/>
      <path d="M104 84 Q112 54 142 54 Q172 54 180 84 Z" fill="var(--fc)"/>
      <path d="M110 76 Q122 60 142 60 Q162 60 174 76" fill="none" stroke="${CREAM}"/>
      <path d="M130 54 V44 M154 54 V44" fill="none"/>
      <rect x="22" y="66" width="26" height="20"/>
      <path d="M18 66 L35 52 L52 66 Z" fill="var(--fc)"/>
    `)}`,

  // Rzeszów — zamek i pomnik
  19: () => `${sun(166, 26, 9)}
    ${ground('M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <rect x="42" y="50" width="82" height="36"/>
      <path d="M42 50 H124 L124 42 H42 Z" fill="var(--fc)"/>
      <path d="M50 42 V32 H58 V42 M66 42 V32 H74 V42 M82 42 V32 H90 V42 M98 42 V32 H106 V42 M112 42 V32 H120 V42" fill="var(--fc)"/>
      <rect x="74" y="22" width="18" height="28"/>
      <path d="M70 24 L83 6 L96 24 Z" fill="var(--fc)"/>
      <path d="M83 64 V86" fill="none" stroke-width="3"/>
      <circle cx="83" cy="58" r="7" fill="${GOLD}"/>
      <path d="M156 86 V44 H164 V86" fill="none" stroke-width="3"/>
      <path d="M160 36 L154 44 H166 Z" fill="var(--fc)"/>
      <path d="M146 86 H174"/>
    `)}`,

  // Gdańsk — żuraw portowy i kamienice
  21: () => `${sun(168, 24, 9)}
    ${ground('M3 80 Q80 74 140 80 T197 78 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    <path d="M3 84 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="${BLUE}"/>
    ${group(`
      <rect x="18" y="46" width="30" height="38"/>
      <path d="M16 46 H50 L44 32 H22 Z" fill="var(--fc)"/>
      <path d="M24 56 H42 M24 66 H42" fill="none"/>
      <rect x="54" y="38" width="32" height="46"/>
      <path d="M52 38 H88 L80 22 H60 Z" fill="var(--fc)"/>
      <path d="M62 46 H78 M62 56 H78 M62 66 H78" fill="none"/>
      <path d="M104 84 V44 M104 44 L150 44 L150 60" fill="none" stroke-width="3"/>
      <path d="M104 56 H128 M104 68 H140" fill="none"/>
      <rect x="142" y="60" width="18" height="14" fill="${GOLD}"/>
      <path d="M150 44 V30" fill="none"/>
      <path d="M122 84 H196" fill="none" stroke-width="2.4"/>
    `)}`,

  // Wrocław — ratusz i most
  23: () => `${sun(30, 26, 9)}
    ${ground('M3 82 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    <path d="M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="${BLUE}"/>
    ${group(`
      <rect x="26" y="54" width="74" height="32"/>
      <path d="M22 56 H104 L94 40 H32 Z" fill="var(--fc)"/>
      <rect x="56" y="22" width="18" height="32"/>
      <path d="M52 24 L65 6 L78 24 Z" fill="var(--fc)"/>
      <circle cx="65" cy="40" r="5" fill="${GOLD}"/>
      <path d="M32 86 V64 H42 V86 M84 86 V64 H94 V86"/>
      <path d="M112 74 H190" fill="none" stroke-width="3"/>
      <path d="M122 88 Q136 64 150 88 M150 88 Q164 64 178 88" fill="none"/>
      <path d="M112 74 V88 M190 74 V88" fill="none"/>
      <path d="M112 60 V74 M190 60 V74" fill="none"/>
    `)}`,

  // Poznań — ratusz z koziołkami
  24: () => `${sun(168, 24, 9)}
    ${ground('M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <rect x="54" y="52" width="92" height="34"/>
      <path d="M50 54 H150 L146 40 H54 Z" fill="var(--fc)"/>
      <rect x="66" y="30" width="16" height="30"/>
      <path d="M62 32 L74 14 L86 32 Z" fill="var(--fc)"/>
      <rect x="118" y="30" width="16" height="30"/>
      <path d="M114 32 L126 14 L138 32 Z" fill="var(--fc)"/>
      <rect x="88" y="38" width="24" height="22"/>
      <path d="M86 40 L100 26 L114 40 Z" fill="${GOLD}"/>
      <path d="M100 60 V86" fill="none" stroke-width="3"/>
      <path d="M64 64 V86 M80 64 V86 M120 64 V86 M136 64 V86" fill="none"/>
      <circle cx="100" cy="48" r="4" fill="${CREAM}"/>
      <path d="M92 34 q4 -8 8 0 q4 -8 8 0" fill="none" stroke-width="2.6"/>
    `)}`,

  // Olsztyn — zamek nad jeziorem i żaglówka
  26: () => `${sun(166, 24, 9)}
    <path d="M3 74 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="${BLUE}"/>
    ${ground('M3 72 Q60 64 110 70 T197 66 V76 H3 Z')}
    ${group(`
      <rect x="34" y="46" width="60" height="26"/>
      <path d="M30 46 H98 L88 34 H40 Z" fill="var(--fc)"/>
      <rect x="76" y="18" width="22" height="54" rx="3"/>
      <path d="M72 20 H102 L87 4 Z" fill="var(--fc)"/>
      <path d="M84 34 V46 M90 34 V46" fill="none"/>
      <path d="M40 72 V56 H50 V72"/>
      <path d="M128 74 H164 L156 60 H136 Z" fill="var(--fc)"/>
      <path d="M146 60 V32 L166 56 H146 Z" fill="${CREAM}"/>
      <path d="M134 84 q8 5 16 0 t16 0" fill="none"/>
    `)}`,

  // Opole — amfiteatr i wieża Piastowska
  27: () => `${sun(32, 26, 9)}
    ${ground('M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <path d="M24 84 Q24 52 68 52 Q112 52 112 84 Z"/>
      <path d="M38 84 Q38 64 68 64 Q98 64 98 84 Z" fill="var(--fc)"/>
      <path d="M52 84 Q52 74 68 74 Q84 74 84 84 Z" fill="${CREAM}"/>
      <rect x="138" y="34" width="24" height="52"/>
      <path d="M133 36 H167 L150 14 Z" fill="var(--fc)"/>
      <path d="M146 50 V62 H154 V50 Z" fill="${GOLD}"/>
      <path d="M150 86 V76" fill="none"/>
    `)}`,

  // Zielona Góra — wzgórza, winnica i ratusz
  29: () => `${sun(168, 24, 10)}
    <path d="M3 82 Q60 64 118 76 T197 70 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="var(--fc)"/>
    <path d="M3 90 Q60 78 120 86 T197 82 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="var(--fc)" stroke="${INK}" stroke-width="2.4"/>
    ${group(`
      <rect x="52" y="40" width="26" height="36"/>
      <path d="M48 42 H82 L65 22 Z" fill="var(--fc)"/>
      <rect x="62" y="14" width="6" height="12"/>
      <path d="M60 16 H70 L65 6 Z" fill="${GOLD}"/>
      <path d="M58 58 H72 M58 66 H72" fill="none"/>
      <path d="M120 66 V44 H156 V66" />
      <path d="M136 66 V56 H142 V66" fill="var(--fc)"/>
      <path d="M26 70 v-4 M32 68 v-4 M38 68 v-4" fill="none"/>
      <circle cx="26" cy="72" r="5" fill="${GOLD}"/>
      <circle cx="38" cy="72" r="5" fill="${GOLD}"/>
      <path d="M26 67 V62 M38 67 V62" fill="none"/>
    `)}`,

  // Zakopane — Tatry i drewniany dom
  31: () => `${sun(162, 24, 9)}
    ${group(`
      <path d="M8 86 L58 30 L86 62 L110 40 L160 86 Z" fill="var(--fc)"/>
      <path d="M46 45 L58 30 L70 45 L64 51 L58 44 L52 51 Z" fill="${CREAM}"/>
      <path d="M96 56 L110 40 L124 56 L118 61 L110 52 L103 61 Z" fill="${CREAM}"/>
    `)}
    <path d="M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="var(--fc)" stroke="${INK}" stroke-width="2.4"/>
    ${group(`
      <path d="M112 86 V64 H166 V86 Z"/>
      <path d="M104 66 L139 40 L174 66 Z" fill="var(--fc)"/>
      <path d="M130 86 V72 H146 V86"/>
      <path d="M120 62 L139 48 L158 62" fill="none"/>
      <path d="M158 48 V28 M158 28 L178 34 L158 42" fill="none" stroke-width="2.6"/>
      <path d="M26 86 V72 M18 80 L26 68 L34 80 M42 86 V74 M36 80 L42 70 L48 80" fill="none"/>
    `)}`,

  // Sopot — molo i żaglówka
  32: () => `${sun(162, 26, 11)}
    <path d="M3 62 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="${BLUE}"/>
    <path d="M3 86 Q50 80 100 86 T197 84 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="${GOLD}"/>
    ${group(`
      <path d="M32 74 H148" fill="none" stroke-width="3"/>
      <path d="M42 74 V86 M62 74 V86 M82 74 V86 M102 74 V86 M122 74 V86 M142 74 V86" fill="none"/>
      <path d="M86 74 V44 L106 64 H86 Z" fill="var(--fc)"/>
      <path d="M70 74 H122 L114 64 H78 Z" fill="${CREAM}"/>
      <path d="M52 92 q8 5 16 0 t16 0 t16 0 t16 0 t16 0" fill="none"/>
      <path d="M168 46 v-16 M168 30 q12 2 12 10" fill="none" stroke-width="2.6"/>
    `)}`,

  // Bielsko-Biała — zamek i fabryki
  34: () => `${sun(30, 24, 9)}
    ${ground('M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <rect x="36" y="50" width="66" height="36"/>
      <path d="M32 52 H106 L96 36 H42 Z" fill="var(--fc)"/>
      <rect x="60" y="24" width="18" height="28"/>
      <path d="M56 26 L69 8 L82 26 Z" fill="var(--fc)"/>
      <path d="M42 50 V40 H50 V50 M88 50 V40 H96 V50" fill="var(--fc)"/>
      <path d="M64 86 V68 H76 V86"/>
      <rect x="116" y="64" width="56" height="22"/>
      <path d="M116 64 L126 54 L136 64 L146 54 L156 64 L166 54 L176 64 Z" fill="var(--fc)"/>
      <path d="M134 54 V30 H142 V54 Z"/>
      <path d="M132 30 H145 V35 H132 Z"/>
      <path d="M160 54 V36 H167 V54 Z"/>
      <path d="M124 72 H132 V80 H124 Z M150 72 H158 V80 H150 Z" fill="${GOLD}"/>
    `)}`,

  // Warszawa — Pałac Kultury i panoramą
  37: () => `${sun(30, 24, 9)}
    ${ground('M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <path d="M84 86 V42 H116 V86 Z"/>
      <path d="M92 42 V26 H108 V42 Z"/>
      <path d="M97 26 V8 H103 V26 Z"/>
      <path d="M100 8 V2" fill="none"/>
      <path d="M72 86 V58 H84 V86 M116 86 V58 H128 V86"/>
      <path d="M40 86 V64 H58 V86 M26 86 V70 H40 V86"/>
      <path d="M46 64 V54 H52 V64 Z" fill="${GOLD}"/>
      <path d="M146 86 V54 H170 V86"/>
      <path d="M148 54 V44 H168 V54 Z" fill="var(--fc)"/>
      <path d="M152 64 V72 H164 V64 Z" fill="${GOLD}"/>
      <path d="M136 86 V72 H146 V86"/>
      <path d="M52 44 V28 M52 28 H64 V34 H52" fill="${CORAL}"/>
    `)}`,

  // Kraków — Wawel i kościół Mariacki
  39: () => `${sun(168, 24, 9)}
    <path d="M3 82 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="${BLUE}"/>
    ${ground('M3 82 Q70 74 140 80 T197 78 V82 H3 Z')}
    ${group(`
      <rect x="34" y="54" width="76" height="28"/>
      <path d="M34 54 H110 L110 46 H34 Z" fill="var(--fc)"/>
      <path d="M42 46 V38 H50 V46 M60 46 V38 H68 V46 M78 46 V38 H86 V46 M96 46 V38 H104 V46" fill="var(--fc)"/>
      <rect x="58" y="30" width="20" height="26"/>
      <path d="M54 32 L68 14 L82 32 Z" fill="var(--fc)"/>
      <path d="M68 44 V56" fill="none"/>
      <rect x="120" y="44" width="18" height="38"/>
      <path d="M117 46 L129 28 L141 46 Z" fill="var(--fc)"/>
      <rect x="146" y="52" width="18" height="30"/>
      <path d="M143 54 L155 30 L167 54 Z" fill="var(--fc)"/>
      <rect x="150" y="36" width="10" height="18"/>
      <path d="M148 36 L155 22 L162 36 Z" fill="${GOLD}"/>
      <path d="M124 60 V70 H134 V60 Z" fill="${GOLD}"/>
      <path d="M168 86 q8 6 16 0 q8 6 16 0" fill="none"/>
      <path d="M176 80 V66" fill="none" stroke-width="2.6"/>
      <path d="M14 86 q8 6 16 0 q8 6 16 0" fill="none"/>
    `)}`,
};

const SPECIAL_SCENES = {
  go: () => `${sun(164, 26, 11)}
    ${ground('M3 78 Q50 70 100 76 T197 74 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <path d="M36 82 V24 H46 V82 Z" fill="${GOLD}"/>
      <path d="M46 26 H94 L82 39 L94 52 H46 Z" fill="${CORAL}"/>
      <path d="M110 70 H166 M152 56 L166 70 L152 84" fill="none" stroke-width="4.5"/>
      <circle cx="122" cy="34" r="10" fill="${GOLD}"/>
      <path d="M118 34 H126 M122 30 V38" fill="none" stroke-width="3"/>
    `)}`,
  chance: () => `${sun(166, 24, 9)}
    <path d="M3 86 Q60 78 120 84 T197 82 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="${CORAL}"/>
    ${group(`
      <rect x="52" y="16" width="70" height="68" rx="9" transform="rotate(-7 87 50)" fill="var(--fc)"/>
      <rect x="78" y="14" width="70" height="68" rx="9" transform="rotate(6 113 48)"/>
      <path d="M100 32 C100 22 114 22 114 31 C114 38 105 40 105 47" fill="none" stroke-width="5"/>
      <circle cx="106" cy="58" r="3.2" fill="${INK}"/>
    `)}
    <path d="M28 30 l4 -8 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4 Z" fill="${GOLD}"/>
    <path d="M164 58 l3 -6 l3 6 l6 3 l-6 3 l-3 6 l-3 -6 l-6 -3 Z" fill="${CREAM}"/>`,
  community: () => `${sun(30, 24, 9)}
    <path d="M3 86 Q60 78 120 84 T197 82 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="${TEAL}"/>
    ${group(`
      <rect x="42" y="34" width="92" height="52" rx="8" fill="var(--fc)"/>
      <path d="M42 38 L88 64 L134 38" fill="none" stroke-width="3"/>
      <path d="M154 40 C154 24 172 24 172 40 C172 50 154 60 154 60 C154 60 136 50 136 40 C136 24 154 24 154 40 Z" fill="${CORAL}"/>
      <path d="M66 50 H78 M66 60 H78" fill="none" stroke-width="2.6"/>
    `)}`,
  tax: () => `${sun(166, 24, 9)}
    <path d="M3 86 Q60 78 120 84 T197 82 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="${CORAL}"/>
    ${group(`
      <path d="M56 14 H124 V78 L112 70 L100 78 L88 70 L76 78 L64 70 L56 78 Z" fill="var(--fc)"/>
      <path d="M68 28 H112 M68 40 H112 M68 52 H96" fill="none" stroke-width="2.6"/>
      <circle cx="142" cy="52" r="24" fill="${GOLD}"/>
      <path d="M134 42 L150 62 M136 38 h.01 M148 66 h.01" fill="none" stroke-width="5"/>
    `)}`,
  jail: () => `${sun(166, 24, 9)}
    <path d="M3 86 Q60 78 120 84 T197 82 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="var(--fc)"/>
    ${group(`
      <rect x="44" y="14" width="112" height="70" rx="12"/>
      <path d="M62 20 V78 M80 20 V78 M98 20 V78 M116 20 V78 M134 20 V78" fill="none" stroke-width="3.2"/>
      <path d="M44 42 H156" fill="none"/>
      <path d="M84 50 V70 H114 V50 Z" fill="${GOLD}"/>
      <circle cx="108" cy="60" r="3" fill="${INK}"/>
    `)}`,
  freeparking: () => `${sun(30, 26, 9)}
    <path d="M3 86 Q60 78 120 84 T197 82 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="var(--fc)"/>
    ${group(`
      <rect x="72" y="10" width="56" height="56" rx="13" fill="${GOLD}"/>
      <path d="M91 52 V24 H104 A10 10 0 0 1 104 44 H91" fill="none" stroke-width="6" stroke="${INK}"/>
      <path d="M44 86 V62 H70 V86 Z"/>
      <path d="M46 62 L52 48 H80 L88 62 Z" fill="var(--fc)"/>
      <circle cx="54" cy="84" r="7"/>
      <circle cx="80" cy="84" r="7"/>
      <path d="M132 86 V66 H158 V86 Z"/>
      <path d="M134 66 L140 54 H168 L174 66 Z" fill="var(--fc)"/>
      <circle cx="142" cy="86" r="6"/>
      <circle cx="166" cy="86" r="6"/>
    `)}`,
  gotojail: () => `${sun(166, 24, 9)}
    <path d="M3 86 Q60 78 120 84 T197 82 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="${CORAL}"/>
    ${group(`
      <rect x="104" y="16" width="66" height="66" rx="10"/>
      <path d="M118 22 V76 M132 22 V76 M146 22 V76 M160 22 V76" fill="none" stroke-width="3"/>
      <path d="M22 50 H88 M70 34 L88 50 L70 66" fill="none" stroke-width="5"/>
      <path d="M34 74 V58 H52 V74 Z"/>
      <path d="M30 58 L43 44 L56 58 Z" fill="${GOLD}"/>
    `)}`,
};

const RAIL_SCENE = (field) => `${sun(166, 24, 9)}
  <path d="M3 84 Q60 76 120 82 T197 80 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z" fill="var(--fc)"/>
  ${group(`
    <rect x="42" y="34" width="92" height="48" rx="4"/>
    <path d="M32 36 H144 L128 18 H48 Z" fill="var(--fc)"/>
    <path d="M52 42 H96 V54 H52 Z" fill="${GOLD}"/>
    <circle cx="114" cy="48" r="10" fill="${CREAM}"/>
    <path d="M114 42 V48 L118 51" fill="none" stroke-width="2.2"/>
    <path d="M110 58 V82 H116 V58 Z" fill="${INK}"/>
    <path d="M58 58 V82 H74 V58 Z" fill="${GOLD}"/>
    <path d="M28 82 H176" fill="none" stroke-width="3.2"/>
    <path d="M36 88 V84 M52 88 V84 M68 88 V84 M84 88 V84 M100 88 V84 M116 88 V84 M132 88 V84 M148 88 V84 M164 88 V84" fill="none"/>
  `)}
  <path d="M148 60 H182 L174 46 H156 Z" fill="var(--fc)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M160 46 V36 M170 46 V38" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;

const UTILITY_SCENES = {
  bolt: () => `${sun(166, 24, 9)}
    ${ground('M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <path d="M32 86 L40 44 H64 L72 86 Z"/>
      <path d="M34 44 Q40 26 48 26 Q56 26 62 44 Z" fill="var(--fc)"/>
      <path d="M88 86 L94 52 H112 L118 86 Z"/>
      <path d="M90 52 Q96 38 103 38 Q110 38 116 52 Z" fill="var(--fc)"/>
      <path d="M146 86 V38 H152 V86 Z"/>
      <path d="M132 58 L149 40 L166 58" fill="none" stroke-width="3"/>
      <path d="M149 40 L156 26" fill="none" stroke-width="3"/>
      <path d="M136 40 L124 32 M156 26 L166 22 M142 38 L146 24" fill="none" stroke-width="2.4"/>
      <path d="M156 14 L150 26 H158 L152 38" fill="${GOLD}" stroke="${INK}" stroke-width="2.2"/>
    `)}`,
  drop: () => `${sun(166, 24, 9)}
    ${ground('M3 86 H197 V94 Q197 98.6 192.6 98.6 H7.4 Q3 98.6 3 94 Z')}
    ${group(`
      <path d="M52 86 L58 42 H98 L104 86 Z"/>
      <rect x="50" y="28" width="56" height="18" rx="5"/>
      <path d="M48 28 L78 12 L108 28 Z" fill="var(--fc)"/>
      <path d="M62 48 H94 M64 58 H92 M66 68 H90" fill="none"/>
      <path d="M70 86 V78 H86 V86" fill="none"/>
      <path d="M134 36 C134 36 150 50 150 60 A16 16 0 0 1 118 60 C118 50 134 36 134 36 Z" fill="${BLUE}"/>
      <path d="M124 62 q4 6 10 6" fill="none" stroke="${CREAM}"/>
      <path d="M168 56 C168 56 176 64 176 70 A8 8 0 0 1 160 70 C160 64 168 56 168 56 Z" fill="${BLUE}"/>
    `)}`,
};

export function boardArt(field) {
  if (field.type === 'property' && CITY_SCENES[field.index]) {
    return wrap(field, CITY_SCENES[field.index]());
  }
  if (field.type === 'railroad') return wrap(field, RAIL_SCENE(field));
  if (field.type === 'utility' && UTILITY_SCENES[field.icon]) {
    return wrap(field, UTILITY_SCENES[field.icon]());
  }
  if (SPECIAL_SCENES[field.type]) return wrap(field, SPECIAL_SCENES[field.type]());
  return wrap(field, `${group('<rect x="60" y="30" width="80" height="50"/><path d="M70 46 H130 M70 58 H118"/>')}`);
}
