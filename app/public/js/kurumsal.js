// Kurumsal görünüm: Atar Bilişim renkleri (antrasit + logo turuncusu), düz yüzeyler ve emojiler yerine tek renkli çizgi ikonlar.
// Ekrandaki emojiler (düğme, menü, başlık, bildirim) çizilirken yerine SVG ikon konur; yazdırılan belgeler (.belge) dokunulmaz.
const P = {
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3',
  camera: 'M5 7h2l2-3h6l2 3h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  printer: 'M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 9V3h10v6M7 13h10v8H7z',
  receipt: 'M5 21V3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 7h6M9 11h6M9 15h4',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  file: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .3-1.5-1.5L17 5l-3-1-1 2h-2l-1-2-3 1 .5 2.3L6 8.8 4 8.5 3 11l2 1v1l-2 1 1 3 2-.3 1.5 1.5L7 21l3 1 1-2h2l1 2 3-1-.5-2.3 1.5-1.5 2 .3 1-3-2-1z',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  box: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
  cash: 'M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 10v.01M18 14v.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21a7 7 0 0 1 14 0',
  monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  mobile: 'M8 3h8v18H8zM11 18h2',
  note: 'M5 3h10l4 4v14H5zM9 9h6M9 13h6M9 17h3',
  exchange: 'M4 8h13l-3-3M20 16H7l3 3',
  warn: 'M12 4l9 16H3zM12 10v4M12 17v.01',
  upload: 'M4 15v5h16v-5M12 4v11M8 8l4-4 4 4',
  download: 'M4 15v5h16v-5M12 4v11M8 11l4 4 4-4',
  down: 'M12 4v14M6 12l6 6 6-6', up: 'M12 20V6M6 12l6-6 6 6',
  hand: 'M8 13V6a1.5 1.5 0 0 1 3 0v5M11 10V4.5a1.5 1.5 0 0 1 3 0V10M14 10V5.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-12.4 4.4L3.2 16a1.5 1.5 0 0 1 2.3-1.9L8 16',
  tool: 'M15 4a5 5 0 0 0-4.8 6.4L4 16.6V20h3.4l6.2-6.2A5 5 0 0 0 20 9l-3 3-3-1-1-3z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
  contacts: 'M5 4h14v16H5zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8.5 16a3.5 3.5 0 0 1 7 0',
  eyeOff: 'M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.4 5.2A9.8 9.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.1 6.1A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.9-2',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.8-4.8',
  message: 'M4 5h16v11H9l-5 4z',
  cart: 'M3 4h2l2.5 11h11L21 7H6.2M9 20h.01M17 20h.01',
  bank: 'M3 10h18L12 4zM5 10v8M9 10v8M15 10v8M19 10v8M3 21h18',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  key: 'M15.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM13 10l-9 9v2h3v-2h2v-2h2l2.5-2.5',
  refresh: 'M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4',
  tag: 'M3 12V3h9l9 9-9 9zM7.5 7.5h.01',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
  van: 'M3 6h12v10H3zM15 9h4l2 3v4h-6M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01',
  palette: 'M12 21a9 9 0 1 1 9-9c0 2-2 3-4 3h-2a2 2 0 0 0-1 3.7A1.5 1.5 0 0 1 12 21zM7.5 11h.01M10.5 7.5h.01M15 8.5h.01',
  moon: 'M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10',
  window: 'M3 5h18v14H3zM3 9h18',
  sign: 'M3 21h18M5 17l10-10 3 3-10 10H5z',
  thumb: 'M7 11v9H4v-9zM7 11l4-7a2 2 0 0 1 3 2l-1 4h6a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7',
  power: 'M12 3v8M6.3 6.3a8 8 0 1 0 11.4 0',
};
const EMOJI = {
  '🗑': 'trash', '📷': 'camera', '🖨': 'printer', '🧾': 'receipt', '📍': 'pin', '📅': 'calendar', '🗓': 'calendar', '📄': 'file', '✎': 'edit',
  '⚙': 'settings', '🔒': 'lock', '📦': 'box', '💰': 'cash', '👤': 'user', '🖥': 'monitor', '🔔': 'bell', '📱': 'mobile', '📝': 'note',
  '💱': 'exchange', '⚠': 'warn', '📤': 'upload', '📥': 'download', '⬇': 'down', '⬆': 'up', '🙋': 'hand', '🔧': 'tool', '🛠': 'tool',
  '📞': 'phone', '📇': 'contacts', '🙈': 'eyeOff', '👁': 'eye', '🕒': 'clock', '🕘': 'clock', '🕗': 'clock', '🔎': 'search', '🔍': 'search',
  '💬': 'message', '🛒': 'cart', '🏦': 'bank', '🔗': 'link', '🔑': 'key', '🔄': 'refresh', '🏷': 'tag', '🗺': 'map', '🧭': 'compass',
  '🚐': 'van', '🎨': 'palette', '🌙': 'moon', '🗔': 'window', '✍': 'sign', '👍': 'thumb', '⏻': 'power',
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RE = new RegExp(`(${Object.keys(EMOJI).map(esc).join('|')})️?\\s?`, 'u');
const ATLA = 'input, textarea, select, option, script, style, svg, .ki, [contenteditable], .belge, .dekstre, .yazdir-alan, title';
const svg = (ad) => `<svg class="ki" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[ad]}"/></svg>`;

function metinDugumu(t) {
  const ust = t.parentElement;
  if (!ust || ust.closest(ATLA)) return;
  let m;
  while (t && (m = RE.exec(t.nodeValue))) {
    const once = t.nodeValue.slice(0, m.index); const sonra = t.nodeValue.slice(m.index + m[0].length);
    const sablon = document.createElement('template'); sablon.innerHTML = svg(EMOJI[m[1]]);
    const ikon = sablon.content.firstChild;
    t.nodeValue = once;
    t.after(ikon);
    const kalan = document.createTextNode((m[0].endsWith(' ') && sonra ? ' ' : '') + sonra);
    ikon.after(kalan);
    if (!once) t.remove();
    t = kalan;
  }
}
function tara(kok) {
  if (!kok) return;
  if (kok.nodeType === 3) return metinDugumu(kok);
  if (kok.nodeType !== 1 || kok.closest?.(ATLA)) return;
  const w = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (RE.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
  const l = []; while (w.nextNode()) l.push(w.currentNode);
  l.forEach(metinDugumu);
}

export function kurumsalBaslat() {
  document.documentElement.classList.add('kurumsal');
  document.body.classList.add('kurumsal');
  tara(document.body);
  new MutationObserver((ml) => {
    for (const m of ml) {
      if (m.type === 'characterData') tara(m.target);
      else for (const n of m.addedNodes) tara(n);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
