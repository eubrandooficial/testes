/** PESTINHA - Mais fontes públicas: links, vídeos do YouTube e a família Wikimedia inteira (aleatório = estudo sem fim) */
const WIKIS = [
  ['pt.wikipedia.org', 'Wikipédia'], ['pt.wikiquote.org', 'Wikiquote'], ['pt.wiktionary.org', 'Wikcionário'],
  ['pt.wikinews.org', 'Wikinotícias'], ['pt.wikibooks.org', 'Wikilivros'], ['pt.wikivoyage.org', 'Wikiviagem'],
  ['pt.wikisource.org', 'Wikisource'], ['pt.wikiversity.org', 'Wikiversidade']
];
const LuxSources = {
  async get(url, ms = 20000) {
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), ms);
    try { const r = await fetch(url, { signal: ctrl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return r; }
    finally { clearTimeout(t); }
  },
  youtubeId(url) { const m = String(url).match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/); return m ? m[1] : null; },
  // texto limpo de qualquer página, pelo leitor público r.jina.ai (gratuito, com limite de uso)
  async page(url) {
    const txt = await (await this.get('https://r.jina.ai/' + url)).text();
    const title = (txt.match(/^Title:\s*(.+)$/m) || [])[1] || url;
    const body = txt.replace(/^(Title|URL Source|Published Time|Markdown Content):.*$/gm, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_>`|]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    return { title, text: body.slice(0, 60000), url };
  },
  async youtube(url) {
    const id = this.youtubeId(url);
    let title = 'vídeo';
    try { title = (await (await this.get('https://noembed.com/embed?url=https://www.youtube.com/watch?v=' + id, 8000)).json()).title || title; } catch (e) {}
    let text = '';
    try { text = (await this.page('https://www.youtube.com/watch?v=' + id)).text; } catch (e) {}
    const hasTranscript = text.length > 1500;   // descrição curta = sem transcrição
    return { id, title, text: hasTranscript ? text : '', url: 'https://www.youtube.com/watch?v=' + id };
  },
  // um texto aleatório de uma das wikis livres
  async random() {
    const [host, name] = WIKIS[Math.floor(Math.random() * WIKIS.length)];
    const r = await this.get(`https://${host}/w/api.php?` + new URLSearchParams({
      action: 'query', format: 'json', origin: '*', generator: 'random', grnnamespace: 0, grnlimit: 1,
      prop: 'extracts|info', inprop: 'url', explaintext: 1, exchars: 1800
    }), 10000);
    const p = Object.values((await r.json()).query?.pages || {})[0];
    return p?.extract?.length > 80 ? { title: p.title, text: p.extract, url: p.fullurl, source: name } : null;
  },
  // significado de uma palavra que ele aprendeu sozinho
  async define(word) {
    const r = await this.get('https://pt.wiktionary.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', titles: word, prop: 'extracts', explaintext: 1, exchars: 900 }), 10000);
    const p = Object.values((await r.json()).query?.pages || {})[0];
    const def = p?.extract?.split('\n').find(l => /^\d|^[A-ZÁ-Ú].{20,}/.test(l.trim()) && !/^=/.test(l));
    return def ? def.replace(/^\d+\.?\s*/, '').trim() : null;
  }
};
window.LuxSources = LuxSources;
