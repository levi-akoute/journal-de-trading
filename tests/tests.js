// Tests des calculs et de l'import — à lancer avec :  node tests/tests.js
// (aucune installation nécessaire)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const ctx = vm.createContext({ console, TextDecoder, Date, Math, Number, JSON });
for (const f of ['catalogue.js', 'calculs.js', 'import.js', 'exemple.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8'), ctx, { filename: f });
}
const J = vm.runInContext(`({ ASSETS, findAsset, guessMarket, tradeNumbers, computeStats, planAdherence, breakdown, mistakesSummary,
  parseNumber, parseMt5Date, parseFlexibleDate, decodeBuffer, parseMt5Rows, parseCsv, guessMapping, csvToRaw, normalizeImported, demoData })`, ctx);

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; } else { failed++; console.log('ÉCHEC :', name, detail !== undefined ? '→ ' + JSON.stringify(detail) : ''); }
}
const near = (a, b, eps = 0.01) => Math.abs(a - b) <= eps;

// --- Catalogue
check('99 actifs Deriv', Object.values(J.ASSETS).filter(a => a.deriv).length === 99);
check('Step Index : 10 $ par point', J.ASSETS['Step Index'].pv(8000) === 10);
check('XAUUSD : contrat de 100', J.ASSETS.XAUUSD.pv(4000) === 100);
check('findAsset suffixe .pro', J.findAsset('GBPUSD.pro') === 'GBPUSD');
check('findAsset suffixe m', J.findAsset('EURUSDm') === 'EURUSD');
check('findAsset casse', J.findAsset('volatility 75 index') === 'Volatility 75 Index');
check('findAsset micro', J.findAsset('XAUUSDmicro') === 'XAUUSDmicro');
check('guessMarket synthétique', J.guessMarket('Vol over Crash 400') === 'Synthétiques');

// --- Nombres et dates
check('nombre avec espaces', J.parseNumber('1 019.40') === 1019.4);
check('nombre négatif', J.parseNumber('-88.80') === -88.8);
check('virgule décimale', J.parseNumber('12,5') === 12.5);
check('séparateur de milliers', J.parseNumber('1,234.50') === 1234.5);
check('mode virgule décimale', J.parseNumber('1.234,56', true) === 1234.56);
check('texte = NaN', Number.isNaN(J.parseNumber('filled')));
const d = J.parseMt5Date('2026.11.30 22:47:05');
check('date MT5', d && d.getFullYear() === 2026 && d.getMonth() === 10 && d.getDate() === 30 && d.getHours() === 22);
const d2 = J.parseFlexibleDate('24/11/2026 14:05');
check('date jj/mm/aaaa', d2 && d2.getDate() === 24 && d2.getMonth() === 10);
const d3 = J.parseFlexibleDate('11/24/2026 2:05 PM', false);
check('date mm/dd/yyyy AM/PM', d3 && d3.getDate() === 24 && d3.getHours() === 14);

// --- Calcul d'un trade
const n1 = J.tradeNumbers({ spec: J.ASSETS.EURUSD, dir: 1, entry: 1.0842, stop: 1.0822, target: 1.0882, exit: 1.0871, lots: 0.5, fees: 3.5 });
check('risque EURUSD', near(n1.risk, 100));
check('résultat EURUSD', near(n1.pnl, 141.5));
check('R EURUSD', near(n1.r, 1.415));
check('objectif en R', near(n1.targetR, 2));
const n2 = J.tradeNumbers({ spec: J.ASSETS['Step Index'], dir: -1, entry: 8125.4, stop: 8130.4, exit: 8121.9, lots: 1, fees: 0 });
check('Step Index : risque 50 $', near(n2.risk, 50));
check('Step Index : +35 $', near(n2.pnl, 35));
const n3 = J.tradeNumbers({ spec: J.ASSETS.EURUSD, dir: 1, entry: 1.08, exit: 1.07, lots: 1, pnlOverride: -987.65 });
check('résultat réel prioritaire', n3.pnl === -987.65);
check('sans stop : pas de R', n3.r === null);

// --- Import MT5 (HTML, aussi en UTF-16 comme les vrais rapports)
const html = fs.readFileSync(path.join(root, 'exemples', 'rapport-mt5-exemple.html'), 'utf8');
const utf16 = Buffer.from('﻿' + html, 'utf16le');
check('décodage UTF-16', J.decodeBuffer(utf16.buffer.slice(utf16.byteOffset, utf16.byteOffset + utf16.byteLength)) === html);
const rows = [];
for (const m of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
  rows.push([...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => c[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()));
}
const mt5 = J.parseMt5Rows(rows);
check('MT5 : 7 positions (les ordres sont ignorés)', mt5.trades.length === 7, mt5.trades.map(t => t.ticket));
check('MT5 : 2 mouvements', mt5.moves.length === 2, mt5.moves);
check('MT5 : dépôt de 500', mt5.moves.some(m => m.type === 'depot' && m.amount === 500));
check('MT5 : retrait de 50', mt5.moves.some(m => m.type === 'retrait' && m.amount === 50));
const step = mt5.trades.find(t => t.ticket === '51226455');
check('MT5 : stop seul reconnu (vente)', step && step.stop === 8130.4 && step.target === null, step);
const boom = mt5.trades.find(t => t.ticket === '51229310');
check('MT5 : stop seul reconnu (achat)', boom && boom.stop === 9834.213 && boom.target === null, boom);
const gbp = J.normalizeImported(mt5.trades.find(t => t.ticket === '51228013'), 'mt5');
check('MT5 : GBPUSD.pro → GBPUSD', gbp.asset === 'GBPUSD' && gbp.market === 'Forex');
check('MT5 : résultat net (profit + commission + swap)', near(gbp.pnl, 67.95), gbp.pnl);
check('MT5 : valeur du point déduite', near(gbp.pointValue, 100000, 1), gbp.pointValue);
check('MT5 : risque depuis le stop', near(gbp.risk, 75), gbp.risk);
const v75 = J.normalizeImported(mt5.trades.find(t => t.ticket === '51230802'), 'mt5');
check('MT5 : Volatility 75 (vente) gagnante', v75.pnl > 0 && v75.dir === -1 && near(v75.risk, 105), v75);
check('MT5 : durée en minutes', v75.duration === 135, v75.duration);

// --- Import CSV
const csv = J.parseCsv(fs.readFileSync(path.join(root, 'exemples', 'historique-exemple.csv'), 'utf8'));
check('CSV : 4 lignes, séparateur virgule', csv.rows.length === 4 && csv.delim === ',');
const map = J.guessMapping(csv.headers);
const expected = { ticket: 0, symbol: 1, side: 2, lots: 3, date: 4, closeDate: 5, entry: 6, exit: 7, stop: 8, target: 9, commission: 10, profit: 11 };
check('CSV : colonnes reconnues', Object.entries(expected).every(([k, v]) => map[k] === v), map);
const raw = J.csvToRaw(csv.rows, map);
check('CSV : 4 trades sans erreur', raw.trades.length === 4 && raw.errors.length === 0, raw.errors);
const eur = J.normalizeImported(raw.trades[0], 'csv');
check('CSV : commission positive retirée', near(eur.pnl, 28.6), eur.pnl);
check('CSV : sens vente', raw.trades[1].dir === -1);
const semi = J.parseCsv('Symbole;Sens;Profit;Date\nEURUSD;Achat;12,5;24/11/2026 10:00\n');
check('CSV : point-virgule et virgule décimale', semi.delim === ';' && J.csvToRaw(semi.rows, J.guessMapping(semi.headers), { decimalComma: true }).trades[0].profit === 12.5);

// --- Statistiques sur l'exemple
const demo = J.demoData();
const st = J.computeStats(demo.trades, demo.moves, demo.settings.capital);
check('exemple : 68 trades', st.n === 68);
check('exemple : taux de réussite ≈ 60 %', near(st.winRate, 41 / 68, 0.001), st.winRate);
check('exemple : espérance négative', st.expectancy < 0, st.expectancy);
check('exemple : perte moyenne > gain moyen', st.avgLoss > st.avgWin);
const plan = J.planAdherence(demo.trades);
check('exemple : suivre le plan fait mieux', plan.plan > plan.real, plan);
const bySt = J.breakdown(demo.trades, t => t.strategy);
check('exemple : 6 stratégies', bySt.length === 6);
const mist = J.mistakesSummary(demo.trades);
check('exemple : erreurs chiffrées', mist.rows.length > 0 && mist.rows.every(r => r.cost <= 0), mist.rows);

console.log(`\n${passed} tests réussis, ${failed} en échec.`);
console.log(`Exemple : net ${st.net.toFixed(0)} $, réussite ${(st.winRate * 100).toFixed(1)} %, seuil ${(st.breakeven * 100).toFixed(0)} %, gain moyen ${st.avgWin.toFixed(0)} $, perte moyenne ${st.avgLoss.toFixed(0)} $, plan ${plan.plan.toFixed(0)} $`);
process.exit(failed ? 1 : 0);
