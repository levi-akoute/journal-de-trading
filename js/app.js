'use strict';
/* ==========================================================================
   APPLICATION — affichage et interactions
   --------------------------------------------------------------------------
   Les données vivent en mémoire dans `state`. Toute modification passe par
   la section « DONNÉES », qui enregistre via Stockage (sauf dans l'exemple).
   ========================================================================== */

// ================================================================ ÉTAT
const state = {
  mode: 'own',              // 'own' = ton journal ; 'demo' = exemple (rien n'est enregistré)
  hasOwn: false,            // un journal existe déjà sur cet appareil
  settings: null,           // { capital, currency, strategies, onboarded, lastBackup }
  trades: [], moves: [],
  view: 'dashboard',
  period: 'all', market: 'all', calMonth: null,
  tq: '', tStrategy: 'all', tResult: 'all', tTodo: false,
  editingId: null,
  importDraft: null, csvDraft: null,
};
const RESET_FILTERS = { period: 'all', market: 'all', calMonth: null, tq: '', tStrategy: 'all', tResult: 'all', tTodo: false };
let storageOk = true;
const capital = () => (state.settings ? state.settings.capital : 0);
const byDate = (a, b) => a.date - b.date;

// ================================================================ OUTILS DOM
const $ = (sel, root = document) => root.querySelector(sel);
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat(3)) { if (c == null || c === false) continue; e.append(c instanceof Node ? c : String(c)); }
  return e;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function s(tag, attrs, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, String(v));
  for (const c of kids.flat(3)) { if (c == null || c === false) continue; e.append(c instanceof Node ? c : String(c)); }
  return e;
}
const ICONS = {
  dashboard: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  list: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  chart: 'M3 3v18h18M7 14l4-4 3 3 6-6',
  upload: 'M12 15V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  download: 'M12 3v12M7 10l5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  check: 'M20 6 9 17l-5-5',
  info: 'M12 16v-4M12 8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  bulb: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  chevL: 'M15 18l-6-6 6-6',
  chevR: 'M9 18l6-6-6-6',
  close: 'M18 6 6 18M6 6l12 12',
  up: 'M7 17 17 7M8 7h9v9',
  down: 'M7 7l10 10M17 8v9H8',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  image: 'M21 15l-5-5L5 21M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  candles: 'M7 4v3M7 15v5M5 7h4v8H5zM17 4v5M17 17v3M15 9h4v8h-4z',
  wallet: 'M19 7V4H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2M3 6v12a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-3',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6',
  arrowR: 'M5 12h14M13 6l6 6-6 6',
};
function icon(name) {
  return s('svg', { class: 'ic', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' }, s('path', { d: ICONS[name] }));
}

// ================================================================ FORMATS (français)
const MINUS = '−', NBSP = ' ', NNBSP = ' ';
const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nfLots = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
const nfSig = new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 2 });
const fDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const fDayShort = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const fDayLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const fDayYear = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const fTime = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const fMonth = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const fMonthShort = new Intl.DateTimeFormat('fr-FR', { month: 'short' });
const cap = str => str.charAt(0).toUpperCase() + str.slice(1);
const smallAccount = () => capital() > 0 && capital() < 1000;
function money(v, o = {}) {
  if (!finite(v)) return '—';
  const dec = o.dec ?? (smallAccount() ? 2 : 0), a = Math.abs(v), r = dec ? roundTo(a, dec) : Math.round(a);
  const str = (dec ? nf2 : nf0).format(r) + NBSP + '$';
  if (r === 0) return str;
  return (v < 0 ? MINUS : (o.sign ? '+' : '')) + str;
}
const pct = (v, d = 1) => (finite(v) ? (d ? nf1 : nf0).format(v * 100) + NNBSP + '%' : '—');
const pctSigned = v => { if (!finite(v)) return '—'; const r = roundTo(Math.abs(v * 100), 1); return r === 0 ? '0' + NNBSP + '%' : (v < 0 ? MINUS : '+') + nf1.format(r) + NNBSP + '%'; };
const rfmt = v => { if (!finite(v)) return '—'; const r = roundTo(Math.abs(v), 2); return (r === 0 ? '' : (v < 0 ? MINUS : '+')) + nf2.format(r) + NNBSP + 'R'; };
const rfmt1 = v => (Math.abs(v) < 1e-9 ? '0' : (v < 0 ? MINUS : '+') + nf1.format(Math.abs(v))) + NNBSP + 'R';
const shortMoney = v => {
  const a = Math.abs(v), sm = smallAccount();
  if (a < (sm ? 0.005 : 0.5)) return '0';
  const str = a >= 1000 ? nf1.format(a / 1000) + 'k' : (!sm || a >= 100) ? nf0.format(Math.round(a)) : a >= 10 ? nf1.format(a) : nf2.format(a);
  return (v < 0 ? MINUS : '+') + str;
};
const priceFmt = (v, d) => (finite(v) ? v.toFixed(d ?? 2) : '—');
const emoLabel = e => (e ? (EMO_ICONS[e] ? EMO_ICONS[e] + ' ' : '') + e : '—');
const pnlCls = v => (v >= 0 ? 'pos' : 'neg');
const fmtDuration = m => (m == null ? '—' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`);
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const joinFr = list => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' et ' + list[list.length - 1]);
const parseAmount = str => parseNumber(String(str).replace(/\$/g, ''), /,\d{1,2}$/.test(String(str).trim()));
const pad2 = n => String(n).padStart(2, '0');
const toInputDateTime = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const toInputDate = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const sourceLabel = s => ({ manuel: 'Saisie à la main', mt5: 'Import MT5', csv: 'Import CSV', exemple: 'Exemple' }[s] || '—');
const newId = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

// ================================================================ DONNÉES
const sumMoves = type => sum(state.moves.filter(m => m.type === type).map(m => m.amount));
const tradingResult = () => sum(state.trades.map(t => t.pnl));
const investedTotal = () => capital() + sumMoves('depot');
const currentBalance = () => investedTotal() - sumMoves('retrait') + tradingResult();
const monthsList = () => [...new Set(state.trades.map(t => mkey(t.date)))].sort();
const monthDate = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1); };
const filtered = () => state.trades.filter(t => (state.period === 'all' || mkey(t.date) === state.period) && (state.market === 'all' || t.market === state.market));
const incompleteTrades = () => state.trades.filter(isIncomplete);
const strategiesFor = current => { const list = [...((state.settings && state.settings.strategies) || DEFAULT_STRATEGIES)]; if (current && !list.includes(current)) list.push(current); return list; };
function scopeText(list) {
  if (!list.length) return 'Aucun trade sur cette sélection';
  const a = list[0].date, b = list[list.length - 1].date;
  return `Du ${fDayShort.format(a)} au ${fDayShort.format(b)} ${b.getFullYear()} · ${plural(list.length, 'trade')} · ${state.market === 'all' ? 'tous marchés' : state.market}`;
}

// Enregistre seulement dans ton journal (jamais dans l'exemple)
async function persist(fn) {
  if (state.mode !== 'own' || !storageOk) return;
  try { await fn(); } catch (e) { console.error(e); toast('Enregistrement impossible : ' + ((e && e.message) || 'erreur inconnue')); }
}
async function upsertTrade(t) {
  const i = state.trades.findIndex(x => x.id === t.id);
  if (i >= 0) state.trades[i] = t; else state.trades.push(t);
  state.trades.sort(byDate);
  await persist(() => Stockage.saveTrade(t));
}
async function removeTrade(t) {
  state.trades = state.trades.filter(x => x.id !== t.id);
  await persist(async () => { await Stockage.deleteTrade(t.id); if (t.imageId) await Stockage.deleteImage(t.imageId); });
}
async function addMove(m) { state.moves.push(m); state.moves.sort(byDate); await persist(() => Stockage.saveMove(m)); }
async function removeMove(m) { state.moves = state.moves.filter(x => x.id !== m.id); await persist(() => Stockage.deleteMove(m.id)); }
const saveSettings = () => persist(() => Stockage.saveSettings(state.settings));

function enterOwn({ trades, moves, settings }) {
  state.mode = 'own';
  state.hasOwn = !!(settings && settings.onboarded);
  state.settings = { capital: 0, currency: 'USD', strategies: [...DEFAULT_STRATEGIES], onboarded: false, lastBackup: null, ...(settings || {}) };
  state.trades = (trades || []).sort(byDate);
  state.moves = (moves || []).sort(byDate);
  Object.assign(state, RESET_FILTERS, { importDraft: null, csvDraft: null, editingId: null });
  refreshAll();
}
async function startJournal(val) {
  state.mode = 'own'; state.hasOwn = true;
  state.settings = { capital: roundTo(val, 2), currency: 'USD', strategies: [...DEFAULT_STRATEGIES], onboarded: true, lastBackup: null };
  state.trades = []; state.moves = [];
  Object.assign(state, RESET_FILTERS, { importDraft: null, csvDraft: null, editingId: null });
  await saveSettings();
  refreshAll(); go('dashboard');
  toast(`C’est parti : capital de départ ${money(capital())}. Ajoute ton premier trade.`);
}
function loadDemo() {
  const d = demoData();
  state.mode = 'demo'; state.settings = d.settings; state.trades = d.trades; state.moves = d.moves;
  Object.assign(state, RESET_FILTERS, { importDraft: null, csvDraft: null, editingId: null });
  refreshAll(); go('dashboard');
}
async function leaveDemo() {
  const data = await Stockage.loadAll().catch(() => null);
  if (data && data.settings && data.settings.onboarded) { enterOwn(data); go('dashboard'); }
  else { enterOwn({ trades: [], moves: [], settings: null }); go('dashboard'); openWelcome(); }
}
function refreshAll() {
  buildFilters(); updateSidebar(); updateBanner(); fillStrategySelect(); renderActive();
}

// ================================================================ INFOBULLES
const tip = $('#tip');
function tipContent(title, value, rows = [], caption) {
  return [h('div', { class: 'tip-title' }, title),
    value != null ? h('div', { class: 'tip-value' }, value, caption ? h('span', { class: 'tip-cap' }, ' ' + caption) : null) : null,
    ...rows.map(([k, v]) => h('div', { class: 'tip-row' }, h('span', {}, k), h('b', {}, v)))];
}
function showTip(nodes, x, y) {
  tip.replaceChildren(...nodes.filter(Boolean));
  tip.classList.add('show');
  const r = tip.getBoundingClientRect();
  let left = x + 14, top = y + 14;
  if (left + r.width > innerWidth - 8) left = x - 14 - r.width;
  if (top + r.height > innerHeight - 8) top = y - 14 - r.height;
  tip.style.transform = `translate(${Math.max(8, left)}px,${Math.max(8, top)}px)`;
}
const hideTip = () => tip.classList.remove('show');
let chartHide = null;
const hideAllTips = () => { hideTip(); if (chartHide) chartHide(); };
// Survol à la souris, appui au doigt, focus au clavier
function bindTip(el, content, onShow, onHide) {
  const show = (x, y) => { showTip(content(), x, y); if (onShow) onShow(); };
  const hide = () => { hideTip(); if (onHide) onHide(); };
  el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { e.stopPropagation(); show(e.clientX, e.clientY); } });
  el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { e.stopPropagation(); show(e.clientX, e.clientY); } });
  el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
  el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); show(r.right, r.top); });
  el.addEventListener('blur', hide);
}

// ================================================================ PETITS COMPOSANTS
const viewHead = (title, sub, extra) => h('div', { class: 'view-head' }, extra ? h('div', { class: 'form-title-row' }, h('h1', {}, title), extra) : h('h1', {}, title), sub ? h('p', {}, sub) : null);
function card(o, ...body) {
  const head = (o.title || o.action) ? h('div', { class: 'card-head' }, h('div', {}, o.title ? h('h2', { class: 'card-title' }, o.title) : null, o.sub ? h('p', { class: 'card-sub' }, o.sub) : null), o.action || null) : null;
  return h('section', { class: 'card' + (o.cls ? ' ' + o.cls : '') }, head, ...body);
}
const emptyCard = text => card({}, h('p', { class: 'empty' }, text || 'Aucun trade sur cette sélection. Change la période ou le marché.'));
const dirPill = t => h('span', { class: 'pill' }, icon(t.dir > 0 ? 'up' : 'down'), t.dir > 0 ? 'Achat' : 'Vente');
const dateCell = t => h('div', { class: 'datecell' }, cap(fDayShort.format(t.date)), h('small', {}, fTime.format(t.date)));
const assetCell = t => h('div', { class: 'asset' }, t.asset, h('small', {}, t.market));
const todoPill = () => h('span', { class: 'todo-pill' }, 'À compléter');
const flagTags = t => { const f = Object.keys(FLAG_LABELS).filter(k => t.flags && t.flags[k]); return f.length ? h('span', { class: 'tags' }, f.map(k => h('span', { class: 'tag' }, FLAG_LABELS[k]))) : null; };
function seg(options, value, onChange, label) {
  const g = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  const btns = options.map(([val, txt]) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(val === value) }, txt);
    b.addEventListener('click', () => { g.setValue(val); onChange(val); });
    g.append(b);
    return [val, b];
  });
  g.setValue = v => btns.forEach(([val, b]) => b.setAttribute('aria-pressed', String(val === v)));
  return g;
}
// Choix d'émotion : un appui sur le choix actif le retire
function emotionChips(value, onChange) {
  const g = h('div', { class: 'chips', role: 'group', 'aria-label': 'Émotion avant d’entrer' });
  let current = value || null;
  const btns = EMOTIONS.map(e => {
    const b = h('button', { type: 'button', 'aria-pressed': String(e === current) }, emoLabel(e));
    b.addEventListener('click', () => { g.setValue(current === e ? null : e); onChange(current); });
    g.append(b);
    return [e, b];
  });
  g.setValue = v => { current = v || null; btns.forEach(([e, b]) => b.setAttribute('aria-pressed', String(e === current))); };
  return g;
}
const checkbox = (id, label, checked) => { const input = h('input', { type: 'checkbox', id, checked: !!checked }); return { input, wrap: h('label', { class: 'check', for: id }, input, h('span', {}, label)) }; };
const field = (label, control, full, hint) => h('div', { class: 'field' + (full ? ' full' : '') }, control.id ? h('label', { for: control.id }, label) : h('span', { class: 'label' }, label), control, hint ? h('p', { class: 'field-hint' }, hint) : null);
const capitalInput = (id, value) => h('input', { class: 'input', id, type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'ex. 17', value });
const moneyField = (id, label, input) => h('div', { class: 'field' }, h('label', { for: id }, label), h('div', { class: 'money-input' }, input, h('span', { 'aria-hidden': 'true' }, '$')));

// Sur téléphone, chaque trade devient une carte
function tradeCard(t) {
  return h('button', { class: 'tcard', type: 'button', 'data-id': t.id, onclick: () => openDrawer(t) },
    h('span', { class: 'tc-row' }, h('span', { class: 'tc-asset' }, t.asset), h('span', { class: 'tc-pnl ' + pnlCls(t.pnl) }, money(t.pnl, { dec: 2, sign: true }))),
    h('span', { class: 'tc-row tc-meta' }, h('span', {}, `${cap(fDayShort.format(t.date))} · ${fTime.format(t.date)} · ${t.dir > 0 ? 'Achat' : 'Vente'} · ${t.strategy || 'stratégie ?'}`), h('span', {}, rfmt(t.r))),
    (isIncomplete(t) || flagTags(t)) ? h('span', { class: 'tags' }, isIncomplete(t) ? todoPill() : null, flagTags(t)) : null);
}
const barPath = (x, yTop, w, y0, r = 4) => { const rr = Math.min(r, y0 - yTop, w / 2); return `M${x},${y0}V${yTop + rr}Q${x},${yTop} ${x + rr},${yTop}H${x + w - rr}Q${x + w},${yTop} ${x + w},${yTop + rr}V${y0}Z`; };

// Schéma du trade, comme l'outil « position » de TradingView
function positionSvg(t) {
  const W = 340, H = 168, x0 = 10, x1 = W - 120;
  const levels = [['Objectif', t.target, 'gain'], ['Entrée', t.entry, 'entry'], ['Stop', t.stop, 'loss']].filter(l => finite(l[1]));
  const hasExit = finite(t.exit);
  const vals = levels.map(l => l[1]).concat(hasExit ? [t.exit] : []);
  if (vals.length < 2 || !finite(t.entry)) return h('p', { class: 'muted-small' }, 'Renseigne l’entrée, le stop et la sortie pour voir le schéma du trade.');
  const mn = Math.min(...vals), mx = Math.max(...vals), span = (mx - mn) || Math.abs(mx) * 0.001 || 1;
  const top = mx + span * 0.08, bot = mn - span * 0.08;
  const y = v => 8 + (top - v) / (top - bot) * (H - 16);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Schéma : entrée ${priceFmt(t.entry, t.digits)}, stop ${priceFmt(t.stop, t.digits)}, objectif ${priceFmt(t.target, t.digits)}, sortie ${priceFmt(t.exit, t.digits)}` });
  if (finite(t.target)) svg.append(s('rect', { class: 'zone-gain', x: x0, width: x1 - x0, y: Math.min(y(t.entry), y(t.target)), height: Math.abs(y(t.entry) - y(t.target)) }));
  if (finite(t.stop)) svg.append(s('rect', { class: 'zone-loss', x: x0, width: x1 - x0, y: Math.min(y(t.entry), y(t.stop)), height: Math.abs(y(t.entry) - y(t.stop)) }));
  const labels = [];
  for (const [name, v, cls] of levels) { svg.append(s('line', { class: 'lvl lvl-' + cls, x1: x0, x2: x1, y1: y(v), y2: y(v) })); labels.push({ name, v, y: y(v) }); }
  if (hasExit) { svg.append(s('circle', { class: 'exit-dot', cx: x0 + (x1 - x0) * 0.72, cy: y(t.exit), r: 5 })); labels.push({ name: 'Sortie', v: t.exit, y: y(t.exit) }); }
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 14) labels[i].y = labels[i - 1].y + 14;
  const over = labels.length ? labels[labels.length - 1].y - (H - 6) : 0;
  if (over > 0) labels.forEach(l => { l.y -= over; });
  for (const l of labels) svg.append(s('text', { class: 'lvl-label', x: x1 + 8, y: l.y + 4 }, s('tspan', { class: 'lvl-name' }, l.name + ' '), priceFmt(l.v, t.digits)));
  return svg;
}

// ================================================================ TABLEAU DE BORD
function renderDashboard() {
  const v = $('#view-dashboard'); v.replaceChildren();
  const list = filtered();
  v.append(viewHead('Tableau de bord', scopeText(list)));
  if (!state.trades.length) { v.append(welcomeCard()); return; }
  if (!list.length) { v.append(emptyCard()); return; }
  const st = computeStats(list, state.moves, capital());
  const hasMoves = state.moves.some(mv => mv.date >= list[0].date && mv.date <= list[list.length - 1].date);
  const eq = h('div', { class: 'chart' });
  v.append(h('div', { class: 'stack' },
    todoNotice(),
    diagCard(st),
    kpiGrid(st),
    h('div', { class: 'grid-2' },
      card({ title: 'Résultat cumulé', sub: 'Tes gains et pertes additionnés, trade après trade (en $)' + (hasMoves ? ' · ◆ dépôt ou retrait, non compté' : '') }, eq),
      calendarCard(list)),
    recentCard(list)));
  renderCumChart(eq, list);
}

function welcomeCard() {
  return card({ title: 'Ton journal est prêt', sub: `Capital de départ : ${money(capital())} · aucun trade pour l’instant` },
    h('p', { class: 'muted' }, 'Ajoute ton premier trade, ou importe ton historique MT5 : le tableau de bord, le calendrier et l’analyse se rempliront tout seuls.'),
    h('div', { class: 'form-actions' },
      h('button', { class: 'btn', type: 'button', onclick: () => openForm(null) }, icon('plus'), 'Ajouter mon premier trade'),
      h('button', { class: 'btn secondary', type: 'button', onclick: () => go('import') }, icon('upload'), 'Importer depuis MT5')));
}

function todoNotice() {
  const n = incompleteTrades().length;
  if (!n) return null;
  return h('div', { class: 'notice' },
    h('p', {}, h('b', {}, plural(n, 'trade')), n > 1 ? ' à compléter : il manque la stratégie ou l’émotion.' : ' à compléter : il manque la stratégie ou l’émotion.'),
    h('button', { class: 'btn small', type: 'button', onclick: () => { state.tTodo = true; go('trades'); } }, 'Compléter', icon('arrowR')));
}

function diagCard(st) {
  const neg = st.expectancy < 0;
  const b = x => h('strong', {}, x);
  const left = h('div', {},
    h('span', { class: 'status ' + (neg ? 'is-critical' : 'is-good') }, icon(neg ? 'alert' : 'check'), neg ? 'Espérance négative' : 'Espérance positive'),
    h('div', { class: 'hero-label' }, 'Résultat moyen par trade'),
    h('div', { class: 'hero-value' }, money(st.expectancy, { dec: 2, sign: true })),
    h('div', { class: 'hero-sub' }, st.avgR !== null ? `soit ${rfmt(st.avgR)} par trade (R = résultat ÷ risque)` : 'Ajoute ton stop à chaque trade pour voir le résultat en R'));
  let p1, p2, meter = true;
  if (!st.losses) {
    p1 = h('p', {}, 'Aucune perte pour l’instant : ', b(plural(st.wins, 'trade gagnant')), ', gain moyen ', b(money(st.avgWin, { sign: true })), '.');
    p2 = h('p', {}, 'Ton seuil d’équilibre s’affichera dès ta première perte.'); meter = false;
  } else if (!st.wins) {
    p1 = h('p', {}, 'Pas encore de trade gagnant sur cette sélection : ', b(plural(st.losses, 'perte')), ', perte moyenne ', b(money(-st.avgLoss)), '.');
    p2 = h('p', {}, 'Ton seuil d’équilibre s’affichera dès ton premier gain.'); meter = false;
  } else {
    if (neg && st.avgLoss > st.avgWin) p1 = h('p', {}, 'Tu gagnes ', b(pct(st.winRate, 0)), ' de tes trades, mais ta perte moyenne (', b(money(-st.avgLoss)), ') est ', b(nf1.format(st.avgLoss / st.avgWin) + ' fois'), ' plus grosse que ton gain moyen (', b(money(st.avgWin, { sign: true })), ').');
    else if (neg) p1 = h('p', {}, 'Ton gain moyen (', b(money(st.avgWin, { sign: true })), ') couvre ta perte moyenne, mais tu ne gagnes que ', b(pct(st.winRate, 0)), ' de tes trades.');
    else p1 = h('p', {}, 'Sur cette sélection, tu gagnes ', b(pct(st.winRate, 0)), ' de tes trades, avec un gain moyen de ', b(money(st.avgWin, { sign: true })), ' pour une perte moyenne de ', b(money(-st.avgLoss)), '.');
    p2 = neg
      ? h('p', {}, 'Avec ces montants, il te faudrait gagner ', b(pct(st.breakeven, 0)), ' de tes trades juste pour être à l’équilibre.')
      : h('p', {}, 'Ton seuil d’équilibre est à ', b(pct(st.breakeven, 0)), ' de trades gagnants : tu es au-dessus.');
  }
  const note = st.n < 20 ? h('p', { class: 'diag-note' }, `Seulement ${plural(st.n, 'trade')} : ces chiffres deviendront parlants à partir d’une vingtaine de trades.`) : null;
  return h('section', { class: 'card diag' }, left, h('div', { class: 'diag-text' }, p1, p2, meter ? meterEl(st.winRate, st.breakeven) : null, avgBars(st), note));
}

function meterEl(win, be) {
  const place = v => ({ left: (Math.min(1, Math.max(0, v)) * 100).toFixed(1) + '%', transform: v > 0.75 ? 'translateX(-100%)' : v < 0.25 ? 'none' : 'translateX(-50%)' });
  return h('div', { class: 'meter', role: 'img', 'aria-label': `Ton taux de réussite : ${pct(win, 0)}. Seuil d’équilibre : ${pct(be, 0)}.` },
    h('div', { class: 'meter-track' },
      h('div', { class: 'meter-fill', style: { width: (win * 100).toFixed(1) + '%' } }),
      h('div', { class: 'meter-mark', style: { left: (be * 100).toFixed(1) + '%' } })),
    h('span', { class: 'meter-lab top', style: place(be) }, 'Seuil d’équilibre : ', h('strong', {}, pct(be, 0))),
    h('span', { class: 'meter-lab bottom', style: place(win) }, 'Ton taux de réussite : ', h('strong', {}, pct(win, 0))));
}

function avgBars(st) {
  const mx = Math.max(st.avgWin, st.avgLoss, 1e-9);
  return h('div', { class: 'avgbars' },
    h('span', { class: 'lab' }, 'Gain moyen'), h('div', {}, h('div', { class: 'hbar gain', style: { width: (st.avgWin / mx * 100).toFixed(1) + '%' } })), h('span', { class: 'val' }, money(st.avgWin, { sign: true })),
    h('span', { class: 'lab' }, 'Perte moyenne'), h('div', {}, h('div', { class: 'hbar loss', style: { width: (st.avgLoss / mx * 100).toFixed(1) + '%' } })), h('span', { class: 'val' }, money(-st.avgLoss)));
}

function kpiGrid(st) {
  const rg = st.streakRange;
  const range = !rg ? '' : rg[0] === rg[1] ? `le ${fDayShort.format(rg[0].date)}` : `du ${fDayShort.format(rg[0].date)} au ${fDayShort.format(rg[1].date)}`;
  const inv = investedTotal();
  const items = [
    ['Résultat net', money(st.net, { sign: true }), h('span', { class: pnlCls(st.net) }, `${pctSigned(inv ? st.net / inv : 0)} de l’argent versé (${money(inv)})`)],
    ['Taux de réussite', pct(st.winRate), `${plural(st.wins, 'gagnant')} · ${plural(st.losses, 'perdant')}`],
    ['Profit factor', Number.isFinite(st.pf) ? nf2.format(st.pf) : '∞', st.pf < 1 ? 'Sous 1 : tes pertes dépassent tes gains' : 'Au-dessus de 1 : tes gains dépassent tes pertes'],
    ['Drawdown max', money(-st.maxDD), `${pctSigned(-st.maxDDpct)} depuis ton plus haut`],
    ['Pire série', plural(st.streak, 'perte'), st.streak ? `d’affilée, ${range}` : 'aucune perte'],
    ['Frais payés', money(st.fees), `${money(st.n ? st.fees / st.n : 0, { dec: 2 })} par trade en moyenne`],
  ];
  return h('div', { class: 'kpis' }, items.map(([l, val, sub]) => h('div', { class: 'card kpi' }, h('div', { class: 'kpi-label' }, l), h('div', { class: 'kpi-value' }, val), h('div', { class: 'kpi-sub' }, sub))));
}

function renderCumChart(box, list) {
  box.replaceChildren();
  const W = Math.max(300, Math.floor(box.clientWidth)), H = W < 560 ? 230 : 270;
  const m = { t: 14, r: 72, b: 28, l: 52 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const pts = [0]; let c = 0; for (const t of list) { c += t.pnl; pts.push(c); }
  const N = pts.length - 1;
  const yt = niceTicks(Math.min(0, ...pts), Math.max(0, ...pts), 5);
  const tickNf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: yt.step >= 1 ? 0 : yt.step >= 0.1 ? 1 : 2 });
  const fmtTick = v => (Math.abs(v) < 1e-9 ? '0' : (v < 0 ? MINUS : '') + tickNf.format(Math.abs(v)));
  const x = i => m.l + (N ? i / N * iw : iw / 2);
  const y = v => m.t + (yt.hi - v) / ((yt.hi - yt.lo) || 1) * ih;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', tabindex: 0, 'aria-label': `Résultat cumulé : ${money(c, { sign: true })} après ${plural(N, 'trade')}. Flèches gauche et droite pour parcourir les trades.` });
  for (const tv of yt.ticks) {
    svg.append(s('line', { class: tv === 0 ? 'axis-line' : 'gridline', x1: m.l, x2: m.l + iw, y1: y(tv), y2: y(tv) }));
    svg.append(s('text', { class: 'tick', x: m.l - 8, y: y(tv) + 4, 'text-anchor': 'end' }, fmtTick(tv)));
  }
  let prevKey = '', prevX = -99;
  list.forEach((t, i) => {
    const k = mkey(t.date); if (k === prevKey) return; prevKey = k;
    const xi = x(i + 1); if (xi - prevX < 44) return; prevX = xi;
    svg.append(s('line', { class: 'axis-line', x1: xi, x2: xi, y1: m.t + ih, y2: m.t + ih + 5 }));
    svg.append(s('text', { class: 'tick', x: xi + 3, y: H - 8 }, cap(fMonthShort.format(t.date))));
  });
  const id = 'cc' + Math.random().toString(36).slice(2, 8), zy = y(0);
  svg.append(s('defs', {},
    s('clipPath', { id: id + 'a' }, s('rect', { x: m.l, y: m.t, width: iw, height: Math.max(0, zy - m.t) })),
    s('clipPath', { id: id + 'b' }, s('rect', { x: m.l, y: zy, width: iw, height: Math.max(0, m.t + ih - zy) }))));
  const line = pts.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1)).join('');
  const area = line + 'L' + x(N).toFixed(1) + ',' + zy.toFixed(1) + 'L' + x(0).toFixed(1) + ',' + zy.toFixed(1) + 'Z';
  svg.append(s('path', { d: area, class: 'area-gain', 'clip-path': `url(#${id}a)` }), s('path', { d: area, class: 'area-loss', 'clip-path': `url(#${id}b)` }), s('path', { d: line, class: 'line' }));
  svg.append(s('circle', { class: 'dot', cx: x(N), cy: y(c), r: 4 }), s('text', { class: 'end-label', x: x(N) + 9, y: y(c) + 4 }, money(c, { sign: true })));
  const cross = s('line', { class: 'crosshair', y1: m.t, y2: m.t + ih, visibility: 'hidden' });
  const hov = s('circle', { class: 'dot', r: 5, visibility: 'hidden' });
  const hit = s('rect', { class: 'hit', x: m.l, y: m.t, width: iw, height: ih });
  svg.append(cross, hov, hit);
  // Dépôts et retraits : un repère ◆ sur l'axe (ils ne changent pas la courbe)
  for (const mv of state.moves) {
    if (!N || mv.date < list[0].date || mv.date > list[N - 1].date) continue;
    const mx = x(list.filter(t => t.date < mv.date).length), my = m.t + ih, label = mv.type === 'depot' ? 'Dépôt' : 'Retrait';
    const g = s('g', { tabindex: 0, role: 'img', 'aria-label': `${label} de ${money(mv.amount)} le ${fDayShort.format(mv.date)}` },
      s('rect', { class: 'move-diamond', x: mx - 4.5, y: my - 4.5, width: 9, height: 9, transform: `rotate(45 ${mx} ${my})` }),
      s('circle', { class: 'hit-move', cx: mx, cy: my, r: 12 }));
    bindTip(g, () => [...tipContent(`${label} · ${cap(fDay.format(mv.date))}`, money(mv.type === 'depot' ? mv.amount : -mv.amount, { sign: true }), [], 'non compté dans le résultat'),
      mv.note ? h('div', { class: 'tip-note' }, mv.note) : null]);
    svg.append(g);
  }
  const showAt = (i, cx, cy) => {
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    hov.setAttribute('cx', x(i)); hov.setAttribute('cy', y(pts[i])); hov.setAttribute('visibility', 'visible');
    const t = list[i - 1];
    showTip(t
      ? tipContent(`${cap(fDay.format(t.date))} · ${fTime.format(t.date)}`, money(pts[i], { sign: true }), [['Trade', `${t.asset} · ${t.dir > 0 ? 'achat' : 'vente'}`], ['Résultat du trade', money(t.pnl, { dec: 2, sign: true })]], 'au total')
      : tipContent('Départ', money(0)), cx, cy);
  };
  const hide = () => { cross.setAttribute('visibility', 'hidden'); hov.setAttribute('visibility', 'hidden'); hideTip(); };
  const idxAt = e => { const r = svg.getBoundingClientRect(); const px = (e.clientX - r.left) * (W / r.width); return Math.max(0, Math.min(N, Math.round((px - m.l) / iw * N))); };
  hit.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') showAt(idxAt(e), e.clientX, e.clientY); });
  hit.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { e.stopPropagation(); showAt(idxAt(e), e.clientX, e.clientY); } });
  hit.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
  chartHide = () => { cross.setAttribute('visibility', 'hidden'); hov.setAttribute('visibility', 'hidden'); };
  let ki = N;
  svg.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); ki = Math.max(0, Math.min(N, ki + (e.key === 'ArrowRight' ? 1 : -1)));
    const r = svg.getBoundingClientRect(); showAt(ki, r.left + x(ki) * r.width / W, r.top + y(pts[ki]) * r.height / H);
  });
  svg.addEventListener('blur', hide);
  box.append(svg);
}

function calendarCard(list) {
  const months = monthsList();
  if (state.period !== 'all') state.calMonth = state.period;
  if (!state.calMonth || !months.includes(state.calMonth)) state.calMonth = months[months.length - 1];
  const body = h('div', {});
  const draw = () => {
    body.replaceChildren();
    const mk = state.calMonth, [Y, M] = mk.split('-').map(Number), i = months.indexOf(mk);
    const inMonth = list.filter(t => mkey(t.date) === mk);
    const byDay = new Map();
    for (const t of inMonth) { const d = t.date.getDate(); const o = byDay.get(d) || { pnl: 0, n: 0, w: 0 }; o.pnl += t.pnl; o.n++; if (t.pnl > 0) o.w++; byDay.set(d, o); }
    const maxAbs = Math.max(1e-9, ...[...byDay.values()].map(o => Math.abs(o.pnl)));
    const total = sum(inMonth.map(t => t.pnl)), locked = state.period !== 'all';
    body.append(h('div', { class: 'cal-top' },
      h('div', { class: 'cal-nav' },
        h('button', { type: 'button', 'aria-label': 'Mois précédent', disabled: locked || i <= 0, onclick: () => { state.calMonth = months[i - 1]; draw(); } }, icon('chevL')),
        h('span', { class: 'cal-month' }, cap(fMonth.format(new Date(Y, M - 1, 1)))),
        h('button', { type: 'button', 'aria-label': 'Mois suivant', disabled: locked || i >= months.length - 1, onclick: () => { state.calMonth = months[i + 1]; draw(); } }, icon('chevR'))),
      h('span', { class: 'cal-total' }, h('b', { class: pnlCls(total) }, money(total, { sign: true })), ` · ${plural(inMonth.length, 'trade')}`)));
    const grid = h('div', { class: 'cal-grid' });
    ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach(d => grid.append(h('div', { class: 'cal-dow', 'aria-hidden': 'true' }, d)));
    const off = (new Date(Y, M - 1, 1).getDay() + 6) % 7, nd = new Date(Y, M, 0).getDate();
    for (let k = 0; k < off; k++) grid.append(h('div', { class: 'cal-cell blank', 'aria-hidden': 'true' }));
    for (let d = 1; d <= nd; d++) {
      const o = byDay.get(d), date = new Date(Y, M - 1, d);
      if (!o) { grid.append(h('div', { class: 'cal-cell' }, h('span', { class: 'cal-day' }, d))); continue; }
      const a = 0.14 + 0.44 * Math.abs(o.pnl) / maxAbs;
      const cell = h('div', { class: 'cal-cell has', tabindex: 0, role: 'img', 'aria-label': `${fDayLong.format(date)} : ${money(o.pnl, { sign: true })}, ${plural(o.n, 'trade')}`, style: { background: `rgba(var(${o.pnl >= 0 ? '--gain-rgb' : '--loss-rgb'}),${a.toFixed(2)})` } },
        h('span', { class: 'cal-day' }, d), h('span', { class: 'cal-pnl' }, shortMoney(o.pnl)));
      bindTip(cell, () => tipContent(cap(fDayLong.format(date)), money(o.pnl, { dec: 2, sign: true }), [['Trades', String(o.n)], ['Gagnants', `${o.w} sur ${o.n}`]]));
      grid.append(cell);
    }
    body.append(grid, h('div', { class: 'cal-legend' }, 'Perte',
      h('span', { class: 'cal-scale', 'aria-hidden': 'true' }, [0.58, 0.3, 0.14].map(a => h('i', { style: { background: `rgba(var(--loss-rgb),${a})` } })), h('i', { style: { background: 'var(--surface-2)' } }), [0.14, 0.3, 0.58].map(a => h('i', { style: { background: `rgba(var(--gain-rgb),${a})` } }))),
      'Gain'));
  };
  draw();
  return card({ title: 'Calendrier', sub: 'Le résultat de chaque journée' }, body);
}

function recentCard(list) {
  const last = list.slice(-6).reverse();
  return card({ title: 'Derniers trades', sub: 'Touche ou clique un trade pour voir le détail', action: h('button', { class: 'link-btn', type: 'button', onclick: () => go('trades') }, 'Tout voir →') },
    h('div', { class: 'tlist' }, last.map(tradeCard)),
    h('div', { class: 'table-wrap only-wide' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Actif'), h('th', {}, 'Sens'), h('th', {}, 'Stratégie'), h('th', { class: 'r' }, 'Résultat'), h('th', { class: 'r' }, 'R'))),
      h('tbody', {}, last.map(t => h('tr', { class: 'clickable', tabindex: 0, onclick: () => openDrawer(t), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDrawer(t); } } },
        h('td', {}, dateCell(t)), h('td', {}, assetCell(t)), h('td', {}, dirPill(t)), h('td', {}, t.strategy || todoPill()),
        h('td', { class: 'r strong ' + pnlCls(t.pnl) }, money(t.pnl, { dec: 2, sign: true })), h('td', { class: 'r' }, rfmt(t.r))))))));
}

// ================================================================ MES TRADES
function renderTrades() {
  const v = $('#view-trades'); v.replaceChildren();
  v.append(viewHead('Mes trades', 'Du plus récent au plus ancien · touche ou clique un trade pour le détail',
    h('button', { class: 'btn small', type: 'button', onclick: () => openForm(null) }, icon('plus'), 'Nouveau trade')));
  if (!state.trades.length) { v.append(emptyCard('Aucun trade pour l’instant. Ajoute ton premier trade ou importe ton historique MT5.')); return; }
  const q = h('input', { class: 'input', type: 'search', placeholder: 'Rechercher (actif, note, émotion…)', 'aria-label': 'Rechercher', value: state.tq, oninput: e => { state.tq = e.target.value; updateTradesTable(); } });
  const strat = h('select', { class: 'input', 'aria-label': 'Stratégie', onchange: e => { state.tStrategy = e.target.value; updateTradesTable(); } },
    h('option', { value: 'all' }, 'Toutes les stratégies'), strategiesFor().map(name => h('option', { value: name, selected: state.tStrategy === name }, name)));
  const res = seg([['all', 'Tous'], ['win', 'Gagnants'], ['loss', 'Perdants']], state.tResult, val => { state.tResult = val; updateTradesTable(); }, 'Résultat');
  const nTodo = incompleteTrades().length;
  const todo = nTodo ? h('button', { class: 'chip-todo icon-btn', type: 'button', 'aria-pressed': String(state.tTodo), onclick: e => { state.tTodo = !state.tTodo; e.currentTarget.setAttribute('aria-pressed', String(state.tTodo)); updateTradesTable(); } }, todoPill(), `(${nTodo})`) : null;
  if (!nTodo) state.tTodo = false;
  v.append(card({}, h('div', { class: 'toolbar' }, q, strat, res, todo, h('div', { class: 'tbl-summary', id: 't-summary' })), h('div', { class: 'table-wrap', id: 't-wrap' })));
  updateTradesTable();
}

function updateTradesTable() {
  const wrap = $('#t-wrap'); if (!wrap) return;
  const q = state.tq.trim().toLowerCase();
  const rows = filtered().filter(t => (state.tStrategy === 'all' || t.strategy === state.tStrategy)
    && (state.tResult === 'all' || (state.tResult === 'win' ? t.pnl > 0 : t.pnl <= 0))
    && (!state.tTodo || isIncomplete(t))
    && (!q || [t.asset, t.market, t.strategy || '', t.emotion || '', t.session, t.note || ''].join(' ').toLowerCase().includes(q))).reverse();
  const total = sum(rows.map(t => t.pnl));
  $('#t-summary').replaceChildren(`${plural(rows.length, 'trade')} · `, h('span', { class: pnlCls(total) }, money(total, { sign: true })));
  if (!rows.length) { wrap.replaceChildren(h('p', { class: 'empty' }, 'Aucun trade ne correspond à ces filtres.')); return; }
  const cols = ['Date', 'Actif', 'Sens', 'Stratégie', ['Entrée', 'r'], ['Stop', 'r'], ['Sortie', 'r'], ['Lots', 'r'], ['Risque', 'r'], ['Résultat', 'r'], ['R', 'r'], 'Émotion', 'Erreurs'];
  wrap.replaceChildren(h('div', { class: 'tlist' }, rows.map(tradeCard)), h('table', { class: 'only-wide' },
    h('thead', {}, h('tr', {}, cols.map(c => (Array.isArray(c) ? h('th', { class: c[1], scope: 'col' }, c[0]) : h('th', { scope: 'col' }, c))))),
    h('tbody', {}, rows.map(t => h('tr', { class: 'clickable', tabindex: 0, 'data-id': t.id, onclick: () => openDrawer(t), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDrawer(t); } } },
      h('td', {}, dateCell(t)), h('td', {}, assetCell(t)), h('td', {}, dirPill(t)), h('td', {}, t.strategy || todoPill()),
      h('td', { class: 'r' }, priceFmt(t.entry, t.digits)), h('td', { class: 'r' }, priceFmt(t.stop, t.digits)), h('td', { class: 'r' }, priceFmt(t.exit, t.digits)),
      h('td', { class: 'r' }, finite(t.lots) ? nfLots.format(t.lots) : '—'), h('td', { class: 'r' }, money(t.risk)),
      h('td', { class: 'r strong ' + pnlCls(t.pnl) }, money(t.pnl, { dec: 2, sign: true })), h('td', { class: 'r' }, rfmt(t.r)),
      h('td', {}, emoLabel(t.emotion)), h('td', {}, flagTags(t) || h('span', { class: 'muted' }, '—')))))));
}

// ---------- Volet de détail
let lastFocus = null, drawerUrl = null;
function openDrawer(t) {
  const d = $('#drawer');
  if (drawerUrl) { URL.revokeObjectURL(drawerUrl); drawerUrl = null; }
  const dl = (k, val) => h('div', {}, h('span', {}, k), h('b', {}, val));
  const shotBox = h('div', {}, h('div', { class: 'shot-ph' }, icon('image'), h('span', {}, 'Pas de capture. Ajoute-en une en modifiant le trade.')));
  d.replaceChildren(
    h('div', { class: 'drawer-head' },
      h('div', {}, h('div', { class: 'drawer-kicker' }, `${cap(fDayLong.format(t.date))} ${t.date.getFullYear()} · ${fTime.format(t.date)}`), h('h2', { class: 'drawer-title' }, t.asset, dirPill(t))),
      h('button', { class: 'close-btn', type: 'button', 'aria-label': 'Fermer', onclick: closeDrawer }, icon('close'))),
    h('div', { class: 'drawer-result' }, h('div', { class: 'drawer-pnl ' + pnlCls(t.pnl) }, money(t.pnl, { dec: 2, sign: true })),
      h('div', { class: 'muted' }, t.risk > 0 ? `${rfmt(t.r)} · risque prévu ${money(t.risk, { dec: 2 })}` : 'Pas de stop renseigné : risque et R non calculés')),
    h('div', { class: 'drawer-actions' },
      h('button', { class: 'btn small secondary', type: 'button', onclick: () => { closeDrawer(); openForm(t); } }, icon('edit'), 'Modifier'),
      h('button', { class: 'btn small secondary', type: 'button', onclick: () => deleteTradeFlow(t) }, icon('trash'), 'Supprimer')),
    quickSection(t),
    h('div', { class: 'schema' }, positionSvg(t)),
    h('div', { class: 'dl' }, dl('Entrée', priceFmt(t.entry, t.digits)), dl('Stop', priceFmt(t.stop, t.digits)), dl('Objectif', priceFmt(t.target, t.digits)), dl('Sortie', priceFmt(t.exit, t.digits)),
      dl('Taille', finite(t.lots) ? nfLots.format(t.lots) + ' lot' : '—'), dl('Frais', money(t.fees || 0, { dec: 2 })), dl('Session', t.session), dl('Durée', fmtDuration(t.duration)),
      dl('Marché', t.market), dl('Source', sourceLabel(t.source) + (t.ticket ? ` (n° ${t.ticket})` : ''))),
    h('div', { class: 'drawer-sec' }, h('div', { class: 'sec-label' }, 'Erreurs'), flagTags(t) || h('p', { class: 'muted' }, 'Aucune cochée.')),
    h('div', { class: 'drawer-sec' }, h('div', { class: 'sec-label' }, 'Notes'), h('p', {}, t.note || '—')),
    h('div', { class: 'drawer-sec' }, h('div', { class: 'sec-label' }, 'Capture'), shotBox));
  if (t.imageId && state.mode === 'own') {
    Stockage.getImage(t.imageId).then(blob => {
      if (!blob || !d.classList.contains('open')) return;
      drawerUrl = URL.createObjectURL(blob);
      shotBox.replaceChildren(h('img', { class: 'shot-img', src: drawerUrl, alt: `Capture du graphique ${t.asset}` }));
    }).catch(() => {});
  }
  if (!d.classList.contains('open')) lastFocus = document.activeElement;
  d.inert = false; d.setAttribute('aria-hidden', 'false'); d.classList.add('open'); $('#drawer-back').classList.add('open');
  d.scrollTop = 0;
  hideAllTips();
  setTimeout(() => d.querySelector('.close-btn').focus(), 30);
}
function closeDrawer() {
  const d = $('#drawer'); if (!d.classList.contains('open')) return;
  d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); d.inert = true; $('#drawer-back').classList.remove('open');
  if (drawerUrl) { URL.revokeObjectURL(drawerUrl); drawerUrl = null; }
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
}

// Compléter ou corriger un trade sans ouvrir le formulaire complet (idéal après un import)
function quickSection(t) {
  let emotion = t.emotion || null;
  const stratSel = h('select', { class: 'input', 'aria-label': 'Stratégie' }, h('option', { value: '' }, '— Choisis la stratégie —'), strategiesFor(t.strategy).map(n => h('option', { value: n, selected: n === t.strategy }, n)));
  const emo = emotionChips(emotion, v => { emotion = v; });
  const plan = checkbox('q-plan', 'J’ai respecté mon plan de trading', t.planRespected !== false);
  const moved = checkbox('q-moved', 'J’ai déplacé mon stop pendant le trade', !!(t.flags && t.flags.stopMoved));
  const early = checkbox('q-early', 'Je suis sorti avant mon objectif', !!(t.flags && t.flags.earlyExit));
  const remaining = incompleteTrades().filter(x => x.id !== t.id).length;
  const save = async goNext => {
    const upd = {
      ...t, strategy: stratSel.value || null, emotion, planRespected: plan.input.checked,
      flags: { ...t.flags, stopMoved: moved.input.checked, earlyExit: early.input.checked, horsPlan: !plan.input.checked || emotion === 'FOMO' || emotion === 'Revanche' },
    };
    await upsertTrade(upd);
    refreshBehindDrawer();
    const next = goNext ? [...state.trades].reverse().find(x => x.id !== upd.id && isIncomplete(x)) : null;
    toast(next ? 'Enregistré. Trade suivant à compléter.' : 'Trade mis à jour.');
    openDrawer(next || state.trades.find(x => x.id === upd.id));
  };
  return h('section', { class: 'quick' + (isIncomplete(t) ? ' todo' : '') },
    h('h3', {}, isIncomplete(t) ? 'À compléter (10 secondes)' : 'Corriger rapidement'),
    stratSel, emo, h('div', { class: 'checks' }, plan.wrap, moved.wrap, early.wrap),
    h('div', { class: 'quick-actions' },
      h('button', { class: 'btn small', type: 'button', onclick: () => save(false) }, icon('check'), 'Enregistrer'),
      remaining ? h('button', { class: 'btn small secondary', type: 'button', onclick: () => save(true) }, `Enregistrer et suivant (${remaining})`) : null));
}
function refreshBehindDrawer() { buildFilters(); updateSidebar(); if (state.view !== 'new') renderActive(); }

async function deleteTradeFlow(t) {
  const ok = await confirmDialog('Supprimer ce trade ?', `${t.asset} du ${fDayYear.format(t.date)} (${money(t.pnl, { dec: 2, sign: true })}) sera supprimé définitivement.`, { ok: 'Supprimer', danger: true });
  if (!ok) return;
  await removeTrade(t);
  closeDrawer(); refreshBehindDrawer();
  toast('Trade supprimé.');
}

// ================================================================ FORMULAIRE (nouveau / modifier)
const F = {};
function buildForm() {
  const v = $('#view-new');
  const num = (id, placeholder) => h('input', { class: 'input', id, type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder });
  F.date = h('input', { class: 'input', id: 'f-date', type: 'datetime-local' });
  F.assetQ = h('input', { class: 'input asset-search', type: 'search', placeholder: 'Chercher : V75, Boom 1000, XAU, EURUSD…', 'aria-label': 'Chercher un actif', autocomplete: 'off' });
  F.asset = h('select', { class: 'input', id: 'f-asset' });
  F.assetInfo = h('p', { class: 'asset-info', 'aria-live': 'polite' });
  F.customName = h('input', { class: 'input', id: 'f-cname', placeholder: 'Nom exact dans MT5', autocomplete: 'off' });
  F.customMarket = h('select', { class: 'input', id: 'f-cmarket' }, MARKETS.map(m => h('option', { value: m }, m)));
  F.customPv = h('input', { class: 'input', id: 'f-cpv', type: 'text', inputmode: 'decimal', value: '1' });
  F.customWrap = h('div', { class: 'field full', hidden: true }, h('div', { class: 'custom-grid' }, field('Nom de l’actif', F.customName), field('Marché', F.customMarket), field('Valeur d’un point pour 1 lot ($)', F.customPv)));
  F.assetField = h('div', { class: 'field' }, h('label', { for: 'f-asset' }, 'Actif'), F.assetQ, F.asset, F.assetInfo);
  F.dirVal = 1;
  F.dir = seg([[1, 'Achat'], [-1, 'Vente']], 1, val => { F.dirVal = val; updateCalc(); }, 'Sens');
  F.lots = num('f-lots', 'ex. 0.10');
  F.entry = num('f-entry', 'Prix d’entrée');
  F.stop = num('f-stop', 'Recommandé');
  F.tp = num('f-tp', 'Facultatif');
  F.exit = num('f-exit', 'Prix de sortie');
  F.fees = num('f-fees', '0');
  F.realPnl = num('f-real', 'Facultatif');
  F.strategy = h('select', { class: 'input', id: 'f-strat' });
  F.emotion = null;
  F.emo = emotionChips(null, val => { F.emotion = val; updateCalc(); });
  F.plan = checkbox('f-plan', 'J’ai respecté mon plan de trading', true);
  F.moved = checkbox('f-moved', 'J’ai déplacé mon stop pendant le trade', false);
  F.early = checkbox('f-early', 'Je suis sorti avant mon objectif', false);
  F.notes = h('textarea', { class: 'input', id: 'f-notes', placeholder: 'Pourquoi ce trade ? Qu’est-ce que tu as bien ou mal fait ?' });
  F.shotInput = h('input', { type: 'file', id: 'f-shot', accept: 'image/*', hidden: true });
  F.drop = h('label', { class: 'drop', for: 'f-shot' });
  F.shotTools = h('div', { class: 'shot-tools' });
  F.calc = h('div', { class: 'calc-rows' });
  F.title = h('h1', {}, 'Nouveau trade');
  F.modePill = h('span', { class: 'form-mode', hidden: true }, icon('edit'), 'Modification');
  F.submit = h('button', { class: 'btn', type: 'submit' }, icon('check'), 'Enregistrer le trade');
  F.cancel = h('button', { class: 'btn secondary', type: 'button', hidden: true, onclick: () => { const id = state.editingId; resetForm(); go('trades'); const t = state.trades.find(x => x.id === id); if (t) openDrawer(t); } }, 'Annuler');

  // Recherche tolérante : « v75 », « vol 75 » ou « volatility 75 » trouvent les Volatility 75
  const hay = n => { const l = n.toLowerCase(); return l + '|' + l.replace(/volatility\s+/g, 'v') + '|' + l.replace(/volatility/g, 'vol'); };
  F.fillAssets = (q, silent) => {
    const query = (q || '').toLowerCase().trim(), groups = new Map();
    for (const [name, sp] of Object.entries(ASSETS)) {
      if (query && !hay(name).includes(query)) continue;
      const label = sp.market === 'Synthétiques' ? 'Deriv · ' + sp.group : sp.group;
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(name);
    }
    const prev = F.asset.value;
    F.asset.replaceChildren(...[...groups].map(([label, names]) => h('optgroup', { label }, names.map(n => h('option', { value: n }, n)))),
      h('optgroup', { label: 'Pas dans la liste ?' }, h('option', { value: '__other' }, 'Autre actif (saisir le nom)…')));
    if (prev && prev !== '__other' && [...F.asset.options].some(o => o.value === prev)) F.asset.value = prev;
    else if (!silent) { F.asset.selectedIndex = 0; F.asset.dispatchEvent(new Event('change', { bubbles: true })); }
  };
  F.assetQ.addEventListener('input', () => F.fillAssets(F.assetQ.value));
  F.asset.addEventListener('change', () => { updateAssetInfo(); if (F.asset.value === '__other' && !F.customName.value) F.customName.value = F.assetQ.value.trim(); });

  const dropIdle = () => F.drop.replaceChildren(icon('image'), h('span', {}, 'Glisse une capture TradingView ici'), h('small', {}, 'ou clique pour choisir une image'));
  F.showShot = url => {
    F.drop.replaceChildren(h('img', { src: url, alt: 'Capture du graphique' }), h('small', {}, 'Clique pour changer d’image'));
    F.shotTools.replaceChildren(h('button', { class: 'link-btn', type: 'button', onclick: () => { F.shotBlob = null; F.shotRemoved = true; dropIdle(); F.shotTools.replaceChildren(); } }, 'Retirer la capture'));
  };
  F.dropIdle = () => { dropIdle(); F.shotTools.replaceChildren(); };
  const setShot = file => {
    if (!file || !file.type.startsWith('image/')) { toast('Choisis une image (PNG ou JPG).'); return; }
    if (file.size > 8 * 1024 * 1024) { toast('Image trop lourde (8 Mo maximum).'); return; }
    F.shotBlob = file; F.shotRemoved = false;
    if (F.shotUrl) URL.revokeObjectURL(F.shotUrl);
    F.shotUrl = URL.createObjectURL(file);
    F.showShot(F.shotUrl);
  };
  F.shotInput.addEventListener('change', () => { setShot(F.shotInput.files[0]); F.shotInput.value = ''; });
  F.drop.addEventListener('dragover', e => { e.preventDefault(); F.drop.classList.add('over'); });
  F.drop.addEventListener('dragleave', () => F.drop.classList.remove('over'));
  F.drop.addEventListener('drop', e => { e.preventDefault(); F.drop.classList.remove('over'); setShot(e.dataTransfer.files[0]); });
  // Coller une capture (Ctrl+V) quand le formulaire est affiché
  document.addEventListener('paste', e => {
    if (state.view !== 'new') return;
    const item = [...(e.clipboardData ? e.clipboardData.items : [])].find(i => i.type.startsWith('image/'));
    if (item) setShot(item.getAsFile());
  });

  F.form = h('form', { class: 'card', novalidate: true, onsubmit: saveTradeFromForm },
    h('h2', { class: 'form-sec' }, 'Le trade'),
    h('div', { class: 'fieldset' }, field('Date et heure d’entrée', F.date), F.assetField, F.customWrap, field('Sens', F.dir), field('Taille (lots)', F.lots),
      field('Prix d’entrée', F.entry), field('Stop loss', F.stop, false, 'Sans stop, pas de calcul du risque ni du R.'), field('Objectif (take profit)', F.tp), field('Prix de sortie', F.exit),
      field('Frais : commission + swap ($)', F.fees), field('Résultat réel ($)', F.realPnl, false, 'Facultatif : le profit exact affiché par MT5. Il remplace le calcul.'),
      field('Stratégie', F.strategy, true)),
    h('h2', { class: 'form-sec' }, 'Ta tête pendant le trade'),
    field('Émotion avant d’entrer', F.emo, true),
    h('div', { class: 'checks' }, F.plan.wrap, F.moved.wrap, F.early.wrap),
    h('h2', { class: 'form-sec' }, 'Notes et capture'),
    h('div', { class: 'fieldset' }, field('Notes', F.notes, true), h('div', { class: 'field full' }, h('span', { class: 'label' }, 'Capture du graphique (ou Ctrl+V pour coller)'), F.drop, F.shotTools, F.shotInput)),
    h('div', { class: 'form-actions' }, F.submit, F.cancel));
  F.form.addEventListener('input', updateCalc);
  F.form.addEventListener('change', updateCalc);
  v.append(h('div', { class: 'view-head' }, h('div', { class: 'form-title-row' }, F.title, F.modePill), h('p', {}, 'Remplis l’essentiel, le journal calcule le reste.')),
    h('div', { class: 'form-grid' }, F.form, h('aside', { class: 'card calc' }, h('h2', { class: 'card-title' }, 'Calcul automatique'), h('p', { class: 'card-sub' }, 'Mis à jour pendant que tu tapes'), F.calc)));
  F.fillAssets('', true);
  resetForm();
}

function fillStrategySelect(selected) {
  if (!F.strategy) return;
  const keep = selected !== undefined ? selected : F.strategy.value;
  F.strategy.replaceChildren(h('option', { value: '' }, '— Choisis la stratégie —'), ...strategiesFor(keep).map(n => h('option', { value: n }, n)));
  F.strategy.value = keep || '';
}

function updateAssetInfo() {
  const v = F.asset.value;
  F.customWrap.hidden = v !== '__other';
  if (v === '__other') { F.assetInfo.textContent = 'Actif absent de la liste : indique son nom et la valeur d’un point pour 1 lot (spécifications de ton courtier).'; return; }
  const sp = ASSETS[v]; if (!sp) { F.assetInfo.textContent = ''; return; }
  const parts = [];
  if (sp.market === 'Forex') { const quote = v.slice(3); parts.push(`1 lot : 1 pip = ${quote !== 'USD' ? '≈ ' : ''}${money(100000 * FX_USD[quote] * sp.pip, { dec: 2 })}`); }
  else { const val = sp.pv(1); parts.push(`1 lot : un mouvement de 1,0 = ${sp.approx ? '≈ ' : ''}${money(val, { dec: val < 10 ? 2 : 0 })}`); }
  parts.push(`lot min. ${nfLots.format(sp.min)}`);
  if (sp.deriv) parts.push(sp.h24 ? 'Deriv · ouvert 24 h/24, 7 j/7' : 'Deriv · lun.–ven.');
  if (sp.check) parts.push('à vérifier chez ton courtier');
  F.assetInfo.textContent = parts.join(' · ');
}

function readForm() {
  const num = el => parseNumber(el.value, /,\d+$/.test(el.value.trim()) && !el.value.includes('.'));
  const other = F.asset.value === '__other';
  const editing = state.editingId ? state.trades.find(t => t.id === state.editingId) : null;
  const entryStr = F.entry.value.trim();
  let spec = other ? customSpec(F.customMarket.value, num(F.customPv), Math.min(5, ((entryStr.split(/[.,]/)[1] || '').length) || 2)) : ASSETS[F.asset.value];
  const asset = other ? F.customName.value.trim() : F.asset.value;
  // Trade importé : on garde la valeur du point déduite du rapport (plus précise)
  if (editing && editing.pointValue && editing.asset === asset && !other) spec = { ...spec, pv: () => editing.pointValue };
  const fees = num(F.fees);
  return {
    other, asset, spec, digits: spec ? spec.digits : 2, dir: F.dirVal, date: F.date.value ? new Date(F.date.value) : null,
    entry: num(F.entry), stop: num(F.stop), target: num(F.tp), exit: num(F.exit), lots: num(F.lots), fees: finite(fees) ? fees : 0, realPnl: num(F.realPnl),
    strategy: F.strategy.value || null, emotion: F.emotion, plan: F.plan.input.checked, moved: F.moved.input.checked, early: F.early.input.checked, note: F.notes.value.trim(),
  };
}

function updateCalc() {
  if (!F.calc) return;
  const f = readForm();
  if (!f.spec) { F.calc.replaceChildren(h('p', { class: 'muted-small' }, 'Choisis un actif.')); return; }
  const bal = currentBalance();
  const n = tradeNumbers({ spec: f.spec, dir: f.dir, entry: f.entry, stop: f.stop, target: f.target, exit: f.exit, lots: f.lots, fees: f.fees, pnlOverride: f.realPnl });
  const ok = n.stopDist > 0;
  const pot = finite(n.targetR) && n.risk > 0 ? n.targetR * n.risk : NaN;
  const sug = ok && bal > 0 ? 0.01 * bal / (n.stopDist * n.pv) : NaN;
  const lotStep = f.spec.min < 0.01 ? 0.001 : 0.01, minRisk = ok ? f.spec.min * n.stopDist * n.pv : NaN;
  const show = (val, fn) => (finite(val) ? fn(val) : '—');
  const row = (label, value, sub, cls) => h('div', { class: 'calc-row' }, h('span', { class: 'calc-label' }, label), h('span', { class: 'calc-value' + (cls ? ' ' + cls : '') }, value, sub ? h('small', {}, sub) : null));
  const warns = [];
  if (ok && ((f.dir > 0 && f.stop >= f.entry) || (f.dir < 0 && f.stop <= f.entry))) warns.push('Ton stop est du mauvais côté : pour un achat il doit être sous le prix d’entrée, pour une vente au-dessus.');
  const atMinLot = f.lots <= f.spec.min + 1e-9 && minRisk > 0.01 * bal * 1.001;
  if (n.risk > 0 && bal > 0 && n.risk / bal > 0.02 && !atMinLot) warns.push(`Tu risques ${pct(n.risk / bal)} de ton compte. Au-delà de 2 %, une série de pertes fait très mal.`);
  if (finite(n.targetR) && n.targetR < 1) warns.push('Ton objectif est plus proche que ton stop (ratio inférieur à 1:1). Il te faudrait gagner plus d’un trade sur deux.');
  if (f.lots > 0 && f.lots < f.spec.min - 1e-9) warns.push(`Taille sous le minimum autorisé sur cet actif (${nfLots.format(f.spec.min)} lot).`);
  if (finite(minRisk) && bal > 0 && minRisk > 0.01 * bal * 1.001) warns.push(`Avec ce stop, même le lot minimum (${nfLots.format(f.spec.min)}) te fait risquer ${money(minRisk, { dec: 2 })}, soit ${pct(minRisk / bal)} de ton compte.`);
  if (f.emotion === 'FOMO' || f.emotion === 'Revanche') {
    const past = state.trades.filter(t => t.emotion === f.emotion && t.id !== state.editingId);
    if (past.length) warns.push(`Émotion « ${f.emotion} » : dans ton historique, tes ${plural(past.length, 'trade')} avec cette émotion t’ont rapporté ${money(sum(past.map(t => t.pnl)), { sign: true })}.`);
  }
  if (f.spec.approx && !finite(f.realPnl)) warns.push('Résultat approximatif sur cet actif (conversion en $) : pour le chiffre exact, recopie le profit de MT5 dans « Résultat réel ».');
  F.calc.replaceChildren(
    row('Risque', show(n.risk, val => money(val, { dec: 2 })), n.risk > 0 && bal > 0 ? `${pct(n.risk / bal)} de ton compte` : (finite(f.entry) && !ok ? 'ajoute un stop' : '')),
    row('Ratio prévu', show(n.targetR, val => '1:' + nf1.format(val)), 'gain visé ÷ risque'),
    row('Gain si l’objectif est atteint', show(pot, val => money(val, { dec: 2, sign: true }))),
    row('Résultat du trade', show(n.pnl, val => money(val, { dec: 2, sign: true })), finite(f.realPnl) ? 'résultat réel saisi' : show(n.r, rfmt), finite(n.pnl) ? pnlCls(n.pnl) : ''),
    row('Taille pour risquer 1 %', show(sug, val => (val >= f.spec.min ? nfLots.format(Math.floor(val / lotStep) * lotStep) + ' lot' : 'impossible')),
      finite(sug) && sug < f.spec.min ? `il faudrait ${nfSig.format(sug)} lot, le minimum est ${nfLots.format(f.spec.min)}` : `avec ce stop, sur ${money(bal)}`),
    h('div', { class: 'schema' }, positionSvg({ entry: f.entry, stop: f.stop, target: f.target, exit: f.exit, digits: f.digits })),
    ...warns.map(w => h('div', { class: 'warn' }, icon('alert'), h('span', {}, w))));
}

function resetForm() {
  state.editingId = null;
  F.form.reset();
  F.date.value = toInputDateTime(new Date());
  F.assetQ.value = ''; F.fillAssets('', true);
  if (!F.asset.value || F.asset.value === '__other') F.asset.value = 'EURUSD';
  F.customName.value = ''; F.customPv.value = '1';
  F.dirVal = 1; F.dir.setValue(1);
  F.emotion = null; F.emo.setValue(null);
  F.plan.input.checked = true; F.moved.input.checked = false; F.early.input.checked = false;
  F.shotBlob = null; F.shotRemoved = false; F.existingImageId = null;
  if (F.shotUrl) { URL.revokeObjectURL(F.shotUrl); F.shotUrl = null; }
  F.dropIdle();
  fillStrategySelect('');
  F.title.textContent = 'Nouveau trade'; F.modePill.hidden = true; F.cancel.hidden = true;
  F.submit.replaceChildren(icon('check'), 'Enregistrer le trade');
  updateAssetInfo(); updateCalc();
}

function openForm(t) {
  resetForm();
  if (t) {
    state.editingId = t.id;
    const inCatalogue = !!ASSETS[t.asset];
    F.fillAssets('', true);
    if (inCatalogue) F.asset.value = t.asset;
    else { F.asset.value = '__other'; F.customName.value = t.asset; F.customMarket.value = MARKETS.includes(t.market) ? t.market : 'Forex'; F.customPv.value = String(t.pointValue || 1); }
    F.date.value = toInputDateTime(t.date);
    F.dirVal = t.dir; F.dir.setValue(t.dir);
    const put = (el, v) => { el.value = finite(v) ? String(v) : ''; };
    put(F.lots, t.lots); put(F.entry, t.entry); put(F.stop, t.stop); put(F.tp, t.target); put(F.exit, t.exit); put(F.fees, t.fees); put(F.realPnl, t.pnlOverride);
    fillStrategySelect(t.strategy || '');
    F.emotion = t.emotion || null; F.emo.setValue(F.emotion);
    F.plan.input.checked = t.planRespected !== false; F.moved.input.checked = !!(t.flags && t.flags.stopMoved); F.early.input.checked = !!(t.flags && t.flags.earlyExit);
    F.notes.value = t.note || '';
    F.existingImageId = t.imageId || null;
    if (t.imageId && state.mode === 'own') Stockage.getImage(t.imageId).then(blob => { if (blob && state.editingId === t.id) { F.shotUrl = URL.createObjectURL(blob); F.showShot(F.shotUrl); } }).catch(() => {});
    F.title.textContent = 'Modifier le trade'; F.modePill.hidden = false; F.cancel.hidden = false;
    F.submit.replaceChildren(icon('check'), 'Enregistrer les modifications');
    updateAssetInfo(); updateCalc();
  }
  go('new', { keepForm: true });
}

async function saveTradeFromForm(e) {
  e.preventDefault();
  const f = readForm();
  const editing = state.editingId ? state.trades.find(t => t.id === state.editingId) : null;
  const missing = [];
  if (!f.date || isNaN(f.date)) missing.push('la date');
  if (!f.asset || !f.spec) missing.push('l’actif');
  if (!finite(f.entry)) missing.push('le prix d’entrée');
  if (!(f.lots > 0)) missing.push('la taille');
  if (!finite(f.exit) && !finite(f.realPnl)) missing.push('le prix de sortie (ou le résultat réel)');
  if (missing.length) { toast('Il manque ' + joinFr(missing) + '.'); return; }
  const n = tradeNumbers({ spec: f.spec, dir: f.dir, entry: f.entry, stop: f.stop, target: f.target, exit: f.exit, lots: f.lots, fees: f.fees, pnlOverride: f.realPnl });
  const balBefore = currentBalance() - (editing ? editing.pnl : 0);
  // « Lot trop gros » seulement si un lot plus petit était possible
  const oversize = n.risk > 0.015 * balBefore && f.lots > f.spec.min + 1e-9;
  let imageId = editing ? editing.imageId || null : null;
  if (F.shotRemoved && imageId) { const old = imageId; imageId = null; await persist(() => Stockage.deleteImage(old)); }
  if (F.shotBlob) { imageId = imageId || newId(); const blob = F.shotBlob, idImg = imageId; await persist(() => Stockage.saveImage(idImg, blob)); }
  const t = {
    id: editing ? editing.id : newId(),
    date: f.date, closeDate: editing ? editing.closeDate || null : null,
    asset: f.asset, market: f.spec.market, digits: f.digits, dir: f.dir,
    entry: f.entry, stop: finite(f.stop) ? f.stop : null, target: finite(f.target) ? f.target : null, exit: finite(f.exit) ? f.exit : null,
    lots: f.lots, fees: f.fees, pnl: roundTo(n.pnl, 2), pnlOverride: finite(f.realPnl) ? f.realPnl : null,
    risk: n.risk, plannedRisk: oversize ? 0.01 * balBefore : n.risk, r: n.r, targetR: n.targetR,
    pointValue: f.other ? f.spec.pv(f.entry) : (editing && editing.asset === f.asset ? editing.pointValue || null : null),
    duration: editing ? editing.duration ?? null : null,
    strategy: f.strategy, emotion: f.emotion, planRespected: f.plan, session: sessionOf(f.date),
    flags: { stopMoved: f.moved, earlyExit: f.early, horsPlan: !f.plan || f.emotion === 'FOMO' || f.emotion === 'Revanche', oversize },
    note: f.note, imageId, source: editing ? editing.source : 'manuel', ticket: editing ? editing.ticket : null,
  };
  await upsertTrade(t);
  const wasEditing = !!editing;
  resetForm();
  Object.assign(state, { period: 'all', market: 'all' });
  buildFilters(); updateSidebar();
  go('trades');
  document.querySelectorAll(`#t-wrap [data-id="${t.id}"]`).forEach(el => { el.classList.add('flash'); if (el.offsetParent) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
  toast(`${wasEditing ? 'Trade modifié' : 'Trade ajouté'} : ${money(t.pnl, { dec: 2, sign: true })}${finite(t.r) ? ` (${rfmt(t.r)})` : ''}.${state.mode === 'demo' ? ' Exemple : rien n’est enregistré.' : ''}`);
}

// ================================================================ ANALYSE
function renderAnalysis() {
  const v = $('#view-analysis'); v.replaceChildren();
  const list = filtered();
  v.append(viewHead('Analyse', 'Ce qui te fait gagner, et surtout ce qui te fait perdre · ' + scopeText(list)));
  if (!list.length) { v.append(emptyCard(state.trades.length ? undefined : 'L’analyse apparaîtra dès tes premiers trades.')); return; }
  const hist = h('div', { class: 'chart' });
  const none = 'Non renseignée';
  v.append(h('div', { class: 'stack' },
    h('div', { class: 'grid-2' }, mistakesCard(list), whatIfCard(list)),
    h('div', { class: 'grid-tables' }, breakdownCard('Par stratégie', 'Stratégie', list, t => t.strategy || none), breakdownCard('Par émotion avant le trade', 'Émotion', list, t => (t.emotion ? emoLabel(t.emotion) : none))),
    h('div', { class: 'grid-tables' }, breakdownCard('Par marché', 'Marché', list, t => t.market, MARKETS), breakdownCard('Par session', 'Session', list, t => t.session, SESSIONS)),
    h('div', { class: 'grid-tables' }, breakdownCard('Par jour de la semaine', 'Jour', list, t => DAYS[t.date.getDay()], DAY_ORDER), histCard(list, hist)),
    h('div', { class: 'grid-tables' }, breakdownCard('Par actif', 'Actif', list, t => t.asset))));
  renderHist(hist, list);
}

function mistakesCard(list) {
  const { rows, early } = mistakesSummary(list);
  const maxAbs = Math.max(1e-9, ...rows.map(r => Math.abs(Math.min(0, r.cost))));
  const body = h('div', { class: 'mist' }, rows.map(r => h('div', { class: 'mist-row' },
    h('div', { class: 'mist-title' }, r.title, r.tag ? h('small', {}, r.tag) : null, h('small', {}, '· ' + plural(r.n, 'trade'))),
    h('div', { class: 'mist-val ' + pnlCls(r.cost) }, money(r.cost, { sign: true })),
    h('div', { class: 'mist-bar', 'aria-hidden': 'true' }, h('span', { style: { width: (Math.abs(Math.min(0, r.cost)) / maxAbs * 100).toFixed(1) + '%' } })),
    h('div', { class: 'mist-desc' }, r.desc))));
  if (early) {
    body.append(h('div', { class: 'mist-row' },
      h('div', { class: 'mist-title' }, 'Sortie avant l’objectif', h('small', {}, '· ' + plural(early.n, 'trade'))),
      h('div', { class: 'mist-val na' }, `${rfmt(early.avgReal)} au lieu de ${rfmt(early.avgTarget)}`),
      h('div', { class: 'mist-desc' }, 'Sur ces trades gagnants, tu es sorti bien avant l’objectif que tu avais fixé : c’est ce qui rend ton gain moyen petit.')));
  }
  if (!body.childNodes.length) body.append(h('p', { class: 'empty' }, 'Aucune erreur cochée sur cette sélection.'));
  return card({ title: 'Ce qui te coûte le plus', sub: 'Les erreurs cochées dans ton journal, de la plus chère à la moins chère' }, body,
    h('p', { class: 'footnote' }, 'Un même trade peut avoir plusieurs erreurs : ces montants ne s’additionnent pas.'));
}

function whatIfCard(list) {
  const { real, plan, excluded } = planAdherence(list), diff = plan - real;
  return card({ title: 'Et si tu avais suivi ton plan ?', sub: 'Les mêmes trades, sans les erreurs mesurables' },
    h('div', { class: 'wi' },
      h('div', { class: 'wi-row' }, h('span', { class: 'wi-label' }, 'Ton résultat réel'), h('span', { class: 'wi-value ' + pnlCls(real) }, money(real, { sign: true }))),
      h('div', { class: 'wi-row plan' }, h('span', { class: 'wi-label' }, 'En suivant ton plan'), h('span', { class: 'wi-value ' + pnlCls(plan) }, money(plan, { sign: true }))),
      h('p', { class: 'wi-diff' }, diff > 0.005 ? ['Tes erreurs t’ont coûté ', h('strong', {}, money(diff)), ' sur cette période.'] : 'Tes erreurs ne t’ont rien coûté sur cette sélection.')),
    h('p', { class: 'footnote' }, `Calcul : on retire les ${plural(excluded, 'trade')} hors plan, on limite les stops déplacés à −1 R et on remet la taille normale sur les lots trop gros.`));
}

function breakdownCard(title, keyLabel, list, keyFn, order) {
  const rows = breakdown(list, keyFn, order);
  const maxAbs = Math.max(1e-9, ...rows.map(r => Math.abs(r.net)));
  let insight = null;
  if (rows.length > 1) {
    const sorted = [...rows].sort((a, b) => b.net - a.net), best = sorted[0], worst = sorted[sorted.length - 1];
    insight = h('div', { class: 'insight' }, icon('bulb'), h('span', {}, 'Meilleur : ', h('strong', {}, best.key), ` (${money(best.net, { sign: true })}) · Pire : `, h('strong', {}, worst.key), ` (${money(worst.net, { sign: true })})`));
  }
  return card({ title },
    h('div', { class: 'table-wrap' }, h('table', { class: 'bd' },
      h('thead', {}, h('tr', {}, h('th', {}, keyLabel), h('th', { class: 'r' }, 'Trades'), h('th', { class: 'r' }, 'Réussite'), h('th', { class: 'r' }, 'R moyen'), h('th', { 'aria-hidden': 'true' }), h('th', { class: 'r' }, 'Résultat'))),
      h('tbody', {}, rows.map(r => h('tr', {},
        h('td', { class: 'bd-key' }, r.key),
        h('td', { class: 'r bd-n', 'data-l': r.n > 1 ? 'trades' : 'trade' }, r.n),
        h('td', { class: 'r bd-wr', 'data-l': 'de réussite' }, pct(r.w / r.n, 0)),
        h('td', { class: 'r bd-ar', 'data-l': 'en moyenne' }, rfmt(r.avgR)),
        h('td', { class: 'barcell', 'aria-hidden': 'true' }, h('div', { class: 'dbar' }, h('span', { class: r.net >= 0 ? 'p' : 'n', style: { width: (Math.abs(r.net) / maxAbs * 49).toFixed(1) + '%' } }))),
        h('td', { class: 'r strong bd-res ' + pnlCls(r.net) }, money(r.net, { sign: true }))))))),
    insight);
}

function histCard(list, box) {
  const withR = list.filter(t => finite(t.r));
  const wins = withR.filter(t => t.pnl > 0), losses = withR.filter(t => t.pnl <= 0);
  const smallW = wins.filter(t => t.r < 0.5).length, bigL = losses.filter(t => t.r < -1.1).length;
  const parts = [];
  if (wins.length) parts.push(h('strong', {}, pct(smallW / wins.length, 0)), ' de tes gains font moins de 0,5 R');
  if (losses.length) parts.push(wins.length ? ', et ' : '', h('strong', {}, pct(bigL / losses.length, 0)), ' de tes pertes dépassent −1 R');
  if (parts.length) parts.push('.');
  if (wins.length && losses.length && smallW / wins.length >= 0.4 && bigL / losses.length >= 0.25) parts.push(' Tes gains sont trop petits par rapport à tes pertes.');
  const missing = list.length - withR.length;
  if (missing) parts.push(` (${plural(missing, 'trade')} sans stop non compté${missing > 1 ? 's' : ''}.)`);
  box.tableBox = h('div', {});
  return card({ title: 'Répartition de tes résultats', sub: 'Nombre de trades par tranche de 0,5 R' }, box,
    parts.length ? h('div', { class: 'insight' }, icon('bulb'), h('span', {}, parts)) : null,
    h('details', { class: 'tv' }, h('summary', {}, 'Voir en tableau'), box.tableBox));
}

function renderHist(box, list) {
  box.replaceChildren();
  const rs = list.map(t => t.r).filter(finite);
  if (!rs.length) { box.append(h('p', { class: 'empty' }, 'Ajoute ton stop à chaque trade pour voir cette répartition.')); return; }
  const { lo, hi, counts, step } = histogramBins(rs);
  const W = Math.max(280, Math.floor(box.clientWidth)), H = 200, m = { t: 12, r: 6, b: 28, l: 28 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const nb = counts.length;
  const yt = niceTicks(0, Math.max(1, ...counts), 4, true);
  const slot = iw / nb, bw = Math.min(24, Math.max(4, slot - 6));
  const y = v => m.t + ih - v / yt.hi * ih;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': 'Nombre de trades par tranche de résultat en R' });
  for (const tv of yt.ticks) {
    svg.append(s('line', { class: tv === 0 ? 'axis-line' : 'gridline', x1: m.l, x2: m.l + iw, y1: y(tv), y2: y(tv) }));
    svg.append(s('text', { class: 'tick', x: m.l - 6, y: y(tv) + 4, 'text-anchor': 'end' }, tv));
  }
  const xz = m.l + (0 - lo) / step * slot;
  svg.append(s('line', { class: 'axis-line', x1: xz, x2: xz, y1: m.t, y2: m.t + ih }));
  for (let e = Math.ceil(lo); e <= hi; e++) svg.append(s('text', { class: 'tick', x: m.l + (e - lo) / step * slot, y: H - 8, 'text-anchor': 'middle' }, e === 0 ? '0' : (e > 0 ? '+' : MINUS) + Math.abs(e) + NNBSP + 'R'));
  const rows = [];
  counts.forEach((c, i) => {
    const a = lo + i * step, b = a + step, xb = m.l + i * slot + (slot - bw) / 2;
    const bar = c > 0 ? s('path', { d: barPath(xb, y(c), bw, y(0)), class: b <= 0 ? 'bar-loss' : 'bar-gain' }) : null;
    if (bar) svg.append(bar);
    const label = `De ${rfmt1(a)} à ${rfmt1(b)}`, val = plural(c, 'trade');
    const hit = s('rect', { class: 'hit-bar', x: m.l + i * slot, y: m.t, width: slot, height: ih });
    bindTip(hit, () => tipContent(label, val), () => { if (bar) bar.style.opacity = '.75'; }, () => { if (bar) bar.style.opacity = ''; });
    svg.append(hit);
    rows.push(h('tr', {}, h('td', {}, label), h('td', { class: 'r' }, c)));
  });
  box.append(svg);
  if (box.tableBox) box.tableBox.replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Tranche'), h('th', { class: 'r' }, 'Trades'))), h('tbody', {}, rows)));
}

// ================================================================ IMPORT
function renderImport() {
  const v = $('#view-import'); v.replaceChildren();
  v.append(viewHead('Importer mes trades', 'Récupère ton historique au lieu de tout retaper. Le fichier est lu sur ton appareil, il n’est envoyé nulle part.'));
  if (state.importDraft) { v.append(importPreview(state.importDraft)); return; }
  if (state.csvDraft) { v.append(csvMappingCard(state.csvDraft)); return; }
  v.append(h('div', { class: 'stack' },
    h('div', { class: 'grid-half' },
      card({ title: 'MetaTrader 5', sub: 'Rapport d’historique (Deriv ou autre courtier), au format HTML' },
        h('ol', { class: 'steps' },
          h('li', {}, 'Dans MT5, ouvre l’onglet ', h('b', {}, 'Historique'), ' de la boîte à outils (Ctrl+T) et choisis la période.'),
          h('li', {}, 'Clic droit dans la liste → ', h('b', {}, 'Rapport'), ' → ', h('b', {}, 'HTML'), '.'),
          h('li', {}, 'Dépose le fichier ci-dessous.')),
        h('p', { class: 'asset-info', style: { margin: '0 0 12px' } }, 'Positions fermées, stops, objectifs, commissions, swaps, dépôts et retraits sont repris. Un trade déjà importé n’est pas ajouté deux fois.'),
        dropZone('Dépose ton rapport MT5 (.html)', '.html,.htm')),
      card({ title: 'TradingView ou autre plateforme', sub: 'Fichier CSV d’historique' },
        h('ol', { class: 'steps' },
          h('li', {}, 'Exporte ton historique de trades au format ', h('b', {}, 'CSV'), ' (si ta plateforme le permet).'),
          h('li', {}, 'Dépose le fichier ci-dessous.'),
          h('li', {}, 'Vérifie quelle colonne correspond à quoi, puis importe.')),
        dropZone('Dépose ton fichier CSV', '.csv,.txt'))),
    h('div', { class: 'insight' }, icon('info'), h('span', {}, 'Ta plateforme ne connaît ni ta stratégie, ni ton émotion, ni tes erreurs. Après l’import, le journal te propose de compléter chaque trade : ', h('strong', {}, 'environ 10 secondes par trade'), '.'))));
}

function dropZone(text, accept) {
  const input = h('input', { type: 'file', accept, hidden: true });
  const z = h('label', { class: 'drop' }, icon('file'), h('span', {}, text), h('small', {}, 'ou clique pour choisir un fichier'), input);
  input.addEventListener('change', () => { if (input.files[0]) handleImportFile(input.files[0]); input.value = ''; });
  z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('over'); });
  z.addEventListener('dragleave', () => z.classList.remove('over'));
  z.addEventListener('drop', e => { e.preventDefault(); z.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) handleImportFile(f); });
  return z;
}

async function handleImportFile(file) {
  try {
    if (file.size > 20 * 1024 * 1024) { toast('Fichier trop lourd (20 Mo maximum).'); return; }
    const text = decodeBuffer(await file.arrayBuffer());
    const isHtml = /\.html?$/i.test(file.name) || /<table/i.test(text.slice(0, 20000));
    if (isHtml) {
      const parsed = parseMt5Rows(htmlToRows(text));
      if (!parsed.trades.length && !parsed.moves.length) { toast('Aucun trade trouvé. Vérifie que c’est bien le rapport d’historique MT5 (HTML).'); return; }
      state.importDraft = buildDraft(parsed.trades.map(r => normalizeImported(r, 'mt5')), parsed.moves, file.name);
    } else {
      const csv = parseCsv(text);
      if (!csv.headers.length || !csv.rows.length) { toast('Fichier vide ou illisible.'); return; }
      state.csvDraft = { name: file.name, csv, map: guessMapping(csv.headers), decimalComma: csv.delim === ';', dayFirst: true, profitIsNet: false };
    }
    renderImport();
  } catch (e) {
    console.error(e);
    toast('Lecture impossible : ' + ((e && e.message) || 'fichier non reconnu'));
  }
}

function buildDraft(trades, moves, fileName) {
  const tradeKeys = new Set(state.trades.map(importKey)), moveKeys = new Set(state.moves.map(moveKey));
  const tRows = trades.filter(t => t.date && finite(t.pnl)).map(t => ({ t, dup: tradeKeys.has(importKey(t)) }));
  const mRows = moves.filter(m => m.date).map(m => {
    const mv = { ...m, source: 'mt5' };
    const dup = moveKeys.has(moveKey(mv));
    // Le tout premier dépôt correspond souvent au capital de départ déjà saisi : décoché par défaut
    const likelyCapital = !state.moves.length && mv.type === 'depot' && Math.abs(mv.amount - capital()) < 0.01;
    return { m: mv, dup, checked: !dup && !likelyCapital, likelyCapital };
  });
  return { fileName, tRows, mRows };
}

function importPreview(draft) {
  const fresh = draft.tRows.filter(r => !r.dup), dups = draft.tRows.length - fresh.length;
  const total = sum(fresh.map(r => r.t.pnl));
  const noStop = fresh.filter(r => !(r.t.risk > 0)).length;
  const unknown = [...new Set(fresh.filter(r => !ASSETS[r.t.asset]).map(r => r.t.asset))];
  const countMoves = () => draft.mRows.filter(r => r.checked && !r.dup).length;
  const btn = h('button', { class: 'btn', type: 'button', onclick: () => confirmImport(draft) });
  const updateBtn = () => {
    const nm = countMoves();
    btn.replaceChildren(icon('upload'), `Importer ${plural(fresh.length, 'trade')}${nm ? ` et ${plural(nm, 'mouvement')}` : ''}`);
    btn.disabled = !fresh.length && !nm;
  };
  updateBtn();
  const tradeRows = draft.tRows.slice().reverse().map(({ t, dup }) => h('tr', {},
    h('td', { class: 'c-date' }, `${cap(fDayShort.format(t.date))} ${fTime.format(t.date)}`), h('td', { class: 'asset c-asset' }, t.asset),
    h('td', { class: 'c-dir' }, t.dir > 0 ? 'Achat' : 'Vente'), h('td', { class: 'r c-lots' }, finite(t.lots) ? nfLots.format(t.lots) : '—'),
    h('td', { class: 'r strong c-profit ' + pnlCls(t.pnl) }, money(t.pnl, { dec: 2, sign: true })),
    h('td', { class: 'c-status' }, dup ? h('span', { class: 'pill' }, 'Déjà dans le journal') : h('span', { class: 'pill new' }, 'Nouveau'))));
  const moveRows = draft.mRows.map(r => {
    const cb = h('input', { type: 'checkbox', checked: r.checked && !r.dup, disabled: r.dup, 'aria-label': 'Importer ce mouvement' });
    cb.addEventListener('change', () => { r.checked = cb.checked; updateBtn(); });
    return h('tr', {},
      h('td', { class: 'c-type' }, h('span', { class: 'mv-row-check' }, cb, h('span', { class: 'pill' }, icon(r.m.type === 'depot' ? 'plus' : 'minus'), r.m.type === 'depot' ? 'Dépôt' : 'Retrait'))),
      h('td', { class: 'c-date' }, fDayYear.format(r.m.date)),
      h('td', { class: 'r strong c-amt' }, money(r.m.type === 'depot' ? r.m.amount : -r.m.amount, { sign: true, dec: 2 })),
      h('td', { class: 'mv-note' }, r.dup ? 'Déjà dans le journal' : r.likelyCapital ? 'Semble être ton capital de départ : décoché' : (r.m.note || '—')),
      h('td', { class: 'c-del' }));
  });
  return h('div', { class: 'stack' },
    card({ title: 'Vérifie avant d’importer', sub: `Fichier : ${draft.fileName}` },
      h('div', { class: 'imp-summary' },
        h('span', {}, h('b', {}, plural(fresh.length, 'nouveau trade').replace('nouveau trades', 'nouveaux trades'))),
        dups ? h('span', {}, `${plural(dups, 'trade')} déjà présent${dups > 1 ? 's' : ''} (ignoré${dups > 1 ? 's' : ''})`) : null,
        fresh.length ? h('span', {}, 'Total : ', h('b', { class: pnlCls(total) }, money(total, { sign: true, dec: 2 }))) : null),
      noStop ? h('div', { class: 'warn' }, icon('alert'), h('span', {}, `${plural(noStop, 'trade')} sans stop : le risque et le R ne seront pas calculés pour ${noStop > 1 ? 'eux' : 'lui'}.`)) : null,
      unknown.length ? h('div', { class: 'warn' }, icon('alert'), h('span', {}, `Actif${unknown.length > 1 ? 's' : ''} hors catalogue, importé${unknown.length > 1 ? 's' : ''} quand même : ${unknown.join(', ')}.`)) : null,
      draft.tRows.length ? h('div', { class: 'table-wrap', style: { marginTop: '12px' } }, h('table', { class: 'imp' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Actif'), h('th', {}, 'Sens'), h('th', { class: 'r' }, 'Lots'), h('th', { class: 'r' }, 'Résultat net'), h('th', {}, 'Statut'))),
        h('tbody', {}, tradeRows))) : null,
      draft.mRows.length ? h('div', {}, h('h3', { class: 'form-sec' }, 'Dépôts et retraits trouvés'), h('div', { class: 'table-wrap' }, h('table', { class: 'mv' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Type'), h('th', {}, 'Date'), h('th', { class: 'r' }, 'Montant'), h('th', {}, 'Note'), h('th', {}))),
        h('tbody', {}, moveRows)))) : null,
      h('div', { class: 'imp-actions' }, btn,
        h('button', { class: 'btn secondary', type: 'button', onclick: () => { state.importDraft = null; renderImport(); } }, 'Annuler'))));
}

async function confirmImport(draft) {
  const trades = draft.tRows.filter(r => !r.dup).map(r => ({ ...r.t, id: newId() }));
  const moves = draft.mRows.filter(r => r.checked && !r.dup).map(r => ({ ...r.m, id: newId() }));
  for (const t of trades) state.trades.push(t);
  for (const m of moves) state.moves.push(m);
  state.trades.sort(byDate); state.moves.sort(byDate);
  await persist(async () => { await Stockage.saveTrades(trades); for (const m of moves) await Stockage.saveMove(m); });
  state.importDraft = null;
  Object.assign(state, RESET_FILTERS, { tTodo: trades.length > 0 });
  buildFilters(); updateSidebar();
  go(trades.length ? 'trades' : 'account');
  toast(`Import terminé : ${plural(trades.length, 'trade')}${moves.length ? ` et ${plural(moves.length, 'mouvement')}` : ''}. ${trades.length ? 'Complète la stratégie et l’émotion de chacun.' : ''}`);
}

function csvMappingCard(draft) {
  const { csv } = draft;
  const options = idx => [h('option', { value: '-1' }, '— aucune —'), ...csv.headers.map((hd, i) => h('option', { value: String(i), selected: idx === i }, hd || `Colonne ${i + 1}`))];
  const selects = CSV_FIELDS.map(f => {
    const sel = h('select', { class: 'input', id: 'map-' + f.key }, options(draft.map[f.key]));
    sel.addEventListener('change', () => { draft.map[f.key] = Number(sel.value); });
    return h('div', { class: 'field' }, h('label', { for: 'map-' + f.key }, f.label, f.required ? h('span', { class: 'req', title: 'obligatoire' }, '*') : null), sel);
  });
  const opt = (key, label) => { const c = checkbox('opt-' + key, label, draft[key]); c.input.addEventListener('change', () => { draft[key] = c.input.checked; }); return c.wrap; };
  const sample = csv.rows.slice(0, 3);
  const go2 = () => {
    const missing = CSV_FIELDS.filter(f => f.required && !(draft.map[f.key] >= 0)).map(f => f.label.toLowerCase());
    if (missing.length) { toast('Indique la colonne pour : ' + joinFr(missing) + '.'); return; }
    const { trades, errors } = csvToRaw(csv.rows, draft.map, { decimalComma: draft.decimalComma, dayFirst: draft.dayFirst, profitIsNet: draft.profitIsNet });
    if (!trades.length) { toast('Aucune ligne lisible avec ces réglages. Vérifie les colonnes et le format des nombres.'); return; }
    if (errors.length) toast(`${plural(errors.length, 'ligne')} ignorée${errors.length > 1 ? 's' : ''} (date, actif, sens ou profit illisible).`);
    state.csvDraft = null;
    state.importDraft = buildDraft(trades.map(r => normalizeImported(r, 'csv')), [], draft.name);
    renderImport();
  };
  return card({ title: 'Quelle colonne correspond à quoi ?', sub: `Fichier : ${draft.name} · ${plural(csv.rows.length, 'ligne')}. Le journal a deviné ; corrige si besoin.` },
    h('div', { class: 'map-grid' }, selects),
    h('div', { class: 'map-opts' },
      opt('decimalComma', 'Les nombres utilisent une virgule (ex. 12,5)'),
      opt('dayFirst', 'Les dates sont au format jour/mois (ex. 24/11/2026)'),
      opt('profitIsNet', 'Le profit inclut déjà les commissions et le swap')),
    h('div', { class: 'table-wrap csv-preview' }, h('table', {},
      h('thead', {}, h('tr', {}, csv.headers.map(hd => h('th', {}, hd)))),
      h('tbody', {}, sample.map(r => h('tr', {}, r.map(c => h('td', {}, c))))))),
    h('div', { class: 'imp-actions' },
      h('button', { class: 'btn', type: 'button', onclick: go2 }, 'Continuer', icon('arrowR')),
      h('button', { class: 'btn secondary', type: 'button', onclick: () => { state.csvDraft = null; renderImport(); } }, 'Annuler')));
}

// ================================================================ MON COMPTE
function renderAccount() {
  const v = $('#view-account'); v.replaceChildren();
  v.append(viewHead('Mon compte', 'Capital de départ, dépôts et retraits, stratégies et sauvegarde.',
    state.mode === 'own' ? h('button', { class: 'btn small secondary', type: 'button', onclick: loadDemo }, 'Voir l’exemple') : null));
  v.append(h('div', { class: 'stack' },
    h('div', { class: 'grid-half' }, capitalCard(), summaryCard()),
    movesCard(),
    h('div', { class: 'grid-half' }, strategiesCard(), backupCard())));
}

function capitalCard() {
  if (state.mode === 'demo') {
    return card({ title: 'Capital de départ', sub: 'Tu regardes l’exemple (compte fictif de 10 000 $).' },
      h('p', { class: 'muted' }, 'Rien n’est enregistré dans l’exemple.'),
      h('div', { class: 'form-actions' }, h('button', { class: 'btn', type: 'button', onclick: leaveDemo }, state.hasOwn ? 'Revenir à mon journal' : 'Commencer mon journal')));
  }
  const input = capitalInput('acc-capital', String(capital()).replace('.', ','));
  const submit = async e => {
    e.preventDefault();
    const val = parseAmount(input.value);
    if (!(val > 0)) { input.focus(); toast('Indique un montant supérieur à 0 (par exemple 17).'); return; }
    state.settings.capital = roundTo(val, 2);
    await saveSettings();
    refreshAll();
    toast(`Capital de départ mis à jour : ${money(capital())}.`);
  };
  return card({ title: 'Capital de départ', sub: 'Le montant sur ton compte avant ton premier trade' },
    h('form', { onsubmit: submit, novalidate: true }, moneyField('acc-capital', 'Montant', input),
      h('div', { class: 'form-actions' }, h('button', { class: 'btn', type: 'submit' }, icon('check'), 'Mettre à jour'))),
    h('div', { class: 'insight' }, icon('info'), h('span', {}, 'Il sert à calculer ', h('strong', {}, 'ton solde'), ', ', h('strong', {}, 'ton résultat en %'), ', ', h('strong', {}, 'ton drawdown'), ' et ', h('strong', {}, 'la taille de lot'), ' pour ne risquer que 1 % par trade.')));
}

function summaryCard() {
  const bal = currentBalance(), res = tradingResult(), inv = investedTotal();
  const line = (k, val, cls) => h('div', { class: 'calc-row' }, h('span', { class: 'calc-label' }, k), h('span', { class: 'calc-value' + (cls ? ' ' + cls : '') }, val));
  return card({ title: 'Résumé', sub: state.mode === 'demo' ? 'Exemple (fictif)' : 'Ton compte' },
    line('Capital de départ', money(capital())),
    line('Dépôts', money(sumMoves('depot'), { sign: true })),
    line('Retraits', money(-sumMoves('retrait'))),
    line('Résultat des trades', money(res, { sign: true }), res ? pnlCls(res) : ''),
    line('Solde actuel', money(bal)),
    line('Résultat en % de l’argent versé', pctSigned(inv ? res / inv : 0), res ? pnlCls(res) : ''),
    line('Risquer 1 % par trade', money(0.01 * bal, { dec: 2 })),
    bal > 0 && bal < 1000 ? h('div', { class: 'warn' }, icon('alert'), h('span', {}, `Avec ${money(bal)}, risquer 1 % = ${money(0.01 * bal, { dec: 2 })} par trade. Sur beaucoup d’actifs, même le lot minimum fait risquer plus : le formulaire te le signale à chaque trade.`)) : null);
}

function movesCard() {
  let type = 'depot';
  const amount = capitalInput('mv-amount', ''); amount.placeholder = 'ex. 10';
  const date = h('input', { class: 'input', id: 'mv-date', type: 'date', value: toInputDate(new Date()) });
  const note = h('input', { class: 'input', id: 'mv-note', type: 'text', placeholder: 'ex. Recharge Deriv (facultatif)', autocomplete: 'off' });
  const typeSeg = seg([['depot', 'Dépôt'], ['retrait', 'Retrait']], 'depot', val => { type = val; }, 'Type de mouvement');
  const add = async e => {
    e.preventDefault();
    const val = parseAmount(amount.value), d = date.value ? new Date(date.value + 'T12:00') : null;
    if (!(val > 0)) { amount.focus(); toast('Indique un montant supérieur à 0.'); return; }
    if (!d || isNaN(d)) { date.focus(); toast('Indique la date du mouvement.'); return; }
    if (type === 'retrait' && val > currentBalance() + 1e-9) { amount.focus(); toast(`Retrait impossible : ton solde est de ${money(currentBalance())}.`); return; }
    await addMove({ id: newId(), date: d, type, amount: roundTo(val, 2), note: note.value.trim(), source: 'manuel', ticket: null });
    updateSidebar(); renderAccount(); updateCalc();
    toast(`${type === 'depot' ? 'Dépôt' : 'Retrait'} de ${money(val)} ajouté. Nouveau solde : ${money(currentBalance())}.`);
  };
  const remove = async mv => {
    const ok = await confirmDialog('Supprimer ce mouvement ?', `${mv.type === 'depot' ? 'Dépôt' : 'Retrait'} de ${money(mv.amount, { dec: 2 })} du ${fDayYear.format(mv.date)}.`, { ok: 'Supprimer', danger: true });
    if (!ok) return;
    await removeMove(mv); updateSidebar(); renderAccount(); updateCalc(); toast('Mouvement supprimé.');
  };
  const rows = state.moves.slice().reverse().map(mv => h('tr', {},
    h('td', { class: 'c-date' }, fDayYear.format(mv.date)),
    h('td', { class: 'c-type' }, h('span', { class: 'pill' }, icon(mv.type === 'depot' ? 'plus' : 'minus'), mv.type === 'depot' ? 'Dépôt' : 'Retrait')),
    h('td', { class: 'r strong c-amt' }, money(mv.type === 'depot' ? mv.amount : -mv.amount, { sign: true })),
    h('td', { class: 'mv-note' }, mv.note || '—'),
    h('td', { class: 'r c-del' }, h('button', { class: 'link-btn', type: 'button', 'aria-label': `Supprimer ce ${mv.type === 'depot' ? 'dépôt' : 'retrait'}`, onclick: () => remove(mv) }, 'Supprimer'))));
  return card({ title: 'Dépôts et retraits', sub: 'L’argent que tu ajoutes ou retires du compte : il change ton solde, pas ton résultat de trading.' },
    h('form', { class: 'mv-form', onsubmit: add, novalidate: true },
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Type'), typeSeg),
      moneyField('mv-amount', 'Montant', amount),
      h('div', { class: 'field' }, h('label', { for: 'mv-date' }, 'Date'), date),
      h('div', { class: 'field' }, h('label', { for: 'mv-note' }, 'Note'), note),
      h('div', { class: 'field' }, h('button', { class: 'btn', type: 'submit' }, icon('plus'), 'Ajouter'))),
    state.moves.length
      ? h('div', { class: 'table-wrap' }, h('table', { class: 'mv' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Type'), h('th', { class: 'r' }, 'Montant'), h('th', {}, 'Note'), h('th', {}, h('span', { class: 'sr-only' }, 'Action')))),
          h('tbody', {}, rows)))
      : h('p', { class: 'empty' }, 'Aucun dépôt ni retrait pour l’instant.'),
    h('p', { class: 'footnote' }, 'Les dépôts et retraits présents dans ton rapport MT5 sont repris automatiquement à l’import.'));
}

function strategiesCard() {
  const list = state.settings ? state.settings.strategies : [];
  const input = h('input', { class: 'input', type: 'text', placeholder: 'Nouvelle stratégie', 'aria-label': 'Nom de la nouvelle stratégie', maxlength: 40 });
  const persistList = async (next, msg) => { state.settings.strategies = next; await saveSettings(); fillStrategySelect(); renderAccount(); toast(msg); };
  const add = async e => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    if (list.some(n => n.toLowerCase() === name.toLowerCase())) { toast('Cette stratégie existe déjà.'); return; }
    await persistList([...list, name], `Stratégie « ${name} » ajoutée.`);
  };
  return card({ title: 'Mes stratégies', sub: 'La liste proposée quand tu notes un trade' },
    h('div', { class: 'strat-list' }, list.map(n => h('span', { class: 'strat-chip' }, n,
      h('button', { type: 'button', 'aria-label': `Retirer ${n}`, onclick: () => persistList(list.filter(x => x !== n), `« ${n} » retirée (tes trades existants la gardent).`) }, icon('close'))))),
    h('form', { class: 'inline-form', onsubmit: add }, input, h('button', { class: 'btn', type: 'submit' }, icon('plus'), 'Ajouter')));
}

function backupCard() {
  const demo = state.mode === 'demo';
  const last = state.settings && state.settings.lastBackup ? fDayYear.format(new Date(state.settings.lastBackup)) : 'jamais';
  return card({ title: 'Sauvegarde', sub: 'Tes données sont dans ce navigateur : si tu le vides, elles disparaissent.' },
    h('div', { class: 'stack-sm' },
      h('p', { class: 'muted-small' }, demo ? 'Indisponible dans l’exemple.' : `Dernière sauvegarde téléchargée : ${last}. Garde ce fichier en lieu sûr (cloud, clé USB…) : il permet aussi de passer sur un autre appareil.`),
      h('div', { class: 'backup-row' },
        h('button', { class: 'btn', type: 'button', disabled: demo || !storageOk, onclick: downloadBackup }, icon('download'), 'Télécharger une sauvegarde'),
        h('button', { class: 'btn secondary', type: 'button', disabled: !storageOk, onclick: restoreFlow }, icon('upload'), 'Restaurer')),
      h('button', { class: 'link-btn', type: 'button', disabled: demo, style: { justifySelf: 'start', color: 'var(--loss-ink)' }, onclick: resetFlow }, 'Effacer toutes mes données')));
}

async function downloadBackup() {
  try {
    const data = await Stockage.exportBackup();
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: `journal-trading-sauvegarde-${toInputDate(new Date())}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    state.settings.lastBackup = new Date().toISOString();
    await saveSettings(); renderAccount();
    toast('Sauvegarde téléchargée.');
  } catch (e) { console.error(e); toast('Sauvegarde impossible : ' + ((e && e.message) || 'erreur')); }
}

function restoreFlow() {
  const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  input.addEventListener('change', async () => {
    const file = input.files[0]; input.remove();
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || data.app !== 'journal-trading') throw new Error('Ce fichier n’est pas une sauvegarde du journal.');
      const n = Array.isArray(data.trades) ? data.trades.length : 0;
      const ok = await confirmDialog('Restaurer cette sauvegarde ?', `Elle contient ${plural(n, 'trade')}. Tout ce qui est actuellement sur cet appareil sera remplacé.`, { ok: 'Restaurer', danger: true });
      if (!ok) return;
      await Stockage.importBackup(data);
      enterOwn(await Stockage.loadAll());
      state.hasOwn = true;
      go('dashboard');
      toast(`Sauvegarde restaurée : ${plural(state.trades.length, 'trade')}.`);
    } catch (e) { console.error(e); toast('Restauration impossible : ' + ((e && e.message) || 'fichier illisible')); }
  });
  document.body.append(input); input.click();
}

async function resetFlow() {
  const ok = await confirmDialog('Effacer toutes tes données ?', `Tes ${plural(state.trades.length, 'trade')}, tes dépôts, tes réglages et tes captures seront supprimés de cet appareil. Pense à télécharger une sauvegarde avant.`, { ok: 'Tout effacer', danger: true });
  if (!ok) return;
  await persist(() => Stockage.resetAll());
  state.hasOwn = false;
  enterOwn({ trades: [], moves: [], settings: null });
  go('dashboard');
  openWelcome();
}

// ================================================================ FENÊTRES
let modalOnClose = null;
function openModal(content, { dismissable = true, onClose } = {}) {
  const back = $('#modal');
  back.replaceChildren(content);
  back.hidden = false; $('.app').inert = true;
  modalOnClose = onClose || null;
  back.onkeydown = e => { if (e.key === 'Escape' && dismissable) closeModal(); };
  back.onclick = e => { if (e.target === back && dismissable) closeModal(); };
  setTimeout(() => { const f = back.querySelector('input, button'); if (f) f.focus(); }, 50);
}
function closeModal() {
  const back = $('#modal');
  if (back.hidden) return;
  back.hidden = true; back.replaceChildren(); $('.app').inert = false;
  const cb = modalOnClose; modalOnClose = null;
  if (cb) cb();
}
function confirmDialog(title, text, { ok = 'Confirmer', danger = false } = {}) {
  return new Promise(resolve => {
    let answered = false;
    const done = v => { answered = true; closeModal(); resolve(v); };
    openModal(h('div', { class: 'modal', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'c-title' },
      h('h2', { id: 'c-title' }, title), h('p', {}, text),
      h('div', { class: 'modal-actions' },
        h('button', { class: 'btn' + (danger ? ' danger' : ''), type: 'button', onclick: () => done(true) }, ok),
        h('button', { class: 'btn secondary', type: 'button', onclick: () => done(false) }, 'Annuler'))),
    { onClose: () => { if (!answered) resolve(false); } });
  });
}
// Première ouverture : capital de départ
function openWelcome() {
  const input = capitalInput('w-capital', '');
  const start = async e => {
    e.preventDefault();
    const val = parseAmount(input.value);
    if (!(val > 0)) { input.focus(); toast('Indique un montant supérieur à 0 (par exemple 17).'); return; }
    closeModal(); await startJournal(val);
  };
  openModal(h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'w-title' },
    h('div', { class: 'brand-mark' }, icon('candles')),
    h('h2', { id: 'w-title' }, 'Bienvenue dans ton journal'),
    h('p', {}, 'Pour commencer, indique ton capital de départ : le montant sur ton compte avant ton premier trade. Il sert à calculer ton solde, ton résultat en %, ton drawdown et la taille de lot conseillée.'),
    h('form', { onsubmit: start, novalidate: true },
      h('div', { style: { marginTop: '16px' } }, moneyField('w-capital', 'Capital de départ', input)),
      h('div', { class: 'modal-actions' },
        h('button', { class: 'btn', type: 'submit' }, icon('check'), 'Commencer mon journal'),
        h('button', { class: 'btn secondary', type: 'button', onclick: () => { closeModal(); loadDemo(); } }, 'Voir d’abord un exemple'))),
    h('p', { class: 'note' }, 'Tes données restent sur cet appareil. Déjà une sauvegarde ? ',
      h('button', { class: 'link-btn', type: 'button', onclick: () => { closeModal(); restoreFlow(); } }, 'La restaurer'))),
  { dismissable: false });
}

// ================================================================ NAVIGATION, FILTRES, THÈME
function buildFilters() {
  const months = monthsList();
  if (state.period !== 'all' && !months.includes(state.period)) state.period = 'all';
  const per = seg([['all', 'Tout'], ...months.slice(-12).map(k => [k, cap(fMonthShort.format(monthDate(k))) + (monthDate(k).getFullYear() !== new Date().getFullYear() ? ' ' + String(monthDate(k).getFullYear()).slice(2) : '')])], state.period, val => { state.period = val; if (val !== 'all') state.calMonth = val; renderActive(); }, 'Période');
  const mar = seg([['all', 'Tous'], ...MARKETS.map(m => [m, m])], state.market, val => { state.market = val; renderActive(); }, 'Marché');
  $('#filters').replaceChildren(h('div', { class: 'filter' }, h('span', { class: 'filter-label' }, 'Période'), per), h('div', { class: 'filter' }, h('span', { class: 'filter-label' }, 'Marché'), mar));
}
function updateSidebar() {
  const pnl = tradingResult(), inv = investedTotal();
  $('#side-balance').textContent = money(currentBalance());
  $('#side-sub').textContent = `Trading : ${money(pnl, { sign: true })} (${pctSigned(inv ? pnl / inv : 0)})`;
  $('#side-capital').textContent = `Capital + dépôts : ${money(inv)} · gérer`;
  $('#m-balance').textContent = `Solde ${money(currentBalance())} · trading ${money(pnl, { sign: true })}`;
}
function updateBanner() {
  const b = $('#banner'), cta = $('#banner-cta');
  const setText = (long, short) => $('#banner-text').replaceChildren(h('span', { class: 'bt-long' }, long), h('span', { class: 'bt-short' }, short));
  if (state.mode === 'demo') {
    b.hidden = false; b.classList.remove('warn');
    setText('Exemple : données fictives (compte de 10 000 $). Rien n’est enregistré.', 'Exemple · données fictives');
    cta.hidden = false; cta.textContent = state.hasOwn ? 'Revenir à mon journal →' : 'Commencer mon journal →'; cta.onclick = leaveDemo;
  } else if (!storageOk) {
    b.hidden = false; b.classList.add('warn');
    setText('Ce navigateur bloque l’enregistrement (navigation privée ?) : tes données seront perdues à la fermeture de la page.', 'Enregistrement impossible dans ce navigateur');
    cta.hidden = true;
  } else b.hidden = true;
}
function renderActive() {
  if (state.view === 'dashboard') renderDashboard();
  else if (state.view === 'trades') renderTrades();
  else if (state.view === 'analysis') renderAnalysis();
  else if (state.view === 'new') { updateAssetInfo(); updateCalc(); }
  else if (state.view === 'import') renderImport();
  else if (state.view === 'account') renderAccount();
}
function go(view, opts = {}) {
  // Quitter le formulaire en cours de modification = abandonner la modification
  if (view === 'new' && !opts.keepForm && state.editingId) resetForm();
  if (view !== 'new' && state.editingId && state.view === 'new') resetForm();
  closeDrawer();
  state.view = view;
  document.querySelectorAll('.nav-btn').forEach(b => { if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  document.querySelectorAll('.view').forEach(sec => sec.classList.toggle('active', sec.id === 'view-' + view));
  $('#filters').hidden = view === 'new' || view === 'import' || view === 'account';
  hideAllTips(); window.scrollTo(0, 0); renderActive();
}
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 4500); }
function setTheme(th) {
  document.documentElement.dataset.theme = th;
  try { localStorage.setItem('jt-theme', th); } catch (e) { /* stockage indisponible : on ignore */ }
  $('#theme-btn').replaceChildren(icon(th === 'dark' ? 'sun' : 'moon'), th === 'dark' ? 'Mode clair' : 'Mode sombre');
  const tm = $('#theme-btn-m');
  tm.replaceChildren(icon(th === 'dark' ? 'sun' : 'moon'));
  tm.setAttribute('aria-label', th === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre');
}
const toggleTheme = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

// ================================================================ DÉMARRAGE
async function boot() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  document.querySelectorAll('[data-icon]').forEach(el => el.replaceWith(icon(el.dataset.icon)));
  $('#brand-mark').append(icon('candles'));
  $('#brand-mark-m').append(icon('candles'));
  document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => (b.dataset.view === 'new' ? openForm(null) : go(b.dataset.view))));
  $('#theme-btn').addEventListener('click', toggleTheme);
  $('#theme-btn-m').addEventListener('click', toggleTheme);
  $('#side-capital').addEventListener('click', () => go('account'));
  $('#drawer-back').addEventListener('click', closeDrawer);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { hideAllTips(); closeDrawer(); } });
  document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') hideAllTips(); });
  window.addEventListener('scroll', hideAllTips, { passive: true });
  let resizeTimer;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (state.view === 'dashboard' || state.view === 'analysis') renderActive(); }, 150); });
  let savedTheme = 'dark';
  try { savedTheme = localStorage.getItem('jt-theme') || 'dark'; } catch (e) { /* idem */ }
  setTheme(savedTheme);

  storageOk = await Stockage.init();
  let data = { trades: [], moves: [], settings: null };
  if (storageOk) { try { data = await Stockage.loadAll(); } catch (e) { console.error(e); storageOk = false; } }
  buildForm();
  enterOwn(data);
  go('dashboard');
  if (!state.hasOwn) openWelcome();
}
boot();
