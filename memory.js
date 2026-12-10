/** LUX - Memória permanente (IndexedDB) e busca leve própria: funciona sem internet e sem baixar nada */
const STOP = new Set('a o os as um uma de da do das dos e em no na que com por para pra me te se eu voce vc meu minha seu sua isso isto qual quais como quem onde quando sobre mais muito ser estar foi era tem ter sao the'.split(' '));

class LuxMemory {
  constructor() {
    this.db = null;
    this.items = [];     // {id,type,text,answer,created,...}
    this.synonyms = {};  // palavra -> palavra equivalente, ensinada por você
    this.ready = this.open();
  }
  static norm(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  tokens(s) {
    return LuxMemory.norm(s).split(' ').filter(t => t && !STOP.has(t))
      .map(t => t.length > 3 ? t.replace(/s$/, '') : t).map(t => this.synonyms[t] || t);
  }
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('LuxMind', 1);
        r.onupgradeneeded = () => {
          r.result.createObjectStore('items', { keyPath: 'id' });
          r.result.createObjectStore('meta', { keyPath: 'key' });
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      this.items = await this.req('items', 'readonly', s => s.getAll());
      this.synonyms = await this.get('synonyms', {});
      await this.migrateOld();
      navigator.storage?.persist?.().catch(() => {});
    } catch (e) { console.warn('Memória só nesta sessão:', e); }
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
  set(key, value) { return this.req('meta', 'readwrite', s => s.put({ key, value })); }

  // Traz as lembranças da primeira versão (LuxCoreMemory), uma única vez
  async migrateOld() {
    if (await this.get('migrated') || !indexedDB.databases) return;
    if ((await indexedDB.databases()).some(d => d.name === 'LuxCoreMemory')) {
      const open = r => new Promise(res => { r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
      const old = await open(indexedDB.open('LuxCoreMemory'));
      if (old?.objectStoreNames.contains('memories')) {
        for (const m of await open(old.transaction('memories').objectStore('memories').getAll()) || []) {
          if (m.key === 'user_name') await this.set('name', m.value);
          else await this.add('fact', m.value);
        }
      }
      old?.close();
    }
    await this.set('migrated', true);
  }

  // type: fact | knowledge | taught | list | idea
  async add(type, text, extra = {}) {
    const key = LuxMemory.norm(text);
    if (!key) return null;
    let item = this.items.find(i => i.type === type && i.list === extra.list && LuxMemory.norm(i.text) === key);
    if (item) Object.assign(item, extra, { text });
    else {
      item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), type, text, created: Date.now(), ...extra };
      this.items.push(item);
    }
    await this.save(item);
    return item;
  }
  save(item) { return this.req('items', 'readwrite', s => s.put(item)); }
  async remove(id) {
    this.items = this.items.filter(i => i.id !== id);
    await this.req('items', 'readwrite', s => s.delete(id));
  }
  async addSynonym(a, b) {
    const [x] = this.tokens(a), [y] = this.tokens(b);
    if (!x || !y || x === y) return false;
    this.synonyms[x] = y;
    await this.set('synonyms', this.synonyms);
    return true;
  }
  async clear() {
    this.items = [];
    this.synonyms = {};
    await this.req('items', 'readwrite', s => s.clear());
    await this.req('meta', 'readwrite', s => s.clear());
    await this.set('migrated', true);
  }

  // Palavras raras valem mais; tolera erros de digitação
  search(query, { types, limit = 3, min = 0.6 } = {}) {
    const q = [...new Set(this.tokens(query))];
    if (!q.length) return [];
    const docs = this.items.filter(i => !types || types.includes(i.type)).map(item => ({ item, words: new Set(this.tokens(item.text)) }));
    const grams = w => new Set(Array.from({ length: w.length - 1 }, (_, i) => w.slice(i, i + 2)));
    const similar = (a, b) => {
      if (a.length < 5 || Math.abs(a.length - b.length) > 2) return false;
      const x = grams(a), y = grams(b);
      return 2 * [...x].filter(g => y.has(g)).length / (x.size + y.size) >= 0.7;
    };
    const weight = new Map(q.map(w => [w, Math.log(1 + (docs.length + 1) / (1 + docs.filter(d => d.words.has(w)).length))]));
    const total = [...weight.values()].reduce((a, b) => a + b, 0);
    return docs.map(({ item, words }) => {
      let score = 0;
      for (const w of q) {
        if (words.has(w)) score += weight.get(w);
        else if ([...words].some(o => similar(w, o))) score += weight.get(w) * 0.8;
      }
      return { item, score: score / total };
    }).filter(r => r.score >= min).sort((a, b) => b.score - a.score).slice(0, limit).map(r => r.item);
  }

  // Divide um texto grande em trechos e aprende cada um
  async learnText(raw, source) {
    const chunks = [];
    let cur = '';
    for (const s of raw.replace(/\r/g, '').split(/(?<=[.!?])\s+|\n{2,}/)) {
      if (cur && cur.length + s.length > 420) { chunks.push(cur); cur = ''; }
      cur += (cur ? ' ' : '') + s.trim();
    }
    if (cur) chunks.push(cur);
    for (const c of chunks.slice(0, 600)) await this.add('knowledge', c, { source });
    return Math.min(chunks.length, 600);
  }

  async exportData() {
    const meta = await this.req('meta', 'readonly', s => s.getAll()) || [];
    return JSON.stringify({ app: 'lux', meta, items: this.items.map(({ vec, ...i }) => i) });
  }
  async importData(data) {
    if (data.app !== 'lux' || !Array.isArray(data.items)) throw new Error('Arquivo não é um backup da Lux');
    for (const m of data.meta || []) await this.set(m.key, m.value);
    this.synonyms = await this.get('synonyms', {});
    for (const { id, type, text, vec, ...extra } of data.items) if (typeof text === 'string') await this.add(type, text, extra);
  }
}
window.LuxMemory = LuxMemory;
