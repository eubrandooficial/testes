/**
 * PESTINHA v2 - Orquestrador de Pesquisas Multi-Fonte
 * Fontes: DuckDuckGo, Wikipedia, Wikcionário, Open-Meteo, REST Countries, Numbers API.
 */
const LuxSearch = {
  async fetchJson(url, ms = 7000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  },

  // Wikipedia Resumo
  async wikipedia(query) {
    try {
      const data = await this.fetchJson(`https://pt.wikipedia.org/w/api.php?` + new URLSearchParams({
        action: 'query', format: 'json', origin: '*', generator: 'search',
        gsrsearch: query, gsrlimit: 2, prop: 'extracts|pageimages|info', inprop: 'url',
        exintro: 1, explaintext: 1, pithumbsize: 400
      }));
      const pages = Object.values(data.query?.pages || {});
      if (!pages.length) return null;
      return {
        title: pages[0].title,
        text: pages[0].extract.slice(0, 800),
        url: pages[0].fullurl,
        image: pages[0].thumbnail?.source,
        source: 'Wikipédia'
      };
    } catch { return null; }
  },

  // DuckDuckGo Instant Answer
  async duckduckgo(query) {
    try {
      const data = await this.fetchJson(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`);
      if (data.AbstractText) {
        return { title: data.Heading, text: data.AbstractText, url: data.AbstractURL, source: 'DuckDuckGo' };
      }
    } catch { /* ignora */ }
    return null;
  },

  // Clima e Previsão do Tempo
  async weather(city = 'São Paulo') {
    try {
      const geo = await this.fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=pt`);
      const loc = geo.results?.[0];
      if (!loc) return null;
      const w = await this.fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min&timezone=auto`);
      return {
        title: `Clima em ${loc.name}`,
        text: `Faz ${Math.round(w.current.temperature_2m)}°C agora com umidade de ${w.current.relative_humidity_2m}%. Mínima de ${Math.round(w.daily.temperature_2m_min[0])}°C e máxima de ${Math.round(w.daily.temperature_2m_max[0])}°C.`,
        source: 'Open-Meteo'
      };
    } catch { return null; }
  },

  // Busca Inteligente Combinada
  async orchestrate(query) {
    const qLower = query.toLowerCase();
    if (qLower.includes('tempo') || qLower.includes('clima') || qLower.includes('chover')) {
      const match = query.match(/em ([a-zA-ZÀ-ÿ\s]+)/i);
      const city = match ? match[1].trim() : 'São Paulo';
      const w = await this.weather(city);
      if (w) return w;
    }
    // Tenta primeiro DuckDuckGo
    const ddg = await this.duckduckgo(query);
    if (ddg) return ddg;
    // Fallback pra Wikipedia
    return await this.wikipedia(query);
  }
};
window.LuxSearch = LuxSearch;