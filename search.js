/** LUX - Pesquisa em fontes abertas, sem chave: Wikipédia, Wikimedia Commons e Open-Meteo */
const LuxSearch = {
  async json(base, params) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    try {
      const res = await fetch(base + '?' + new URLSearchParams(params), { signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally { clearTimeout(timer); }
  },

  async wiki(query, lang = 'pt') {
    const data = await this.json(`https://${lang}.wikipedia.org/w/api.php`, {
      action: 'query', format: 'json', origin: '*', generator: 'search',
      gsrsearch: query, gsrlimit: 3, prop: 'extracts|pageimages|info', inprop: 'url',
      exintro: 1, explaintext: 1, exlimit: 3, piprop: 'thumbnail', pithumbsize: 600
    });
    return Object.values(data.query?.pages || {})
      .sort((a, b) => a.index - b.index)
      .filter(p => p.extract)
      .map(p => ({ title: p.title, text: p.extract.trim(), url: p.fullurl, image: p.thumbnail?.source }));
  },

  async images(query, limit = 6) {
    const data = await this.json('https://commons.wikimedia.org/w/api.php', {
      action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: 6,
      gsrsearch: query + ' filetype:bitmap', gsrlimit: limit,
      prop: 'imageinfo', iiprop: 'url', iiurlwidth: 500
    });
    return Object.values(data.query?.pages || {})
      .sort((a, b) => a.index - b.index)
      .map(p => ({ src: p.imageinfo?.[0]?.thumburl, url: p.imageinfo?.[0]?.descriptionurl, title: p.title.replace(/^File:|\.\w+$/g, '') }))
      .filter(i => i.src);
  },

  async weather(city) {
    const geo = await this.json('https://geocoding-api.open-meteo.com/v1/search', { name: city, count: 1, language: 'pt' });
    const place = geo.results?.[0];
    if (!place) return null;
    const w = await this.json('https://api.open-meteo.com/v1/forecast', {
      latitude: place.latitude, longitude: place.longitude, timezone: 'auto', forecast_days: 1,
      current: 'temperature_2m,apparent_temperature', daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    });
    return `Em ${place.name} faz ${Math.round(w.current.temperature_2m)} graus agora, sensação de ${Math.round(w.current.apparent_temperature)}. ` +
      `Hoje vai de ${Math.round(w.daily.temperature_2m_min[0])} a ${Math.round(w.daily.temperature_2m_max[0])}, ` +
      `com ${w.daily.precipitation_probability_max[0]}% de chance de chuva.`;
  }
};
window.LuxSearch = LuxSearch;
