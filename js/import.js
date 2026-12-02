'use strict';
/* ==========================================================================
   IMPORT — lecture des rapports MT5 (HTML) et des fichiers CSV
   (TradingView ou autre plateforme). Tout se passe dans le navigateur :
   le fichier n'est envoyé nulle part.
   Les fonctions de lecture sont pures et testées par tests/tests.js.
   ========================================================================== */

// Les rapports MT5 sont enregistrés en UTF-16 ; les CSV le plus souvent en UTF-8
function decodeBuffer(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf);
  if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(buf);
  let zeros = 0;
  for (let i = 0; i < Math.min(b.length, 400); i++) if (b[i] === 0) zeros++;
  if (zeros > 100) return new TextDecoder(b[0] === 0 ? 'utf-16be' : 'utf-16le').decode(buf);
  return new TextDecoder('utf-8').decode(buf);
}

// « 1 234.56 », « -12,5 », « 1,234.00 », « 1.234,56 » (decimalComma = virgule décimale)
function parseNumber(str, decimalComma = false) {
  if (str == null) return NaN;
  let s = String(str).trim().replace(/[\s  ']/g, '').replace(/[−–]/g, '-').replace(/[$€£]|USD|EUR/gi, '');
  if (!s || s === '-') return NaN;
  if (decimalComma) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.includes(',') && !s.includes('.') && /,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/,/g, '');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
  return Number(s);
}

// Date MT5 : « 2026.11.30 22:47:12 »
const MT5_DATE = /^(\d{4})\.(\d{2})\.(\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?$/;
function parseMt5Date(s) {
  const m = MT5_DATE.exec(String(s).trim());
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : null;
}

// Date de CSV : ISO, jj/mm/aaaa, mm/dd/yyyy AM/PM, horodatage Unix…
function parseFlexibleDate(s, dayFirst = true) {
  const str = String(s || '').trim();
  if (!str) return null;
  if (/^\d{10}$/.test(str)) return new Date(+str * 1000);
  if (/^\d{13}$/.test(str)) return new Date(+str);
  let m = /^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(str);
  if (m) {
    if (/T.*(Z|[+-]\d{2}:?\d{2})$/.test(str)) { const d = new Date(str); if (!isNaN(d)) return d; }
    return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  }
  m = /^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2,4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i.exec(str);
  if (m) {
    const a = +m[1], b = +m[2];
    let y = +m[3]; if (y < 100) y += 2000;
    let day, mon;
    if (a > 12) { day = a; mon = b; } else if (b > 12) { mon = a; day = b; } else if (dayFirst) { day = a; mon = b; } else { mon = a; day = b; }
    let hh = +(m[4] || 0);
    if (m[7]) { const pm = m[7].toUpperCase() === 'PM'; if (pm && hh < 12) hh += 12; if (!pm && hh === 12) hh = 0; }
    return new Date(y, mon - 1, day, hh, +(m[5] || 0), +(m[6] || 0));
  }
  const d = new Date(str);
  return isNaN(d) ? null : d;
}

const sideOf = v => { const s = String(v || '').trim().toLowerCase(); return /^(buy|long|achat|acheter|b)\b/.test(s) ? 1 : /^(sell|short|vente|vendre|s)\b/.test(s) ? -1 : 0; };
const decimalsOf = s => { const m = /[.,](\d+)$/.exec(String(s || '').trim()); return m ? Math.min(5, m[1].length) : 2; };

// ---------------------------------------------------------------- MT5 (HTML)
// Transforme le HTML en lignes de cellules (texte uniquement, aucun script exécuté)
function htmlToRows(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return [...doc.querySelectorAll('tr')].map(tr => [...tr.cells].map(td => td.textContent.replace(/\s+/g, ' ').trim()));
}

const BUY_RE = /^(buy|achat)$/i, SELL_RE = /^(sell|vente)$/i, BALANCE_RE = /^(balance|solde)$/i;

// Lit les positions fermées (deux dates par ligne) et les dépôts/retraits (opérations « balance »).
// Le repérage se fait sur la forme des lignes, pas sur les titres : il marche quelle que soit la langue de MT5.
function parseMt5Rows(rows) {
  const trades = [], moves = [], seen = new Set();
  for (const cells of rows) {
    const dts = cells.map((c, i) => (MT5_DATE.test(c) ? i : -1)).filter(i => i >= 0);
    if (dts.length === 2) {
      const [i1, i2] = dts;
      const mid = cells.slice(i1 + 1, i2).filter(c => c !== '');
      if (mid.length < 5 || !/^\d+$/.test(mid[0])) continue;
      const dir = BUY_RE.test(mid[2]) ? 1 : SELL_RE.test(mid[2]) ? -1 : 0;
      if (!dir) continue;
      const nums = mid.slice(3).map(c => parseNumber(c));
      if (nums.some(v => !Number.isFinite(v))) continue;               // ex. ordres « 0.1 / 0.1 »
      const after = cells.slice(i2 + 1).filter(c => c !== '').map(c => parseNumber(c));
      if (after.length < 2 || !after.every(Number.isFinite)) continue; // ordres : « filled » au lieu d'un prix
      const [lots, entry, ...levels] = nums;
      let stop = null, target = null;
      if (levels.length >= 2) { stop = levels[0] || null; target = levels[1] || null; }
      else if (levels.length === 1 && levels[0]) {
        const v = levels[0];
        if ((dir === 1 && v < entry) || (dir === -1 && v > entry)) stop = v; else target = v;
      }
      if (seen.has(mid[0])) continue;
      seen.add(mid[0]);
      trades.push({
        ticket: mid[0], symbol: mid[1], dir, lots, entry, stop, target, exit: after[0],
        date: parseMt5Date(cells[i1]), closeDate: parseMt5Date(cells[i2]),
        commission: after.length >= 4 ? after[after.length - 3] : 0, swap: after.length >= 3 ? after[after.length - 2] : 0,
        profit: after[after.length - 1], digits: decimalsOf(cells.slice(i1 + 1, i2).filter(c => c !== '')[4]),
      });
    } else if (dts.length === 1) {
      const rest = cells.slice(dts[0] + 1).filter(c => c !== '');
      const typeIdx = rest.findIndex(c => BALANCE_RE.test(c));
      if (typeIdx < 0 || !/^\d+$/.test(rest[0]) || seen.has('b' + rest[0])) continue;
      const after = rest.slice(typeIdx + 1);
      const nums = after.map(c => parseNumber(c)).filter(Number.isFinite);
      if (!nums.length) continue;
      const amount = nums.length >= 2 ? nums[nums.length - 2] : nums[0];
      if (!amount) continue;
      seen.add('b' + rest[0]);
      const comment = after.filter(c => !Number.isFinite(parseNumber(c))).join(' ');
      moves.push({ ticket: rest[0], date: parseMt5Date(cells[dts[0]]), type: amount > 0 ? 'depot' : 'retrait', amount: Math.abs(amount), note: comment || 'Importé depuis MT5' });
    }
  }
  return { trades, moves };
}

// ------------------------------------------------------------------ CSV
function parseCsv(text) {
  text = String(text).replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/).find(l => l.trim()) || '';
  const counts = { ',': 0, ';': 0, '\t': 0 };
  for (const ch of firstLine) if (ch in counts) counts[ch]++;
  const delim = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const clean = rows.filter(r => r.some(c => c.trim() !== ''));
  const headers = (clean.shift() || []).map(x => x.trim());
  return { delim, headers, rows: clean.map(r => r.map(c => c.trim())) };
}

// Colonnes attendues, avec les mots qui permettent de les reconnaître automatiquement
const CSV_FIELDS = [
  { key: 'date', label: 'Date et heure d’ouverture', required: true, words: ['open time', 'opening time', 'entry time', 'open date', 'date d\'ouverture', 'time', 'date', 'heure', 'opened'] },
  { key: 'closeDate', label: 'Date et heure de fermeture', words: ['close time', 'closing time', 'exit time', 'close date', 'date de fermeture', 'closed'] },
  { key: 'symbol', label: 'Actif (symbole)', required: true, words: ['symbol', 'symbole', 'instrument', 'ticker', 'actif', 'asset', 'pair', 'market'] },
  { key: 'side', label: 'Sens (achat / vente)', required: true, words: ['side', 'direction', 'sens', 'type', 'action'] },
  { key: 'lots', label: 'Taille (lots ou quantité)', words: ['volume', 'lots', 'lot', 'qty', 'quantity', 'size', 'taille', 'quantité'] },
  { key: 'entry', label: 'Prix d’entrée', words: ['open price', 'entry price', 'avg fill price', 'fill price', 'prix d\'entrée', 'prix d\'ouverture', 'price', 'prix'] },
  { key: 'exit', label: 'Prix de sortie', words: ['close price', 'exit price', 'closing price', 'prix de sortie', 'prix de clôture'] },
  { key: 'stop', label: 'Stop loss', words: ['s/l', 'sl', 'stop loss', 'stop'] },
  { key: 'target', label: 'Take profit', words: ['t/p', 'tp', 'take profit', 'objectif'] },
  { key: 'profit', label: 'Profit (résultat)', required: true, words: ['profit', 'net profit', 'p&l', 'pnl', 'realized p&l', 'résultat', 'gain'] },
  { key: 'commission', label: 'Commission / frais', words: ['commission', 'fees', 'fee', 'frais'] },
  { key: 'swap', label: 'Swap', words: ['swap'] },
  { key: 'ticket', label: 'N° de ticket ou d’ordre', words: ['ticket', 'position', 'order id', 'trade id', 'id', 'order', 'n°'] },
];

function guessMapping(headers) {
  const norm = s => String(s).toLowerCase().replace(/[_-]/g, ' ').replace(/\s+/g, ' ').trim();
  const used = new Set(), map = {};
  for (const f of CSV_FIELDS) {
    let best = -1, bestScore = 0;
    headers.forEach((hd, i) => {
      if (used.has(i)) return;
      const n = norm(hd);
      f.words.forEach((w, wi) => {
        const score = n === w ? 200 - wi : (n.startsWith(w + ' ') || n.endsWith(' ' + w) || n.includes(' ' + w + ' ')) ? 100 - wi : 0;
        if (score > bestScore) { bestScore = score; best = i; }
      });
    });
    if (best >= 0) { map[f.key] = best; used.add(best); }
  }
  return map;
}

// Lignes CSV → trades bruts (même forme que ceux de MT5)
function csvToRaw(rows, map, opts = {}) {
  const { decimalComma = false, dayFirst = true, profitIsNet = false } = opts;
  const get = (r, k) => (map[k] === undefined || map[k] < 0 ? '' : r[map[k]] ?? '');
  const num = (r, k) => parseNumber(get(r, k), decimalComma);
  // Commission positive = un coût (on la retire) ; négative = déjà retirée du solde (on l'ajoute)
  const commSigns = rows.map(r => num(r, 'commission')).filter(Number.isFinite);
  const commIsPositiveCost = commSigns.length > 0 && commSigns.every(v => v >= 0);
  const out = [], errors = [];
  rows.forEach((r, idx) => {
    const date = parseFlexibleDate(get(r, 'date'), dayFirst);
    const symbol = get(r, 'symbol');
    const dir = sideOf(get(r, 'side'));
    const profit = num(r, 'profit');
    if (!date || !symbol || !dir || !Number.isFinite(profit)) { errors.push(idx + 2); return; }
    const c = num(r, 'commission');
    const commission = Number.isFinite(c) ? (commIsPositiveCost ? -Math.abs(c) : c) : 0;
    const s = num(r, 'swap');
    out.push({
      ticket: get(r, 'ticket') || null, symbol, dir, date, closeDate: parseFlexibleDate(get(r, 'closeDate'), dayFirst),
      lots: num(r, 'lots'), entry: num(r, 'entry'), exit: num(r, 'exit'),
      stop: num(r, 'stop') || null, target: num(r, 'target') || null,
      commission: profitIsNet ? 0 : commission, swap: profitIsNet ? 0 : (Number.isFinite(s) ? s : 0),
      profit, digits: decimalsOf(get(r, 'entry')),
    });
  });
  return { trades: out, errors };
}

// Trade brut (MT5 ou CSV) → trade du journal (sans identifiant : l'application l'ajoute)
function normalizeImported(raw, source) {
  const name = findAsset(raw.symbol);
  const spec = name ? ASSETS[name] : customSpec(guessMarket(raw.symbol), 1, raw.digits);
  const fin = v => typeof v === 'number' && Number.isFinite(v);
  const lots = fin(raw.lots) && raw.lots > 0 ? raw.lots : null;
  // Valeur réelle du point déduite du trade lui-même (plus précise que le catalogue)
  const move = fin(raw.exit) && fin(raw.entry) ? (raw.exit - raw.entry) * raw.dir : NaN;
  const implied = lots && move ? raw.profit / (move * lots) : NaN;
  const pv = fin(implied) && implied > 0 ? implied : (fin(raw.entry) ? spec.pv(raw.entry) : NaN);
  const stopDist = fin(raw.entry) && fin(raw.stop) ? Math.abs(raw.entry - raw.stop) : NaN;
  const risk = stopDist > 0 && lots && fin(pv) ? stopDist * lots * pv : null;
  const pnl = raw.profit + (raw.commission || 0) + (raw.swap || 0);
  return {
    date: raw.date, closeDate: raw.closeDate || null, asset: name || raw.symbol, market: spec.market, digits: name ? spec.digits : (raw.digits || 2),
    dir: raw.dir, entry: fin(raw.entry) ? raw.entry : null, stop: raw.stop || null, target: raw.target || null, exit: fin(raw.exit) ? raw.exit : null,
    lots, fees: roundTo(-((raw.commission || 0) + (raw.swap || 0)), 2), pnl: roundTo(pnl, 2), pnlOverride: roundTo(pnl, 2),
    risk, plannedRisk: risk, r: risk > 0 ? pnl / risk : null,
    targetR: stopDist > 0 && fin(raw.target) ? Math.abs(raw.target - raw.entry) / stopDist : null,
    pointValue: fin(pv) ? pv : null,
    duration: raw.closeDate && raw.date ? Math.max(0, Math.round((raw.closeDate - raw.date) / 60000)) : null,
    strategy: null, emotion: null, planRespected: null, session: sessionOf(raw.date),
    flags: { stopMoved: false, earlyExit: false, horsPlan: false, oversize: false },
    note: '', imageId: null, source, ticket: raw.ticket || null,
  };
}

// Clé pour reconnaître un trade déjà présent dans le journal
const importKey = t => (t.ticket ? `${t.source}:${t.ticket}` : `${t.date.getTime()}|${t.asset}|${Number(t.pnl).toFixed(2)}`);
const moveKey = m => (m.ticket ? `mt5:${m.ticket}` : `${m.date.getTime()}|${m.type}|${Number(m.amount).toFixed(2)}`);
