/**
 * storage.js — IndexedDB persistence (preserves existing 'cfa-l1-command-centre' store).
 */
window.CFA = window.CFA || {};

(function (CFA) {
  const DB_NAME = 'cfa-l1-command-centre';
  const DB_VERSION = 1;
  const STORE_NAME = 'workbook';
  const RECORD_KEY = 'active-state-14dec';

  function openDatabase() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB is not supported in this browser.'));
        return;
      }
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (event) {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }

  CFA.saveWorkbookState = async function (data) {
    try {
      const db = await openDatabase();
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(data, RECORD_KEY);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    } catch (err) {
      console.warn('IndexedDB save failed, falling back to localStorage:', err);
      try {
        localStorage.setItem(RECORD_KEY, JSON.stringify(data));
      } catch (e) {
        console.error(e);
      }
    }
  };

  CFA.loadWorkbookState = async function () {
    try {
      const db = await openDatabase();
      return new Promise(function (resolve) {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
      });
    } catch (err) {
      try {
        const raw = localStorage.getItem(RECORD_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }
  };

  CFA.clearWorkbookState = async function () {
    try {
      const db = await openDatabase();
      return new Promise(function (resolve) {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(RECORD_KEY);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    } catch (err) {
      localStorage.removeItem(RECORD_KEY);
    }
  };
})(window.CFA);
