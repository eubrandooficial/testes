/** LUX - Memória permanente (IndexedDB) com busca por palavras e por significado */
const STOP = new Set('a o os as um uma de da do das dos e em no na que com por para pra me te se eu voce vc meu minha seu sua isso isto qual quais como quem onde quando sobre mais muito ser estar foi era tem ter sao the'.split(' '));

class LuxMemory {
  constructor() {
    this.db = null;
    this.items = [];          // espelho em RAM: {id,type,text,answer,vec,created}
    this.embedder = null;
    this.ready = this.open();
  }

  static norm(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  static tokens(s) {
    return LuxMemory.norm(s).split(' ').filter(t => t.length > 1 && !STOP.has(t));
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
      await this.migrateOld();
      if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
    } catch (e) {
      console.warn('Memória só nesta sessão:', e);
    }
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

  // Traz as lembranças da versão antiga (LuxCoreMemory), uma única vez
  async migrateOld() {
    if (await this.get('migrated')) return;
    if (indexedDB.databases) {
      const list = await indexedDB.databases();
      if (list.some(d => d.name === 'LuxCoreMemory')) {
        const old = await new Promise(res => {
          const r = indexedDB.open('LuxCoreMemory');
          r.onsuccess = () => res(r.result);
          r.onerror = () => res(null);
        });
        if (old?.objectStoreNames.contains('memories')) {
          const rows = await new Promise(res => {
            const r = old.transaction('memories').objectStore('memories').getAll();
            r.onsuccess = () => res(r.result);
            r.onerror = () => res([]);
          });
          for (const m of rows) {
            if (m.key === 'user_name') await this.set('name', m.value);
            else await this.add('fact', m.value);
          }
        }
        old?.close();
      }
    }
    await this.set('migrated', true);
  }

  // type: fact (sobre o usuário) | knowledge (pesquisado) | taught (pergunta -> resposta) | idea
  async add(type, text, extra = {}) {
    const key = LuxMemory.norm(text);
    if (!key) return null;
    let item = this.items.find(i => i.type === type && LuxMemory.norm(i.text) === key);
    if (item) Object.assign(item, extra, { text });
    else {
      item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), type, text, created: Date.now(), ...extra };
      this.items.push(item);
    }
    await this.req('items', 'readwrite', s => s.put(item));
    if (this.embedder) this.vectorize(item).catch(() => {});
    return item;
  }

  async remove(id) {
    this.items = this.items.filter(i => i.id !== id);
    await this.req('items', 'readwrite', s => s.delete(id));
  }
  async clear() {
    this.items = [];
    await this.req('items', 'readwrite', s => s.clear());
    await this.req('meta', 'readwrite', s => s.clear());
    await this.set('migrated', true);
  }

  // Modelo de significado (opcional). Sem ele, a busca por palavras continua funcionando.
  async loadEmbedder() {
    try {
      const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.1');
      this.embedder = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small', { dtype: 'q8' });
      for (const item of this.items) if (!item.vec) await this.vectorize(item);
    } catch (e) {
      console.warn('Busca semântica indisponível:', e);
    }
  }
  async embed(text) {
    const out = await this.embedder(text.slice(0, 1200), { pooling: 'mean', normalize: true });
    return Array.from(out.data);
  }
  async vectorize(item) {
    item.vec = await this.embed('passage: ' + item.text);
    if (this.items.includes(item)) await this.req('items', 'readwrite', s => s.put(item));
  }

  async search(query, { types, limit = 4 } = {}) {
    const q = new Set(LuxMemory.tokens(query));
    const qv = this.embedder ? await this.embed('query: ' + query).catch(() => null) : null;
    return this.items
      .filter(i => !types || types.includes(i.type))
      .map(item => {
        const t = new Set(LuxMemory.tokens(item.text));
        const lexical = q.size ? [...q].filter(w => t.has(w)).length / q.size : 0;
        const semantic = qv && item.vec ? item.vec.reduce((s, v, k) => s + v * qv[k], 0) : 0;
        return { item, score: Math.max(lexical, semantic >= 0.83 ? semantic : 0) };
      })
      .filter(r => r.score >= 0.5)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(r => r.item);
  }

  async exportData() {
    const meta = await this.req('meta', 'readonly', s => s.getAll()) || [];
    return JSON.stringify({ app: 'lux', meta, items: this.items.map(({ vec, ...i }) => i) }, null, 2);
  }
  async importData(json) {
    const data = JSON.parse(json);
    if (data.app !== 'lux' || !Array.isArray(data.items)) throw new Error('Arquivo não é um backup da Lux');
    for (const m of data.meta || []) await this.set(m.key, m.value);
    for (const { id, type, text, created, vec, ...extra } of data.items) {
      if (typeof text === 'string') await this.add(type, text, extra);
    }
  }
}
window.LuxMemory = LuxMemory;
