(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const app = $('#app');
  const screenRoot = $('#screenRoot');
  const API = 'https://www.cheapshark.com/api/1.0';
  const STORE = 'https://www.cheapshark.com';
  const STEAM = 'https://store.steampowered.com/api/appdetails';
  const PROXIES = [
    url => `https://corsproxy.io/?url=${encodeURIComponent(url)}`,
    url => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`
  ];
  const KEYS = { wish: 'exp_wishlist_v2', prefs: 'exp_preferences', profile: 'exp_profile_v2', meta: 'exp_meta_v2' };
  const themes = [
    { id: 'oled', label: 'OLED', icon: 'moon' },
    { id: 'white', label: 'Branco', icon: 'sun' },
    { id: 'sakura', label: 'Sakura', icon: 'flower' }
  ];
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (_) { notify('O armazenamento do navegador está cheio.'); return false; }
  };
  const legacySnapshots = read('exp_wish_snap', {}) || {};
  const legacyWishlist = (read('exp_wishlist', []) || []).map(id => {
    const snapshot = legacySnapshots[String(id)] || {};
    return {
      id: String(id), title: snapshot.title || `Jogo ${id}`,
      thumb: snapshot.thumb || '', appId: snapshot.steamAppID || '',
      price: snapshot.price != null && Number.isFinite(+snapshot.price) ? +snapshot.price : null
    };
  });
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const money = value => {
    const n = Number(value);
    return Number.isFinite(n) ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' }).format(n) : '—';
  };
  const state = {
    wish: read(KEYS.wish, null) || legacyWishlist,
    prefs: { theme: read('exp_theme', 'oled'), compact: false, motion: true, ...(read(KEYS.prefs, {}) || {}) },
    profile: { name: '', avatar: '', ...(read(KEYS.profile, read('exp_profile', {}) || {}) || {}) },
    meta: read(KEYS.meta, {}) || {},
    stores: {},
    routeToken: 0,
    dealToken: 0,
    page: 0,
    busy: false,
    searchTerm: '',
    sort: 'DealRating'
  };
  let islandTimer;

  function notify(message, type = 'ok') {
    const island = $('#island');
    $('#islandText').textContent = message;
    island.dataset.type = type;
    island.hidden = false;
    clearTimeout(islandTimer);
    islandTimer = setTimeout(() => { island.hidden = true; }, 3400);
  }

  async function fetchJson(url, { timeout = 7000 } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function api(path, params = {}) {
    const url = new URL(API + path);
    Object.entries(params).forEach(([key, value]) => {
      if (value !== '' && value != null) url.searchParams.set(key, value);
    });
    return fetchJson(url);
  }

  async function proxyJson(url) {
    let lastError;
    for (const proxy of PROXIES) {
      try { return await fetchJson(proxy(url), { timeout: 5000 }); }
      catch (error) { lastError = error; }
    }
    throw lastError || new Error('Metadados temporariamente indisponíveis');
  }

  const steamHeader = id => `https://cdn.cloudflare.steamstatic.com/steam/apps/${encodeURIComponent(id)}/header.jpg`;
  const cheapCover = game => game.thumb || '';
  const normalizeDescription = html => {
    const node = document.createElement('div');
    node.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n');
    return (node.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  };
  const metaFresh = entry => entry && Date.now() - entry.time < 7 * 86400000;
  const metaRequests = new Map();
  const metaQueue = [];
  let activeMeta = 0;
  function runMetaQueue() {
    while (activeMeta < 2 && metaQueue.length) {
      const job = metaQueue.shift();
      activeMeta++;
      job().finally(() => { activeMeta--; runMetaQueue(); });
    }
  }
  function getMetadata(appId) {
    const id = String(appId || '');
    if (!id || id === '0') return Promise.resolve(null);
    if (metaFresh(state.meta[id])) return Promise.resolve(state.meta[id].data);
    if (metaRequests.has(id)) return metaRequests.get(id);
    const request = new Promise((resolve, reject) => {
      metaQueue.push(async () => {
        try {
          const target = `${STEAM}?appids=${encodeURIComponent(id)}&l=brazilian&cc=br`;
          const json = await proxyJson(target);
          const raw = json?.[id]?.data;
          if (!json?.[id]?.success || !raw) throw new Error('Sem metadados para este jogo');
          const data = {
            name: raw.name || '',
            description: normalizeDescription(raw.short_description || raw.about_the_game || ''),
            genres: (raw.genres || []).map(item => item.description).filter(Boolean).slice(0, 4),
            release: raw.release_date?.date || '',
            developers: (raw.developers || []).slice(0, 3),
            background: raw.background || raw.header_image || '',
            price: raw.price_overview?.final_formatted || ''
          };
          state.meta[id] = { time: Date.now(), data };
          write(KEYS.meta, state.meta);
          resolve(data);
        } catch (error) {
          reject(error);
        } finally {
          metaRequests.delete(id);
        }
      });
      runMetaQueue();
    });
    metaRequests.set(id, request);
    return request;
  }

  async function loadStores() {
    try {
      const stores = await api('/stores');
      stores.forEach(store => { state.stores[store.storeID] = store.storeName; });
    } catch (_) {
      // Loja é um rótulo auxiliar; ofertas continuam disponíveis sem esta chamada.
    }
  }
  const storeName = id => state.stores[id] || 'Loja parceira';
  const liked = id => state.wish.some(item => item.id === String(id));
  function toggleWish(game) {
    const id = String(game.gameID);
    if (liked(id)) {
      state.wish = state.wish.filter(item => item.id !== id);
      notify('Removido da sua lista.');
    } else {
      state.wish.unshift({
        id, title: game.title || game.external || `Jogo ${id}`,
        thumb: game.thumb || '', appId: game.steamAppID || '',
        price: Number.isFinite(+game.salePrice) ? +game.salePrice : Number.isFinite(+game.cheapest) ? +game.cheapest : null,
        storeID: game.storeID || ''
      });
      notify('Salvo na sua lista.');
    }
    write(KEYS.wish, state.wish);
    updateWishCount();
    $$('[data-wish]').forEach(button => {
      const on = liked(button.dataset.wish);
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('aria-label', on ? 'Remover da lista' : 'Adicionar à lista');
    });
  }
  function updateWishCount() {
    const badge = $('#wishCount');
    badge.textContent = String(state.wish.length);
    badge.hidden = !state.wish.length;
  }
  function cardMarkup(game) {
    const id = String(game.gameID);
    const title = game.title || game.external || 'Jogo';
    const image = cheapCover(game) || (game.steamAppID ? steamHeader(game.steamAppID) : '');
    const price = Number(game.salePrice ?? game.cheapest);
    const retail = Number(game.normalPrice);
    const discount = Math.round(Number(game.savings) || 0);
    const imgAlt = `Capa: ${title}`;
    return `<article class="game-card glass" data-app="${esc(game.steamAppID || '')}">
      <a class="cover-link" href="#/game/${encodeURIComponent(id)}" aria-label="Ver ${esc(title)}">
        <img src="${esc(image)}" alt="${esc(imgAlt)}" loading="lazy" decoding="async" width="460" height="215" data-fallback="">
        ${discount > 0 ? `<span class="discount">-${discount}%</span>` : ''}
      </a>
      <button class="card-wish" type="button" data-wish="${esc(id)}" aria-pressed="${liked(id)}" aria-label="${liked(id) ? 'Remover da lista' : 'Adicionar à lista'}">${icon('heart')}</button>
      <div class="card-body">
        <h3 class="card-title"><a href="#/game/${encodeURIComponent(id)}">${esc(title)}</a></h3>
        <p class="card-description" data-description>Detalhes carregados quando o jogo aparecer na tela.</p>
        <div class="card-bottom"><div><span class="old-price">${discount > 0 ? money(retail) : ''}</span><div class="price">${money(price)}</div><div class="store-name">${esc(storeName(game.storeID))}</div></div></div>
      </div>
    </article>`;
  }

  function observeMetadata(root = app) {
    const cards = $$('[data-app]', root);
    if (!('IntersectionObserver' in window)) {
      cards.forEach(card => enrichCard(card));
      return;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        enrichCard(entry.target);
      });
    }, { rootMargin: '250px' });
    cards.forEach(card => observer.observe(card));
  }
  async function enrichCard(card) {
    const id = card.dataset.app;
    if (!id) return;
    try {
      const data = await getMetadata(id);
      if (card.isConnected && data?.description) $('[data-description]', card).textContent = data.description;
    } catch (_) {
      if (card.isConnected) $('[data-description]', card).textContent = 'Veja os detalhes deste jogo.';
    }
  }

  function skeletonGrid(count = 8) {
    return Array.from({ length: count }, () => '<div class="skeleton" aria-hidden="true"></div>').join('');
  }
  function stateMessage(title, text, action = '') {
    return `<div class="empty glass">${icon('spark')}<h2>${esc(title)}</h2><p>${esc(text)}</p>${action}</div>`;
  }
  function headerSection(title, subtitle = '', right = '') {
    return `<div class="section-head"><div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div>${right}</div>`;
  }
  function renderHome() {
    const token = ++state.routeToken;
    state.page = 0;
    app.innerHTML = `
      <section class="hero glass">
        <div class="hero-copy">
          <div class="eyebrow">${icon('spark')} SEU PRÓXIMO JOGO, MAIS PERTO</div>
          <h1>Grandes jogos.<br><span>Preços melhores.</span></h1>
          <p>Explore ofertas de lojas de PC, compare preços e guarde os jogos que quer acompanhar.</p>
          <div class="hero-stats"><span class="stat-chip"><b>Ofertas</b> atualizadas ao vivo</span><span class="stat-chip"><b>Wishlist</b> neste dispositivo</span><span class="stat-chip"><b>OLED · Branco · Sakura</b></span></div>
        </div>
      </section>
      ${headerSection('Em oferta agora', 'Uma seleção atualizada de ofertas para PC.', `<div class="controls"><select id="sortSelect" class="select" aria-label="Ordenar ofertas"><option value="DealRating">Recomendadas</option><option value="Savings">Maior desconto</option><option value="Price">Menor preço</option><option value="Metacritic">Metacritic</option></select></div>`)}
      <div class="game-grid" id="gameGrid" aria-live="polite" aria-busy="true">${skeletonGrid()}</div>
      <div class="load-more"><button class="button" id="moreButton" type="button" hidden>Carregar mais</button></div>`;
    $('#sortSelect').value = state.sort;
    $('#sortSelect').addEventListener('change', event => {
      state.sort = event.target.value;
      state.dealToken++;
      state.busy = false;
      loadDeals(true);
    });
    $('#moreButton').addEventListener('click', () => loadDeals(false));
    loadDeals(true, token);
  }
  async function loadDeals(reset, token = state.routeToken) {
    const grid = $('#gameGrid');
    const more = $('#moreButton');
    if (!grid || state.busy) return;
    state.busy = true;
    if (reset) state.dealToken++;
    const requestToken = state.dealToken;
    if (reset) {
      state.page = 0;
      grid.innerHTML = skeletonGrid();
    }
    more.hidden = true;
    grid.setAttribute('aria-busy', 'true');
    try {
      const deals = await api('/deals', {
        pageNumber: state.page, pageSize: 24, sortBy: state.sort, desc: state.sort === 'Price' ? 0 : 1,
        onSale: 1, upperPrice: 1000
      });
      if (token !== state.routeToken || requestToken !== state.dealToken) return;
      if (reset) grid.innerHTML = '';
      if (!Array.isArray(deals) || !deals.length) {
        if (reset) grid.innerHTML = stateMessage('Nenhuma oferta por aqui', 'Tente outra ordenação ou volte mais tarde.');
        return;
      }
      const fragment = document.createElement('div');
      fragment.innerHTML = deals.map(cardMarkup).join('');
      while (fragment.firstElementChild) grid.appendChild(fragment.firstElementChild);
      state.page++;
      observeMetadata(grid);
      more.hidden = deals.length < 24;
    } catch (error) {
      if (token !== state.routeToken || requestToken !== state.dealToken) return;
      grid.innerHTML = `<div class="error-box glass">${icon('spark')}<h2>Não foi possível carregar as ofertas</h2><p>Confira sua conexão e tente novamente.</p><button class="button button-primary" id="retryDeals" type="button">Tentar novamente</button></div>`;
      $('#retryDeals').addEventListener('click', () => loadDeals(true));
    } finally {
      if (requestToken === state.dealToken) {
        state.busy = false;
        if (token === state.routeToken) grid.setAttribute('aria-busy', 'false');
      }
    }
  }

  async function renderSearch(term) {
    const token = ++state.routeToken;
    app.innerHTML = `<h1 class="page-heading">Busca</h1>${headerSection(`Resultados para “${esc(term)}”`)}<div class="game-grid" id="gameGrid" aria-busy="true">${skeletonGrid(6)}</div>`;
    try {
      const games = await api('/games', { title: term, limit: 24 });
      if (token !== state.routeToken) return;
      const grid = $('#gameGrid');
      if (!games.length) grid.innerHTML = stateMessage('Nenhum jogo encontrado', 'Experimente outro título ou uma busca mais curta.');
      else {
        grid.innerHTML = games.map(game => cardMarkup({ ...game, title: game.external, salePrice: game.cheapest, normalPrice: game.cheapest })).join('');
        observeMetadata(grid);
      }
      grid.setAttribute('aria-busy', 'false');
    } catch (_) {
      const grid = $('#gameGrid');
      if (token === state.routeToken && grid) grid.innerHTML = stateMessage('Busca indisponível', 'Não conseguimos consultar a busca agora.');
    }
  }

  async function renderGame(id) {
    const token = ++state.routeToken;
    app.innerHTML = `<div class="game-grid">${skeletonGrid(3)}</div>`;
    try {
      const result = await api('/games', { id });
      if (token !== state.routeToken) return;
      const info = result?.info;
      if (!info) throw new Error('not-found');
      const deals = (result.deals || []).slice().sort((a, b) => Number(a.price) - Number(b.price));
      const best = deals[0];
      const appId = info.steamAppID && info.steamAppID !== '0' ? String(info.steamAppID) : '';
      const background = appId ? steamHeader(appId) : info.thumb;
      app.innerHTML = `<article class="game-detail">
        <header class="detail-hero glass" style="--detail-bg:url('${esc(background || '')}')"><h1 class="detail-title">${esc(info.title)}</h1></header>
        <div class="detail-main">
          <section class="panel glass"><div class="metadata" id="gameGenres"><span class="tag">Carregando metadados…</span></div><h2>Sobre o jogo</h2><p id="gameDescription">Buscando informações da loja.</p></section>
          <section class="panel glass"><h2>Detalhes</h2><p id="gameFacts">Metadados da loja serão carregados aqui.</p><button class="button button-sm" id="retryMetadata" type="button">Recarregar metadados</button></section>
        </div>
        <aside class="detail-aside">
          <section class="panel glass"><h2>Melhor preço encontrado</h2><div class="detail-price">${best ? money(best.price) : '—'}<small>${best ? esc(storeName(best.storeID)) : 'Sem ofertas ativas neste momento'}</small></div>
            ${best ? `<a class="button button-primary" style="width:100%;margin-top:16px" href="${STORE}/redirect?dealID=${encodeURIComponent(best.dealID)}" target="_blank" rel="noopener noreferrer sponsored">Ver oferta ${icon('external')}</a>` : ''}
            <button class="button" id="detailWish" type="button" style="width:100%;margin-top:9px" aria-pressed="${liked(id)}">${icon('heart')} ${liked(id) ? 'Salvo na lista' : 'Salvar na lista'}</button>
          </section>
          ${deals.length ? `<section class="panel glass"><h2>Comparar lojas</h2><ul class="store-list">${deals.slice(0, 8).map(deal => `<li class="store-row"><span><strong>${esc(storeName(deal.storeID))}</strong><small>${Math.round(Number(deal.savings) || 0)}% de desconto</small></span><span><strong>${money(deal.price)}</strong><a class="button button-sm" href="${STORE}/redirect?dealID=${encodeURIComponent(deal.dealID)}" target="_blank" rel="noopener noreferrer sponsored" aria-label="Ver oferta na loja">${icon('external')}</a></span></li>`).join('')}</ul></section>` : ''}
        </aside>
      </article>`;
      const game = { ...info, gameID: id, title: info.title, salePrice: best?.price, storeID: best?.storeID };
      $('#detailWish').addEventListener('click', () => { toggleWish(game); $('#detailWish').setAttribute('aria-pressed', String(liked(id))); $('#detailWish').innerHTML = `${icon('heart')} ${liked(id) ? 'Salvo na lista' : 'Salvar na lista'}`; });
      const loadMeta = async () => {
        $('#gameDescription').textContent = 'Carregando informações…';
        try {
          if (!appId) throw new Error('Jogo sem identificador Steam associado');
          const data = await getMetadata(appId);
          if (token !== state.routeToken) return;
          $('#gameDescription').textContent = data.description || 'Descrição não fornecida pela loja.';
          $('#gameGenres').innerHTML = (data.genres.length ? data.genres : ['Jogo para PC']).map(genre => `<span class="tag">${esc(genre)}</span>`).join('');
          $('#gameFacts').textContent = [data.release && `Lançamento: ${data.release}`, data.developers.length && `Desenvolvido por: ${data.developers.join(', ')}`, data.price && `Preço Steam: ${data.price}`].filter(Boolean).join(' · ') || 'Informações adicionais não disponíveis.';
        } catch (_) {
          if (token !== state.routeToken) return;
          $('#gameDescription').textContent = 'Os metadados não responderam. Tente novamente; ofertas e preços continuam disponíveis.';
          $('#gameGenres').innerHTML = '<span class="tag">Metadados temporariamente indisponíveis</span>';
          $('#gameFacts').textContent = 'Não foi possível acessar a loja de metadados neste momento.';
        }
      };
      $('#retryMetadata').addEventListener('click', () => {
        if (appId) delete state.meta[appId];
        loadMeta();
      });
      loadMeta();
    } catch (error) {
      if (token !== state.routeToken) return;
      app.innerHTML = stateMessage(error.message === 'not-found' ? 'Jogo não encontrado' : 'Não foi possível abrir o jogo', 'Volte para a vitrine e tente novamente.', '<a class="button button-primary" href="#/">Explorar ofertas</a>');
    }
  }

  async function renderWishlist() {
    const token = ++state.routeToken;
    app.innerHTML = `<h1 class="page-heading">Sua lista</h1><p style="color:var(--muted);margin:-4px 0 22px">Seus jogos favoritos, guardados neste dispositivo.</p><div class="wishlist-list" id="wishlistList"></div>`;
    const list = $('#wishlistList');
    if (!state.wish.length) {
      list.innerHTML = stateMessage('Sua lista está vazia', 'Toque no coração em qualquer jogo para guardá-lo aqui.', '<a class="button button-primary" href="#/">Explorar jogos</a>');
      return;
    }
    list.innerHTML = state.wish.map(item => `<article class="wish-row glass" data-wish-row="${esc(item.id)}">
      <a href="#/game/${encodeURIComponent(item.id)}"><img src="${esc(item.thumb || (item.appId ? steamHeader(item.appId) : ''))}" alt="" loading="lazy" decoding="async" width="460" height="215"></a>
      <div><h2><a href="#/game/${encodeURIComponent(item.id)}">${esc(item.title)}</a></h2><p>${item.price == null ? 'Preço salvo indisponível' : `Preço quando salvou: ${money(item.price)}`}</p></div>
      <button class="button button-sm wish-remove" type="button" data-remove="${esc(item.id)}">Remover</button>
    </article>`).join('');
    try {
      const chunks = [];
      for (let i = 0; i < state.wish.length; i += 25) chunks.push(state.wish.slice(i, i + 25));
      for (const chunk of chunks) {
        const fresh = await api('/games', { ids: chunk.map(item => item.id).join(',') });
        if (token !== state.routeToken) return;
        Object.entries(fresh || {}).forEach(([id, game]) => {
          const item = state.wish.find(entry => entry.id === id);
          const row = $(`[data-wish-row="${CSS.escape(id)}"]`, list);
          if (item && game?.info && row) {
            item.title = game.info.title || item.title;
            item.thumb = game.info.thumb || item.thumb;
            const title = $('h2', row);
            title.innerHTML = `<a href="#/game/${encodeURIComponent(id)}">${esc(item.title)}</a>`;
            const image = $('img', row);
            if (item.thumb && image) image.src = item.thumb;
          }
        });
      }
      write(KEYS.wish, state.wish);
    } catch (_) {
      notify('Alguns preços da sua lista não puderam ser atualizados.', 'error');
    }
  }

  function route() {
    const raw = location.hash.slice(1) || '/';
    const [path] = raw.split('?');
    const segments = path.split('/').filter(Boolean).map(decodeURIComponent);
    if (segments[0] === 'game' && segments[1]) renderGame(segments[1]);
    else if (segments[0] === 'wishlist') renderWishlist();
    else if (segments[0] === 'search' && segments[1]) renderSearch(segments[1]);
    else renderHome();
    $$('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.route === (segments[0] || 'home')));
    window.scrollTo({ top: 0, behavior: state.prefs.motion ? 'smooth' : 'instant' });
    app.focus({ preventScroll: true });
  }

  function applyPreferences() {
    const theme = themes.some(item => item.id === state.prefs.theme) ? state.prefs.theme : 'oled';
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('reduce-motion', !state.prefs.motion);
    document.documentElement.dataset.density = state.prefs.compact ? 'compact' : 'comfortable';
    $('meta[name="theme-color"]').content = theme === 'white' ? '#f4f5f8' : theme === 'sakura' ? '#fff6f8' : '#08090d';
    write(KEYS.prefs, state.prefs);
  }
  function openScreen(title, body, { wide = false } = {}) {
    screenRoot.innerHTML = `<div class="screen-backdrop" data-screen-backdrop><section class="screen glass ${wide ? 'screen-wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="screenTitle">
      <header class="screen-head"><h2 id="screenTitle">${title}</h2><button class="screen-close" type="button" data-screen-close aria-label="Fechar">${icon('close')}</button></header>${body}</section></div>`;
    const backdrop = $('[data-screen-backdrop]', screenRoot);
    const close = () => { screenRoot.replaceChildren(); document.body.style.overflow = ''; };
    document.body.style.overflow = 'hidden';
    $('[data-screen-close]', backdrop).addEventListener('click', close);
    backdrop.addEventListener('click', event => { if (event.target === backdrop) close(); });
    backdrop.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
    $('[data-screen-close]', backdrop).focus();
    return { backdrop, close };
  }

  function openSettings() {
    const themeChoices = themes.map(theme => `<button class="theme-choice" type="button" data-theme-choice="${theme.id}" aria-pressed="${state.prefs.theme === theme.id}"><span class="theme-swatch ${theme.id}"></span>${icon(theme.icon)}${theme.label}</button>`).join('');
    const { backdrop, close } = openScreen('Personalizar experiência', `
      <p style="color:var(--muted);margin:-8px 0 16px">Ajuste a aparência e o comportamento da vitrine.</p>
      <div class="field"><label>Tema</label><div class="theme-options">${themeChoices}</div></div>
      <div class="setting-line"><span><strong>Movimento suave</strong><small>Reduz animações ao desativar.</small></span><input id="motionToggle" class="switch" type="checkbox" ${state.prefs.motion ? 'checked' : ''}></div>
      <div class="setting-line"><span><strong>Interface compacta</strong><small>Mostra mais jogos por linha.</small></span><input id="compactToggle" class="switch" type="checkbox" ${state.prefs.compact ? 'checked' : ''}></div>
      <div class="screen-actions"><button class="button button-primary" id="settingsDone" type="button">Concluído</button></div>`);
    $$('[data-theme-choice]', backdrop).forEach(button => button.addEventListener('click', () => {
      state.prefs.theme = button.dataset.themeChoice;
      $$('[data-theme-choice]', backdrop).forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
      applyPreferences();
    }));
    $('#motionToggle', backdrop).addEventListener('change', event => { state.prefs.motion = event.target.checked; applyPreferences(); });
    $('#compactToggle', backdrop).addEventListener('change', event => { state.prefs.compact = event.target.checked; applyPreferences(); });
    $('#settingsDone', backdrop).addEventListener('click', close);
  }

  const avatarSources = {
    anime: async () => {
      const data = await fetchJson('https://api.jikan.moe/v4/top/characters?limit=18');
      return (data.data || []).map(item => ({ name: item.name, url: item.images?.jpg?.image_url })).filter(item => item.url);
    },
    ilustracoes: async () => Array.from({ length: 18 }, (_, i) => ({
      name: `Ilustração ${i + 1}`,
      url: `https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(`xp-avatar-${i + 11}`)}`
    })),
    filmes: async () => Array.from({ length: 18 }, (_, i) => ({
      name: `Retrato ${i + 1}`,
      url: `https://images.unsplash.com/photo-${[
        '1534528741775-53994a69daeb','1500648767791-00dcc994a43e','1531123897727-8f129e1688ce',
        '1506794778202-cad84cf45f1d','1524504388940-b1c1722653e1','1508214751196-bcfd4ca60f91'
      ][i % 6]}?auto=format&fit=crop&w=256&h=256&q=75`
    }))
  };
  function openProfile() {
    let draft = { ...state.profile };
    const { backdrop, close } = openScreen('Seu perfil', `
      <div class="profile-top"><div class="profile-avatar" id="profilePreview">${draft.avatar ? `<img src="${esc(draft.avatar)}" alt="">` : icon('user')}</div><div><strong id="profileNamePreview">${esc(draft.name || 'Seu perfil')}</strong><p style="margin:3px 0;color:var(--muted);font-size:12px">Personalize seu espaço.</p></div></div>
      <div class="field"><label for="profileName">Nome</label><input id="profileName" maxlength="30" value="${esc(draft.name)}" placeholder="Como quer ser chamado?"></div>
      <div class="field"><label for="avatarUrl">URL de imagem</label><div style="display:flex;gap:8px"><input id="avatarUrl" type="url" placeholder="https://..."><button class="button" id="useAvatarUrl" type="button">Usar</button></div></div>
      <div class="field"><label>Galeria pública</label><div class="avatar-categories">${[['anime','Anime'],['filmes','Retratos'],['ilustracoes','Ilustrações']].map(([id,label]) => `<button class="button button-sm" type="button" data-avatar-source="${id}">${label}</button>`).join('')}</div></div>
      <div class="avatar-grid" id="avatarGrid" aria-live="polite"></div><p id="avatarStatus" style="color:var(--muted);font-size:12px"></p>
      <div class="screen-actions"><button class="button" id="profileCancel" type="button">Cancelar</button><button class="button button-primary" id="profileSave" type="button">Salvar perfil</button></div>`, { wide: true });
    const preview = $('#profilePreview', backdrop);
    const renderPreview = () => {
      preview.innerHTML = draft.avatar ? `<img src="${esc(draft.avatar)}" alt="">` : icon('user');
      $('#profileNamePreview', backdrop).textContent = draft.name || 'Seu perfil';
    };
    $('#profileName', backdrop).addEventListener('input', event => { draft.name = event.target.value.trim(); renderPreview(); });
    $('#useAvatarUrl', backdrop).addEventListener('click', () => {
      const url = $('#avatarUrl', backdrop).value.trim();
      if (!/^https?:\/\//i.test(url)) { notify('Use um endereço de imagem http ou https.', 'error'); return; }
      draft.avatar = url; renderPreview();
    });
    $$('[data-avatar-source]', backdrop).forEach(button => button.addEventListener('click', async () => {
      const grid = $('#avatarGrid', backdrop);
      const status = $('#avatarStatus', backdrop);
      status.textContent = 'Carregando imagens…';
      grid.innerHTML = '';
      try {
        const items = await avatarSources[button.dataset.avatarSource]();
        items.forEach(item => {
          const choice = document.createElement('button');
          choice.type = 'button'; choice.className = 'avatar-choice'; choice.title = item.name;
          choice.setAttribute('aria-label', `Usar ${item.name}`);
          const image = document.createElement('img');
          image.src = item.url; image.alt = item.name; image.loading = 'lazy'; image.referrerPolicy = 'no-referrer';
          choice.appendChild(image);
          choice.addEventListener('click', () => {
            draft.avatar = item.url;
            $$('.avatar-choice', grid).forEach(other => other.setAttribute('aria-pressed', String(other === choice)));
            renderPreview();
          });
          grid.appendChild(choice);
        });
        status.textContent = items.length ? `${items.length} imagens disponíveis. ` : 'Nenhuma imagem disponível.';
      } catch (_) {
        status.textContent = 'A galeria não respondeu. Tente outra categoria.';
      }
    }));
    $('#profileCancel', backdrop).addEventListener('click', close);
    $('#profileSave', backdrop).addEventListener('click', () => {
      state.profile = draft;
      if (write(KEYS.profile, state.profile)) { updateProfileButton(); notify('Perfil salvo neste dispositivo.'); }
      close();
    });
  }
  function updateProfileButton() {
    const button = $('#profileOpen');
    if (state.profile.avatar) button.innerHTML = `<img src="${esc(state.profile.avatar)}" alt="">`;
    else if (state.profile.name) button.textContent = state.profile.name[0].toUpperCase();
    else button.innerHTML = icon('user');
    button.setAttribute('aria-label', state.profile.name ? `Perfil de ${state.profile.name}` : 'Abrir perfil');
  }

  $('#searchForm').addEventListener('submit', event => {
    event.preventDefault();
    const term = $('#query').value.trim();
    if (term.length >= 2) location.hash = `#/search/${encodeURIComponent(term)}`;
  });
  $('#settingsOpen').addEventListener('click', openSettings);
  $('#profileOpen').addEventListener('click', openProfile);
  document.addEventListener('click', event => {
    const wishButton = event.target.closest('[data-wish]');
    if (wishButton) {
      event.preventDefault();
      const card = wishButton.closest('.game-card');
      const title = $('h3', card)?.textContent || 'Jogo';
      const image = $('img', card)?.src || '';
      const appId = card.dataset.app || '';
      const price = $('.price', card)?.textContent.replace(/[^\d,.-]/g, '').replace(',', '.');
      toggleWish({ gameID: wishButton.dataset.wish, title, thumb: image, steamAppID: appId, cheapest: price });
      return;
    }
    const removeButton = event.target.closest('[data-remove]');
    if (removeButton) {
      state.wish = state.wish.filter(item => item.id !== removeButton.dataset.remove);
      write(KEYS.wish, state.wish); updateWishCount();
      removeButton.closest('.wish-row')?.remove();
      if (!state.wish.length) renderWishlist();
    }
  });
  window.addEventListener('hashchange', route);

  (async () => {
    applyPreferences();
    updateWishCount();
    updateProfileButton();
    await loadStores();
    route();
  })();
})();
