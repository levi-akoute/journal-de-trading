'use strict';
/* ==========================================================================
   EXEMPLE — un journal fictif (compte de 10 000 $, septembre à novembre 2026)
   pour découvrir l'application sans rien saisir. Rien n'est enregistré.
   Profil volontairement réaliste : on gagne souvent, mais petit, et on perd gros.
   ========================================================================== */

const DEMO_SEED = 7;
const DEMO_CAPITAL = 10000;

// Prix et stops d'exemple pour les actifs utilisés ; fee = commission par lot
const DEMO_PRICES = {
  EURUSD: [1.0850, 0.0020, 7], GBPUSD: [1.2700, 0.0025, 7], USDJPY: [151.20, 0.25, 7],
  US30: [43200, 60, 0], NAS100: [20900, 45, 0], GER40: [19600, 35, 0],
  XAUUSD: [4150, 8, 7], XAGUSD: [48.5, 0.25, 7], BTCUSD: [96000, 900, 0], ETHUSD: [3450, 45, 0],
  'Volatility 75 Index': [350000, 5250, 0], 'Volatility 100 (1s) Index': [700, 14, 0], 'Volatility 10 Index': [6500, 13, 0],
  'Jump 25 Index': [5000, 25, 0], 'Step Index': [8000, 5, 0], 'Range Break 100 Index': [3000, 20, 0],
  'Boom 1000 Index': [9000, 40, 0], 'Boom 500 Index': [9000, 40, 0], 'Boom 300 Index': [9000, 40, 0],
  'Crash 1000 Index': [7000, 40, 0], 'Crash 500 Index': [7000, 40, 0], 'Crash 300 Index': [7000, 40, 0],
};

const DEMO_STRATS = [
  { name: 'Pullback tendance', n: 10, wins: 6, winR: [1.4, 2.2], lossR: [0.9, 1.05], target: [1.8, 2.3], assets: ['EURUSD', 'GBPUSD', 'XAUUSD', 'NAS100', 'US30', 'Volatility 75 Index'] },
  { name: 'Cassure', n: 16, wins: 11, winR: [0.3, 0.7], lossR: [1.0, 1.3], target: [1.5, 2.2], assets: ['NAS100', 'US30', 'GER40', 'XAUUSD', 'BTCUSD', 'Volatility 100 (1s) Index', 'Jump 25 Index'] },
  { name: 'Range', n: 12, wins: 8, winR: [0.3, 0.6], lossR: [1.0, 1.6], target: [1.2, 1.8], assets: ['EURUSD', 'USDJPY', 'ETHUSD', 'Step Index', 'Volatility 10 Index', 'Range Break 100 Index'] },
  { name: 'Retournement', n: 14, wins: 8, winR: [0.3, 0.6], lossR: [1.2, 2.4], target: [2.0, 3.0], assets: ['GBPUSD', 'XAUUSD', 'XAGUSD', 'BTCUSD', 'GER40', 'Volatility 75 Index'] },
  { name: 'News', n: 8, wins: 6, winR: [0.2, 0.6], lossR: [1.5, 2.6], target: [1.5, 2.5], assets: ['EURUSD', 'XAUUSD', 'US30', 'NAS100'] },
  { name: 'Chasse au spike', n: 8, wins: 2, winR: [2.0, 3.0], lossR: [0.9, 1.3], target: [2.5, 3.5], assets: ['Boom 1000 Index', 'Crash 1000 Index', 'Boom 500 Index', 'Crash 500 Index', 'Boom 300 Index', 'Crash 300 Index'] },
];

const DEMO_NOTES = {
  stopMoved: ['J’ai éloigné mon stop en pensant que le prix allait revenir. Il n’est jamais revenu.', 'Stop déplacé deux fois : la perte a fini bien plus grosse que prévu.', 'Je ne voulais pas accepter la perte, j’ai décalé le stop.'],
  revenge: ['Pris juste après une perte, pour me refaire. Pas de vrai setup.', 'Énervé par le trade d’avant, j’ai doublé la taille.'],
  fomo: ['Entré en retard après une grosse bougie, peur de rater le mouvement.', 'Pas attendu la confirmation, le prix partait sans moi.'],
  early: ['Sorti trop tôt par peur de rendre le gain. L’objectif a été touché ensuite.', 'Clôturé au premier repli, le marché a continué sans moi.'],
  clean: ['Setup propre, plan respecté du début à la fin.', 'Bonne patience à l’entrée, sortie à l’objectif.'],
  loss: ['Setup valide, le marché ne m’a pas donné raison. Perte normale.', 'Stop touché proprement, rien à redire.'],
  spikeWin: ['Spike attrapé, sorti juste après.', 'Bonne patience : le spike est venu, gain encaissé.'],
  spikeLoss: ['J’ai attendu le spike, il n’est pas venu à temps. Stop touché.', 'Entré trop tôt sur le spike : la tendance m’a sorti.'],
};

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function generateDemoTrades(seed = DEMO_SEED) {
  const rnd = mulberry32(seed);
  const between = (a, b) => a + (b - a) * rnd();
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  const weighted = list => { let tot = 0; for (const x of list) tot += x[1]; let r = rnd() * tot; for (const [v, w] of list) { r -= w; if (r < 0) return v; } return list[list.length - 1][0]; };
  const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  const note = (win, flags, emotion, strategy) => {
    const p = a => a[Math.floor(rnd() * a.length)];
    if (flags.stopMoved) return p(DEMO_NOTES.stopMoved);
    if (emotion === 'Revanche') return p(DEMO_NOTES.revenge);
    if (emotion === 'FOMO') return p(DEMO_NOTES.fomo);
    if (strategy === 'Chasse au spike') return win ? p(DEMO_NOTES.spikeWin) : p(DEMO_NOTES.spikeLoss);
    if (flags.earlyExit) return p(DEMO_NOTES.early);
    return win ? p(DEMO_NOTES.clean) : p(DEMO_NOTES.loss);
  };

  const raw = [];
  for (const st of DEMO_STRATS) for (const win of shuffle(Array.from({ length: st.n }, (_, i) => i < st.wins))) raw.push({ st, win });
  shuffle(raw);
  const days = [];
  for (let d = new Date(2026, 8, 1); d <= new Date(2026, 10, 30); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    if (d.getDay() !== 0 && d.getDay() !== 6) days.push(d);
  }
  const dayIdx = raw.map(() => Math.floor(rnd() * days.length)).sort((a, b) => a - b);
  dayIdx[dayIdx.length - 1] = days.length - 1;

  const out = raw.map(({ st, win }, k) => {
    const asset = pick(st.assets), spec = ASSETS[asset], [basePrice, baseStop, fee] = DEMO_PRICES[asset];
    const emotion = win
      ? weighted([['Calme', 45], ['Confiant', 32], ['FOMO', 10], ['Stressé', 8], ['Revanche', 5]])
      : weighted([['Revanche', 30], ['FOMO', 28], ['Stressé', 15], ['Calme', 17], ['Confiant', 10]]);
    let session;
    if (spec.market === 'Crypto' || spec.market === 'Synthétiques') session = weighted([['Asie', 30], ['Londres', 30], ['New York', 40]]);
    else if (asset === 'GER40') session = 'Londres';
    else if (spec.market === 'Indices') session = 'New York';
    else session = weighted([['Londres', 55], ['New York', 45]]);
    const [h0, h1] = session === 'Asie' ? [1, 7.9] : session === 'Londres' ? [8, 13.9] : [14.5, 21.9];
    const hr = between(h0, h1);
    let day = days[dayIdx[k]];
    if (spec.h24 && rnd() < 0.4) {
      const we = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 6 - day.getDay() + (rnd() < 0.5 ? 1 : 0));
      if (we <= days[days.length - 1]) day = we;
    }
    const date = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(hr), Math.floor((hr % 1) * 60));
    let dir = rnd() < 0.55 ? 1 : -1;
    if (st.name === 'Chasse au spike') dir = asset.startsWith('Boom') ? 1 : -1;
    const vol = { Forex: 0.015, Indices: 0.03, Métaux: 0.03, Crypto: 0.06, Synthétiques: 0.1 }[spec.market];
    const entry = roundTo(basePrice * (1 + between(-vol, vol)), spec.digits);
    const stopDist = baseStop * between(0.7, 1.4);
    const baseRisk = between(85, 115);
    const oversize = emotion === 'Revanche' && rnd() < 0.6;
    const pv = spec.pv(entry);
    const step = spec.min < 0.01 ? 0.001 : 0.01;
    const lots = roundTo(Math.max(spec.min, Math.round((oversize ? 2 : 1) * baseRisk / (stopDist * pv) / step) * step), 3);
    const stop = roundTo(entry - dir * stopDist, spec.digits);
    const targetR = between(st.target[0], st.target[1]);
    const R = win ? between(st.winR[0], st.winR[1]) : -between(st.lossR[0], st.lossR[1]);
    const target = roundTo(entry + dir * stopDist * targetR, spec.digits);
    const exit = roundTo(entry + dir * stopDist * R, spec.digits);
    const risk = Math.abs(entry - stop) * lots * pv;
    const fees = roundTo(fee * lots, 2);
    const pnl = roundTo((exit - entry) * dir * lots * pv - fees, 2);
    const flags = { stopMoved: !win && R < -1.3, earlyExit: win && R < 0.6 * targetR, horsPlan: emotion === 'FOMO' || emotion === 'Revanche', oversize };
    const duration = Math.round(flags.earlyExit ? between(4, 40) : between(12, 240));
    return {
      id: '', date, closeDate: new Date(date.getTime() + duration * 60000), asset, market: spec.market, digits: spec.digits, dir,
      entry, stop, target, exit, lots, fees, pnl, pnlOverride: null, risk, plannedRisk: oversize ? risk / 2 : risk,
      r: pnl / risk, targetR: Math.abs(target - entry) / Math.abs(entry - stop), pointValue: pv, duration,
      strategy: st.name, emotion, planRespected: !flags.horsPlan, session, flags,
      note: note(win, flags, emotion, st.name), imageId: null, source: 'exemple', ticket: null,
    };
  });
  out.sort((a, b) => a.date - b.date);
  out.forEach((t, i) => { t.id = 'exemple-' + (i + 1); });
  return out;
}

function demoData() {
  return {
    settings: { capital: DEMO_CAPITAL, currency: 'USD', strategies: [...DEFAULT_STRATEGIES], onboarded: true },
    trades: generateDemoTrades(),
    moves: [
      { id: 'exemple-m1', date: new Date(2026, 8, 30, 18, 0), type: 'retrait', amount: 200, note: 'Retrait d’une partie des gains de septembre', source: 'exemple', ticket: null },
      { id: 'exemple-m2', date: new Date(2026, 10, 2, 9, 0), type: 'depot', amount: 500, note: 'Recharge après les pertes d’octobre', source: 'exemple', ticket: null },
    ],
  };
}
