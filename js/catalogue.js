'use strict';
/* ==========================================================================
   CATALOGUE — actifs, marchés, stratégies par défaut, émotions
   --------------------------------------------------------------------------
   Pour chaque actif :
     pv(prix) = valeur en $ d'un mouvement de 1,0 du prix pour 1 lot
     min      = lot minimum          digits = décimales du prix
     h24      = ouvert 7 j/7         approx = conversion en $ approximative
     check    = taille de contrat variable selon le courtier (à vérifier)
   Les 99 indices synthétiques / dérivés Deriv et les métaux viennent des
   spécifications de trading de deriv.com (décembre 2026).
   ========================================================================== */

const MARKETS = ['Forex', 'Indices', 'Métaux', 'Crypto', 'Synthétiques'];
const EMOTIONS = ['Calme', 'Confiant', 'Stressé', 'FOMO', 'Revanche'];
const EMO_ICONS = { Calme: '😌', Confiant: '😎', Stressé: '😰', FOMO: '🏃', Revanche: '😤' };
const FLAG_LABELS = { stopMoved: 'Stop déplacé', earlyExit: 'Sortie anticipée', horsPlan: 'Hors plan', oversize: 'Lot trop gros' };
const DEFAULT_STRATEGIES = ['Pullback tendance', 'Cassure', 'Range', 'Retournement', 'News', 'Chasse au spike'];
const SESSIONS = ['Asie', 'Londres', 'New York'];
const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const DAY_ORDER = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

// Valeur approximative en $ d'une unité de devise (sert seulement aux paires croisées et indices hors $)
const FX_USD = { USD: 1, EUR: 1.08, GBP: 1.27, AUD: 0.66, NZD: 0.6, CAD: 0.73, CHF: 1.13, JPY: 0.0066 };

const ASSETS = {};

(function buildCatalogue() {
  // ---- Forex : majeures et principales croisées
  const fx = ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD', 'USDJPY', 'USDCHF', 'USDCAD',
    'EURGBP', 'EURJPY', 'EURCHF', 'EURAUD', 'EURCAD', 'EURNZD', 'GBPJPY', 'GBPCHF', 'GBPAUD', 'GBPCAD', 'GBPNZD',
    'AUDJPY', 'AUDCAD', 'AUDCHF', 'AUDNZD', 'NZDJPY', 'NZDCAD', 'NZDCHF', 'CADJPY', 'CADCHF', 'CHFJPY'];
  for (const p of fx) {
    const base = p.slice(0, 3), quote = p.slice(3);
    ASSETS[p] = {
      market: 'Forex', group: 'Forex', digits: quote === 'JPY' ? 3 : 5, min: 0.01, pip: quote === 'JPY' ? 0.01 : 0.0001,
      pv: quote === 'USD' ? () => 100000 : base === 'USD' ? price => 100000 / price : () => 100000 * FX_USD[quote],
      approx: quote !== 'USD' && base !== 'USD',
    };
  }

  // ---- Indices boursiers (taille de contrat variable selon le courtier : 1 lot = 1 unité de devise par point ici)
  for (const [n, cur] of [['US30', 'USD'], ['US500', 'USD'], ['NAS100', 'USD'], ['GER40', 'EUR'], ['UK100', 'GBP'], ['FRA40', 'EUR']]) {
    ASSETS[n] = { market: 'Indices', group: 'Indices boursiers', digits: 1, min: 0.01, pv: () => FX_USD[cur], approx: cur !== 'USD', check: true };
  }

  // ---- Métaux (tailles de contrat et lots minimums Deriv MT5)
  for (const [n, cs, min, digits] of [['XAUUSD', 100, 0.01, 2], ['XAUUSDmicro', 1, 0.1, 2], ['XAGUSD', 5000, 0.01, 3], ['XAGUSDmicro', 50, 0.01, 3],
    ['XPTUSD', 100, 0.01, 2], ['XPDUSD', 100, 0.01, 2], ['XCUUSD', 1, 1, 2]]) {
    ASSETS[n] = { market: 'Métaux', group: 'Métaux', digits, min, pv: () => cs };
  }

  // ---- Crypto (1 lot = 1 unité ; à vérifier selon le courtier)
  for (const [n, digits] of [['BTCUSD', 2], ['ETHUSD', 2], ['SOLUSD', 2], ['BNBUSD', 2], ['LTCUSD', 2], ['XRPUSD', 4], ['ADAUSD', 4], ['DOGEUSD', 5]]) {
    ASSETS[n] = { market: 'Crypto', group: 'Crypto', digits, min: 0.01, pv: () => 1, h24: true, check: true };
  }

  // ---- Indices synthétiques et dérivés Deriv : [nom, lot minimum]
  const deriv = (group, o, list) => {
    for (const [name, min] of list) {
      ASSETS[name] = { market: 'Synthétiques', group, digits: o.digits ?? 2, min, pv: () => o.cs || 1, h24: o.h24 !== false, deriv: true };
    }
  };
  deriv('Volatility', {}, [['Volatility 5 Index', 0.05], ['Volatility 10 Index', 0.5], ['Volatility 15 Index', 0.1], ['Volatility 25 Index', 0.5], ['Volatility 30 Index', 0.05], ['Volatility 50 Index', 4], ['Volatility 75 Index', 0.01], ['Volatility 90 Index', 0.05], ['Volatility 100 Index', 1]]);
  deriv('Volatility (1s)', {}, [['Volatility 5 (1s) Index', 0.05], ['Volatility 10 (1s) Index', 0.5], ['Volatility 15 (1s) Index', 0.2], ['Volatility 25 (1s) Index', 0.005], ['Volatility 30 (1s) Index', 0.2], ['Volatility 50 (1s) Index', 0.005], ['Volatility 75 (1s) Index', 0.05], ['Volatility 90 (1s) Index', 0.1], ['Volatility 100 (1s) Index', 1], ['Volatility 150 (1s) Index', 1], ['Volatility 250 (1s) Index', 10]]);
  deriv('Boom', { digits: 3 }, [['Boom 50 Index', 0.1], ['Boom 99 Index', 0.1], ['Boom 100 Index', 0.1], ['Boom 150 Index', 0.5], ['Boom 200 Index', 0.1], ['Boom 300 Index', 0.5], ['Boom 500 Index', 0.2], ['Boom 600 Index', 0.2], ['Boom 900 Index', 0.2], ['Boom 1000 Index', 0.2]]);
  deriv('Crash', { digits: 3 }, [['Crash 50 Index', 0.1], ['Crash 99 Index', 0.1], ['Crash 100 Index', 0.1], ['Crash 150 Index', 0.5], ['Crash 200 Index', 0.1], ['Crash 300 Index', 0.5], ['Crash 500 Index', 0.2], ['Crash 600 Index', 0.2], ['Crash 900 Index', 0.2], ['Crash 1000 Index', 0.2]]);
  deriv('Crash Boom Flip', {}, [['Crash Boom Flip 150 Index', 0.1], ['Crash Boom Flip 300 Index', 0.1], ['Crash Boom Flip 500 Index', 0.1], ['Crash Boom Flip 1000 Index', 0.1]]);
  deriv('Volatility Boom / Crash', {}, [['Volatility Boom 400 Index', 0.1], ['Volatility Boom 550 Index', 0.1], ['Volatility Boom 750 Index', 0.1], ['Volatility Crash 400 Index', 0.1], ['Volatility Crash 550 Index', 0.1], ['Volatility Crash 750 Index', 0.1]]);
  deriv('Jump', {}, [['Jump 10 Index', 0.01], ['Jump 25 Index', 0.01], ['Jump 50 Index', 0.01], ['Jump 75 Index', 0.01], ['Jump 100 Index', 0.1]]);
  deriv('Step', { cs: 10, digits: 1 }, [['Step Index', 0.1], ['Step Index 200', 0.1], ['Step Index 300', 0.1], ['Step Index 400', 0.1], ['Step Index 500', 0.1]]);
  deriv('Multi Step', { cs: 10, digits: 1 }, [['Multi Step 2 Index', 0.1], ['Multi Step 3 Index', 0.1], ['Multi Step 4 Index', 0.1]]);
  deriv('Skew Step', { cs: 10, digits: 1 }, [['Skew Step Index 4 Up', 0.1], ['Skew Step Index 4 Down', 0.1], ['Skew Step Index 5 Up', 0.1], ['Skew Step Index 5 Down', 0.1]]);
  deriv('Range Break', {}, [['Range Break 100 Index', 0.01], ['Range Break 200 Index', 0.01]]);
  deriv('DEX', {}, [['DEX 600 UP Index', 0.1], ['DEX 600 DOWN Index', 0.1], ['DEX 900 UP Index', 0.1], ['DEX 900 DOWN Index', 0.01], ['DEX 1500 UP Index', 0.1], ['DEX 1500 DOWN Index', 0.01]]);
  deriv('Drift Switch', {}, [['Drift Switch Index 10', 0.1], ['Drift Switch Index 20', 0.1], ['Drift Switch Index 30', 0.1]]);
  deriv('Exponential Growth', {}, [['Exponential Growth Index 1', 0.01], ['Exponential Growth Index 2', 0.01]]);
  deriv('High Frequency Vol', {}, [['High Frequency Vol 10 Index', 0.1], ['High Frequency Vol 25 Index', 0.1], ['High Frequency Vol 50 Index', 0.05], ['High Frequency Vol 75 Index', 0.05], ['High Frequency Vol 100 Index', 0.05]]);
  deriv('Ladder Volatility', {}, [['Ladder Volatility Up Index', 0.1], ['Ladder Volatility Down Index', 0.1]]);
  deriv('Snap', {}, [['Snap 50 Index', 0.05], ['Snap 80 Index', 0.05]]);
  deriv('Trek', {}, [['Trek Up Index', 0.1], ['Trek Down Index', 0.1]]);
  deriv('VolSwitch', {}, [['VolSwitch Low Vol Index', 0.1], ['VolSwitch Medium Vol Index', 0.1], ['VolSwitch High Vol Index', 0.1]]);
  deriv('Basket (lun.–ven.)', { cs: 100, h24: false }, [['AUD Basket', 0.01], ['EUR Basket', 0.01], ['GBP Basket', 0.01], ['USD Basket', 0.01]]);
  deriv('Basket (lun.–ven.)', { h24: false }, [['Gold Basket', 0.01]]);
})();

// Spécification d'un actif hors catalogue (saisi à la main ou trouvé dans un import)
function customSpec(market, pointValue, digits) {
  const pv = pointValue > 0 ? pointValue : 1;
  return { market: MARKETS.includes(market) ? market : 'Forex', group: 'Autre', digits: digits || 2, min: 0.01, pv: () => pv, custom: true };
}

// Retrouve un actif du catalogue à partir d'un symbole de plateforme (« eurusd.pro », « EURUSDm », « Volatility 75 Index »…)
function findAsset(symbol) {
  if (!symbol) return null;
  const raw = String(symbol).trim();
  if (ASSETS[raw]) return raw;
  const lower = raw.toLowerCase();
  const names = Object.keys(ASSETS);
  const exact = names.find(n => n.toLowerCase() === lower);
  if (exact) return exact;
  // Suffixes courants des courtiers : .pro, .raw, .ecn, -ECN, _i, m, micro…
  const cleaned = lower.replace(/[._-](pro|raw|ecn|std|stp|i|m|c|r)$/, '').replace(/(\.|_)$/, '');
  const stripped = cleaned.replace(/m$/, '');
  return names.find(n => n.toLowerCase() === cleaned) || names.find(n => n.toLowerCase() === stripped) || null;
}

// Devine le marché d'un symbole inconnu
function guessMarket(symbol) {
  const s = String(symbol || '').toUpperCase();
  if (/INDEX|BOOM|CRASH|VOLATILITY|JUMP|STEP|BASKET|DEX|RANGE BREAK/.test(s)) return 'Synthétiques';
  if (/^X(AU|AG|PT|PD|CU)/.test(s) || /GOLD|SILVER/.test(s)) return 'Métaux';
  if (/BTC|ETH|SOL|XRP|LTC|DOGE|ADA|BNB|USDT/.test(s)) return 'Crypto';
  if (/^(US|NAS|SPX|GER|DE|UK|FRA|JP|AUS|HK|EU)\d/.test(s) || /DOW|DAX|NASDAQ|S&P/.test(s)) return 'Indices';
  if (/^[A-Z]{6}/.test(s)) return 'Forex';
  return 'Forex';
}
