'use strict';
/* ==========================================================================
   CALCULS — fonctions pures (aucun accès à la page) : résultats, statistiques,
   analyse des erreurs. Testées par tests/tests.js.
   ========================================================================== */

const roundTo = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
const sum = a => a.reduce((s, x) => s + x, 0);
const mkey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const finite = v => typeof v === 'number' && Number.isFinite(v);
// Session de marché d'après l'heure du trade (approximation : 0-8 h Asie, 8-14 h Londres, 14-24 h New York)
const sessionOf = date => { const hr = date.getHours(); return hr < 8 ? 'Asie' : hr < 14 ? 'Londres' : 'New York'; };
const isIncomplete = t => !t.strategy || !t.emotion;

// Résultat, risque et R d'un trade à partir des prix saisis.
// pnlOverride = résultat réel (ex. lu dans MT5) : il remplace le calcul s'il est renseigné.
function tradeNumbers({ spec, dir, entry, stop, target, exit, lots, fees, pnlOverride }) {
  const pv = finite(entry) ? spec.pv(entry) : NaN;
  const stopDist = finite(entry) && finite(stop) ? Math.abs(entry - stop) : NaN;
  const risk = stopDist > 0 && lots > 0 ? stopDist * lots * pv : null;
  const gross = finite(exit) && finite(entry) && lots > 0 ? (exit - entry) * dir * lots * pv : NaN;
  const pnl = finite(pnlOverride) ? pnlOverride : finite(gross) ? gross - (fees || 0) : NaN;
  const r = risk > 0 && finite(pnl) ? pnl / risk : null;
  const targetR = stopDist > 0 && finite(target) ? Math.abs(target - entry) / stopDist : null;
  return { pv, stopDist, risk, gross, pnl, r, targetR };
}

// Statistiques d'une liste de trades. moves = dépôts/retraits (servent à la base du drawdown en %).
function computeStats(list, moves = [], capital = 0) {
  const n = list.length;
  let gw = 0, gl = 0, w = 0, l = 0, fees = 0;
  for (const t of list) { if (t.pnl > 0) { gw += t.pnl; w++; } else { gl -= t.pnl; l++; } fees += t.fees || 0; }
  const withR = list.filter(t => finite(t.r));
  const avgWin = w ? gw / w : 0, avgLoss = l ? gl / l : 0;
  const netMovesUntil = d => moves.reduce((acc, m) => acc + (m.date <= d ? (m.type === 'depot' ? m.amount : -m.amount) : 0), 0);
  let cum = 0, peak = 0, peakDate = n ? new Date(list[0].date.getTime() - 1) : null;
  let maxDD = 0, ddBase = capital, cur = 0, best = 0, curStart = null, bestRange = null;
  for (const t of list) {
    cum += t.pnl; if (cum > peak) { peak = cum; peakDate = t.date; }
    if (peak - cum > maxDD) { maxDD = peak - cum; ddBase = capital + netMovesUntil(peakDate) + peak; }
    if (t.pnl <= 0) { if (!cur) curStart = t; cur++; if (cur > best) { best = cur; bestRange = [curStart, t]; } } else cur = 0;
  }
  return {
    n, wins: w, losses: l, grossWin: gw, grossLoss: gl, net: gw - gl, avgWin, avgLoss,
    winRate: n ? w / n : 0, expectancy: n ? (gw - gl) / n : 0,
    avgR: withR.length ? sum(withR.map(t => t.r)) / withR.length : null, nR: withR.length,
    pf: gl > 0 ? gw / gl : (gw > 0 ? Infinity : 0),
    breakeven: (avgWin + avgLoss) > 0 ? avgLoss / (avgWin + avgLoss) : 0,
    maxDD, maxDDpct: ddBase > 0 ? maxDD / ddBase : 0, streak: best, streakRange: bestRange, fees,
  };
}

// « Et si tu avais suivi ton plan ? » : sans trades hors plan, stop déplacé limité à −1 R, taille normale.
function planAdherence(list) {
  let real = 0, plan = 0, excluded = 0;
  for (const t of list) {
    real += t.pnl;
    if (t.flags && t.flags.horsPlan) { excluded++; continue; }
    let p = t.pnl;
    if (t.flags && t.flags.oversize && t.risk > 0 && t.plannedRisk > 0) p = p * (t.plannedRisk / t.risk);
    if (t.flags && t.flags.stopMoved && t.plannedRisk > 0) p = Math.max(p, -t.plannedRisk - (t.fees || 0));
    plan += p;
  }
  return { real, plan, excluded };
}

// Regroupe les trades par catégorie (stratégie, émotion, marché…)
function breakdown(list, keyFn, order) {
  const m = new Map();
  for (const t of list) {
    const k = keyFn(t);
    const o = m.get(k) || { key: k, n: 0, w: 0, net: 0, rs: 0, nr: 0 };
    o.n++; if (t.pnl > 0) o.w++; o.net += t.pnl;
    if (finite(t.r)) { o.rs += t.r; o.nr++; }
    m.set(k, o);
  }
  const rows = [...m.values()].map(o => ({ ...o, avgR: o.nr ? o.rs / o.nr : null }));
  if (order) rows.sort((a, b) => (order.indexOf(a.key) + 1 || 99) - (order.indexOf(b.key) + 1 || 99));
  else rows.sort((a, b) => b.net - a.net);
  return rows;
}

// Ce que coûtent les erreurs cochées
function mistakesSummary(list) {
  const by = k => list.filter(t => t.flags && t.flags[k]);
  const sm = by('stopMoved'), hp = by('horsPlan'), ov = by('oversize');
  const ee = by('earlyExit').filter(t => finite(t.targetR) && finite(t.r));
  const rows = [
    { key: 'stopMoved', title: 'Stop déplacé', n: sm.length, cost: sum(sm.map(t => t.risk > 0 ? Math.min(0, t.pnl + t.risk) : Math.min(0, t.pnl))), desc: 'Perte en plus de ce que tu avais prévu de risquer (au-delà de −1 R).' },
    { key: 'horsPlan', title: 'Trades hors plan', tag: 'FOMO, revanche', n: hp.length, cost: sum(hp.map(t => t.pnl)), desc: 'Résultat total des trades pris sans vrai setup.' },
    { key: 'oversize', title: 'Lot trop gros', n: ov.length, cost: sum(ov.map(t => (t.pnl < 0 && t.risk > 0 && t.plannedRisk > 0) ? t.pnl * (1 - t.plannedRisk / t.risk) : 0)), desc: 'Perte en plus parce que la taille était plus grosse que d’habitude.' },
  ].filter(r => r.n > 0).sort((a, b) => a.cost - b.cost);
  const early = ee.length ? { n: ee.length, avgReal: sum(ee.map(t => t.r)) / ee.length, avgTarget: sum(ee.map(t => t.targetR)) / ee.length } : null;
  return { rows, early };
}

// Histogramme des résultats en R (tranches de 0,5 R)
function histogramBins(rs, step = 0.5) {
  if (!rs.length) return { lo: -1, hi: 1, counts: [], step };
  const lo = Math.min(Math.floor(Math.min(...rs) / step) * step, -1), hi = Math.max(Math.ceil(Math.max(...rs) / step) * step, 1);
  const nb = Math.max(1, Math.round((hi - lo) / step)), counts = new Array(nb).fill(0);
  for (const r of rs) counts[Math.min(nb - 1, Math.max(0, Math.floor((r - lo) / step)))]++;
  return { lo, hi, counts, step };
}

// Graduations « rondes » pour un axe
function niceTicks(min, max, count, integer) {
  if (min === max) max = min + 1;
  const raw = (max - min) / count;
  let step = Math.pow(10, Math.floor(Math.log10(raw)));
  const err = raw / step;
  step *= err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1;
  if (integer && step < 1) step = 1;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, ticks = [];
  for (let v = lo; v <= hi + step * 1e-6; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return { lo, hi, ticks, step };
}
