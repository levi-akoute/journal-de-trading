'use strict';
/* ==========================================================================
   STOCKAGE — tout ce qui touche à la sauvegarde des données.
   --------------------------------------------------------------------------
   Version 1 : les données restent dans le navigateur (IndexedDB), sur
   l'appareil de la personne. Rien n'est envoyé sur internet.
   Pour passer plus tard à une base en ligne (ex. Supabase), seul ce fichier
   est à réécrire : le reste de l'application n'utilise que l'objet Stockage.
   ========================================================================== */

const Stockage = (() => {
  const DB_NAME = 'journal-trading';
  const DB_VERSION = 1;
  const STORES = ['trades', 'moves', 'settings', 'images'];
  let db = null;
  let available = false;

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('trades')) d.createObjectStore('trades', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('moves')) d.createObjectStore('moves', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('settings')) d.createObjectStore('settings');
        if (!d.objectStoreNames.contains('images')) d.createObjectStore('images');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Base bloquée par un autre onglet'));
    });
  }

  // Exécute une opération dans une transaction et attend sa fin
  function run(store, mode, fn) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      let result;
      const req = fn(tx.objectStore(store));
      if (req) req.onsuccess = () => { result = req.result; };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction annulée'));
    });
  }
  const getAll = store => available ? run(store, 'readonly', s => s.getAll()) : Promise.resolve([]);
  const get = (store, key) => available ? run(store, 'readonly', s => s.get(key)) : Promise.resolve(undefined);
  const put = (store, value, key) => available ? run(store, 'readwrite', s => (key === undefined ? s.put(value) : s.put(value, key))) : Promise.resolve();
  const del = (store, key) => available ? run(store, 'readwrite', s => s.delete(key)) : Promise.resolve();
  const clear = store => available ? run(store, 'readwrite', s => s.clear()) : Promise.resolve();

  // Les dates sont gardées en texte (ISO) et redeviennent des Date au chargement
  const toStored = o => ({ ...o, date: o.date instanceof Date ? o.date.toISOString() : o.date, closeDate: o.closeDate instanceof Date ? o.closeDate.toISOString() : (o.closeDate || null) });
  const fromStored = o => ({ ...o, date: new Date(o.date), closeDate: o.closeDate ? new Date(o.closeDate) : null });

  const blobToDataUrl = blob => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(r.error); r.readAsDataURL(blob); });
  const dataUrlToBlob = async url => (await fetch(url)).blob();

  return {
    async init() {
      try {
        if (!('indexedDB' in window)) throw new Error('IndexedDB absent');
        db = await openDb();
        available = true;
        // Demande au navigateur de ne pas effacer les données quand l'espace manque
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      } catch (e) {
        available = false;
      }
      return available;
    },
    isAvailable: () => available,

    async loadAll() {
      const [trades, moves, settings] = await Promise.all([getAll('trades'), getAll('moves'), get('settings', 'main')]);
      return { trades: trades.map(fromStored), moves: moves.map(fromStored), settings: settings || null };
    },
    saveTrade: t => put('trades', toStored(t)),
    saveTrades: async list => { for (const t of list) await put('trades', toStored(t)); },
    deleteTrade: id => del('trades', id),
    saveMove: m => put('moves', toStored(m)),
    deleteMove: id => del('moves', id),
    saveSettings: s => put('settings', s, 'main'),
    saveImage: (id, blob) => put('images', blob, id),
    getImage: id => get('images', id),
    deleteImage: id => del('images', id),

    // Fichier de sauvegarde (JSON) : réglages, trades, dépôts/retraits et captures d'écran
    async exportBackup() {
      const { trades, moves, settings } = await this.loadAll();
      const images = {};
      for (const t of trades) {
        if (!t.imageId) continue;
        const blob = await get('images', t.imageId);
        if (blob) images[t.imageId] = await blobToDataUrl(blob);
      }
      return { app: 'journal-trading', version: 1, exportedAt: new Date().toISOString(), settings, trades: trades.map(toStored), moves: moves.map(toStored), images };
    },

    async importBackup(data) {
      if (!data || data.app !== 'journal-trading' || !Array.isArray(data.trades) || !Array.isArray(data.moves)) {
        throw new Error('Ce fichier n’est pas une sauvegarde du journal.');
      }
      for (const s of STORES) await clear(s);
      if (data.settings) await put('settings', data.settings, 'main');
      for (const t of data.trades) if (t && t.id && t.date && Number.isFinite(t.pnl)) await put('trades', t);
      for (const m of data.moves) if (m && m.id && m.date && Number.isFinite(m.amount)) await put('moves', m);
      for (const [id, url] of Object.entries(data.images || {})) {
        if (typeof url === 'string' && url.startsWith('data:image/')) await put('images', await dataUrlToBlob(url), id);
      }
    },

    async resetAll() { for (const s of STORES) await clear(s); },
  };
})();
