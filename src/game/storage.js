// Persistent Save / Load Engine (LocalStorage + IndexedDB mirror)

const SAVE_KEY = 'kingdom_clash_save_v3';
const DB_NAME = 'kingdom_clash_db';
const STORE_NAME = 'saves';

function openIDB() {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function saveGameSync(state) {
  try {
    const payload = {
      ...state,
      lastSavedAt: Date.now(),
      version: 1,
    };
    const json = JSON.stringify(payload);
    localStorage.setItem(SAVE_KEY, json);
    // Async mirror to IndexedDB (non-blocking)
    openIDB().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(json, SAVE_KEY);
      } catch {
        // Ignore IDB quota/privacy errors
      }
    });
    return true;
  } catch {
    return false;
  }
}

export function loadGameSync() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.buildings)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function loadGameFallbackAsync() {
  const sync = loadGameSync();
  if (sync) return sync;
  const db = await openIDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(SAVE_KEY);
      req.onsuccess = () => {
        if (!req.result) return resolve(null);
        try {
          resolve(JSON.parse(req.result));
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
  openIDB().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(SAVE_KEY);
    } catch {
      // ignore
    }
  });
}
