/**
 * PESTINHA v2 - Memória Permanente com IndexedDB
 * Armazena: Lembranças, Fatos, Sínteses de Debates, Diário Íntimo e Livro Negro de Mágoas.
 */
class LuxMemory {
  constructor() {
    this.db = null;
    this.items = [];
    this.diary = [];
    this.grudges = [];
    this.ready = this.open();
  }

  static norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  async open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('PestinhaDB', 2);
      req.onupgradeneeded = e => {
        const db = req.result;
        if (!db.objectStoreNames.contains('items')) db.createObjectStore('items', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('diary')) db.createObjectStore('diary', { keyPath: 'id', autoIncrement: true });
        if (!db.objectStoreNames.contains('grudges')) db.createObjectStore('grudges', { keyPath: 'id', autoIncrement: true });
      };
      req.onsuccess = async () => {
        this.db = req.result;
        this.items = await this.getAll('items');
        this.diary = await this.getAll('diary');
        this.grudges = await this.getAll('grudges');
        resolve(true);
      };
      req.onerror = () => reject(req.error);
    });
  }

  req(store, mode, fn) {
    if (!this.db) return Promise.resolve(null);
    return new Promise((res, rej) => {
      const tx = this.db.transaction(store, mode);
      const r = fn(tx.objectStore(store));
      tx.oncomplete = () => res(r.result);
      tx.onerror = () => rej(tx.error);
    });
  }

  async get(key, fallback = null) {
    const row = await this.req('meta', 'readonly', s => s.get(key));
    return row ? row.value : fallback;
  }

  async set(key, value) {
    return this.req('meta', 'readwrite', s => s.put({ key, value }));
  }

  async getAll(store) {
    return (await this.req(store, 'readonly', s => s.getAll())) || [];
  }

  async add(type, text, extra = {}) {
    const key = LuxMemory.norm(text);
    if (!key) return null;
    let item = this.items.find(i => i.type === type && LuxMemory.norm(i.text) === key);
    if (item) {
      Object.assign(item, extra, { text });
    } else {
      item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type, text, created: Date.now(), ...extra };
      this.items.push(item);
    }
    await this.req('items', 'readwrite', s => s.put(item));
    return item;
  }

  async addDiary(entry, persona = 'Pestinha') {
    const item = { text: entry, persona, timestamp: Date.now(), date: new Date().toLocaleTimeString('pt-BR') };
    this.diary.unshift(item);
    if (this.diary.length > 200) this.diary.pop();
    await this.req('diary', 'readwrite', s => s.put(item));
    return item;
  }

  async addGrudge(reason, severity = 1) {
    const item = { reason, severity, timestamp: Date.now(), forgiven: false };
    this.grudges.unshift(item);
    await this.req('grudges', 'readwrite', s => s.put(item));
    return item;
  }

  async forgiveGrudges() {
    for (const g of this.grudges) g.forgiven = true;
    await this.req('grudges', 'readwrite', s => s.clear());
    this.grudges = [];
  }

  search(query, { minScore = 0.5, limit = 4 } = {}) {
    const qTokens = LuxMemory.norm(query).split(' ').filter(w => w.length > 2);
    if (!qTokens.length) return [];
    return this.items
      .map(item => {
        const itemTokens = LuxMemory.norm(item.text + ' ' + (item.answer || '')).split(' ');
        let matches = 0;
        for (const t of qTokens) {
          if (itemTokens.includes(t)) matches++;
        }
        return { item, score: matches / qTokens.length };
      })
      .filter(r => r.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(r => r.item);
  }

  async clear() {
    this.items = [];
    this.diary = [];
    this.grudges = [];
    await this.req('items', 'readwrite', s => s.clear());
    await this.req('meta', 'readwrite', s => s.clear());
    await this.req('diary', 'readwrite', s => s.clear());
    await this.req('grudges', 'readwrite', s => s.clear());
  }
}
window.LuxMemory = LuxMemory;