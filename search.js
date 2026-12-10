/** PESTINHA - Pesquisa aberta multi-fonte: Wikipedia, DuckDuckGo, Open-Meteo */
const LuxSearch = {
  async json(base, params, ms = 8000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(base + '?' + new URLSearchParams(params), { signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally { clearTimeout(timer); }
  },

  async wiki(query, lang = 'pt') {
    try {
      const data = await this.json(`https://${lang}.wikipedia.org/w/api.php`, {
        action: 'query', format: 'json', origin: '*', generator: 'search',
        gsrsearch: query, gsrlimit: 2, prop: 'extracts|pageimages|info', inprop: 'url',
        exintro: 1, explaintext: 1, piprop: 'thumbnail', pithumbsize: 600
      });
      return Object.values(data.query?.pages || {})
        .sort((a, b) => a.index - b.index)
        .filter(p => p.extract)
        .map(p => ({ title: p.title, text: p.extract.trim(), url: p.fullurl, image: p.thumbnail?.source }));
    } catch { return []; }
  },

  async ddg(query) {
    try {
      const data = await this.json('https://api.duckduckgo.com/', { q: query, format: 'json', no_html: 1, skip_disambig: 1 });
      if (data.AbstractText) {
        return { title: data.Heading, text: data.AbstractText, url: data.AbstractURL };
      }
    } catch {}
    return null;
  },

  async weather(city) {
    try {
      const geo = await this.json('https://geocoding-api.open-meteo.com/v1/search', { name: city, count: 1, language: 'pt' });
      const place = geo.results?.[0];
      if (!place) return null;
      const w = await this.json('https://api.open-meteo.com/v1/forecast', {
        latitude: place.latitude, longitude: place.longitude, timezone: 'auto', forecast_days: 1,
        current: 'temperature_2m,apparent_temperature', daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max'
      });
      return `Em ${place.name} faz ${Math.round(w.current.temperature_2m)} graus agora, com sensacao de ${Math.round(w.current.apparent_temperature)}. ` +
        `Hoje vai de ${Math.round(w.daily.temperature_2m_min[0])} a ${Math.round(w.daily.temperature_2m_max[0])} graus, ` +
        `com ${w.daily.precipitation_probability_max[0]}% de chance de chuva.`;
    } catch { return null; }
  }
};
window.LuxSearch = LuxSearch;