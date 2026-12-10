/** PESTINHA - Aplicação: liga rosto, corpo 3D, voz, cérebro, memória e todos os botões */
(() => {
  const $ = id => document.getElementById(id);
  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : '');
  const STUDY_EVERY = 3 * 60 * 1000;      // estudo constante
  const INITIATIVE_EVERY = 5 * 60 * 1000;  // iniciativa
  const CHATTER_EVERY = 4 * 60 * 1000;     // falar sozinho

  const mem = new LuxMemory();
  const brain = new LuxBrain(mem, LuxSearch);
  const voice = new LuxVoice();
  const face = new LuxFace($('face'), () => onPet());
  const body = new LuxBody($('room'));

  let prefs = { auto: true, chat: true, study: true };
  let thinking = false;
  let shown = 0;            // identifica a última fala exibida
  let lastUser = 0;         // última vez que o usuário interagiu
  let ready = false;

  // ---------- estado visual ----------
  function setState(s) { face.setState(s); body.setState(s); }
  function setStatus(t) { $('status').textContent = t; }
  function refreshStatus() {
    const a = brain.affection;
    setStatus(`Pestinha · Nv ${a.level}`);
  }
  function mark(btn, on) {
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
  }

  // ---------- mostrar uma resposta ----------
  async function show(reply, { speak = true, rate = false } = {}) {
    const id = ++shown;
    const text = reply?.text || '';
    $('caption').textContent = text;

    const media = $('media');
    media.replaceChildren();
    for (const img of reply?.images || []) {
      if (!safeUrl(img.src)) continue;
      const a = document.createElement('a');
      a.href = safeUrl(img.url) || img.src;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      const el = document.createElement('img');
      el.src = img.src;
      el.alt = img.title || '';
      el.loading = 'lazy';
      a.append(el);
      media.append(a);
    }
    const links = $('links');
    links.replaceChildren();
    for (const l of reply?.links || []) {
      if (!safeUrl(l.url)) continue;
      const a = document.createElement('a');
      a.href = l.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = l.title || l.url;
      links.append(a);
    }
    $('rate').hidden = !rate;

    if (speak && text) {
      setState('speaking');
      try { await voice.speak(text); } catch (e) { /* sem voz: tudo bem */ }
    }
    if (id === shown && !thinking) setState('idle');
  }

  // ---------- conversa ----------
  async function send(raw) {
    const text = (raw || '').trim();
    if (!text || !ready) return;
    lastUser = Date.now();
    voice.stop();
    voice.busy = true;
    voice.pause();
    thinking = true;
    setState('thinking');
    let reply;
    try {
      reply = await brain.process(text);
    } catch (e) {
      console.error(e);
      reply = { text: 'Deu um nó nos meus circuitos. Tenta de novo, mestre!' };
    }
    thinking = false;
    refreshStatus();
    await show(reply, { rate: true });
    voice.busy = false;
    voice.listen();
  }

  // ---------- carinho ----------
  async function onPet() {
    if (!ready) return;
    lastUser = Date.now();
    const r = await brain.affection.pet();
    refreshStatus();
    let text = r.speech;
    if (r.leveledUp) text += ` Subimos de nível! Agora você é meu ${r.title}!`;
    show({ text });
  }

  // ---------- microfone ----------
  voice.onResult = said => { lastUser = Date.now(); send(said); };
  voice.onState = s => { if (!thinking && s === 'listening') setState('listening'); else if (!thinking && s === 'idle') setState('idle'); };
  voice.onError = msg => { mark($('mic'), false); show({ text: msg }, { speak: false }); };
  $('mic').addEventListener('click', () => {
    voice.unlock();
    if (!voice.rec) { show({ text: 'Este navegador não tem reconhecimento de voz. Dá para digitar!' }, { speak: false }); return; }
    voice.micOn = !voice.micOn;
    mark($('mic'), voice.micOn);
    if (voice.micOn) voice.listen(); else voice.pause();
  });

  // ---------- formulário ----------
  $('form').addEventListener('submit', e => {
    e.preventDefault();
    voice.unlock();
    const input = $('text');
    const v = input.value;
    input.value = '';
    send(v);
  });

  // ---------- avaliação ----------
  async function rate(good) {
    voice.stop();
    const r = await brain.feedback(good);
    refreshStatus();
    await show(r);
  }
  $('good').addEventListener('click', () => rate(true));
  $('bad').addEventListener('click', () => rate(false));

  // ---------- diálogos ----------
  document.querySelectorAll('dialog .close').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

  // --- 3D ---
  $('bodyBtn').addEventListener('click', () => {
    const on = !body.on;
    body.show(on);
    $('faceWrapper').hidden = on;
    mark($('bodyBtn'), on);
    if (on) body.setState('idle');
  });

  // --- Quarto ---
  const PLACES = [
    ['computer', 'Computador'], ['shelf', 'Estante'], ['window', 'Janela'], ['charger', 'Carregador'],
    ['board', 'Lousa'], ['bed', 'Cama'], ['toys', 'Brinquedos'], ['center', 'Centro']
  ];
  $('roomBtn').addEventListener('click', async () => {
    await brain.study.load();
    $('studyInfo').textContent = brain.study.report();
    const box = $('roomActs');
    box.replaceChildren();
    for (const [place, label] of PLACES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', () => {
        $('roomDlg').close();
        if (!body.on) $('bodyBtn').click();
        body.letters = brain.study.s.letters;
        body.go(place);
        show({ text: `Indo para: ${label.toLowerCase()}!` }, { speak: false });
      });
      box.append(b);
    }
    $('roomDlg').showModal();
  });

  // --- Aprender ---
  function renderPacks() {
    const box = $('packs');
    box.replaceChildren();
    for (const name of Object.keys(window.LUX_PACKS)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = name;
      b.addEventListener('click', async () => {
        if (!navigator.onLine) { $('learn').close(); show({ text: 'Preciso de internet para baixar pacotes.' }, { speak: false }); return; }
        const bar = $('progress');
        bar.value = 0;
        bar.hidden = false;
        $('learn').close();
        setState('thinking');
        let reply;
        try { reply = await brain.downloadPack(name, p => { bar.value = p; }); }
        catch (e) { reply = { text: 'Não consegui baixar o pacote agora.' }; }
        bar.hidden = true;
        setState('idle');
        refreshStatus();
        show(reply);
      });
      box.append(b);
    }
  }
  $('learnBtn').addEventListener('click', () => {
    renderPacks();
    $('learn').showModal();
  });

  async function learnRaw(raw, source) {
    const clean = (raw || '').trim();
    if (!clean) return show({ text: 'Não tem nada para eu ler ainda.' }, { speak: false });
    const n = await mem.learnText(clean, source);
    await brain.study.load();
    brain.study.read(clean.slice(0, 20000));
    await brain.study.save();
    await brain.affection.teachBonus();
    refreshStatus();
    show({ text: `Li tudo e guardei ${n} anotações de "${source}"!` });
  }
  $('learnPaste').addEventListener('click', async () => {
    const t = $('paste').value;
    $('learn').close();
    await learnRaw(t, 'texto colado');
    $('paste').value = '';
  });
  $('learnFile').addEventListener('click', () => $('textFile').click());
  $('textFile').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    $('learn').close();
    await learnRaw(await f.text(), f.name);
  });
  $('learnUrl').addEventListener('click', async () => {
    const url = $('url').value.trim();
    if (!/^https?:\/\//i.test(url)) { show({ text: 'Cole um link que comece com http:// ou https://' }, { speak: false }); return; }
    $('url').value = '';
    $('learn').close();
    setState('thinking');
    thinking = true;
    let reply;
    try { reply = await brain.learnLink(url); } catch (e) { reply = { text: 'Não consegui abrir esse link.' }; }
    thinking = false;
    refreshStatus();
    show(reply);
  });
  $('quiz').addEventListener('click', () => {
    $('learn').close();
    show(brain.quiz() || { text: 'Ainda não tenho perguntas salvas. Me ensina com: aprenda: pergunta = resposta!' });
  });

  // --- Ajustes ---
  const TOGGLES = [
    ['auto', 'Iniciativa', 'auto'],
    ['chat', 'Falar sozinho', 'chat'],
    ['studyTgl', 'Estudo constante', 'study']
  ];
  function paintToggles() {
    for (const [id, label, key] of TOGGLES) {
      const b = $(id);
      b.textContent = `${label}: ${prefs[key] ? 'ligado' : 'desligado'}`;
      mark(b, prefs[key]);
    }
  }
  for (const [id, , key] of TOGGLES) {
    $(id).addEventListener('click', async () => {
      prefs[key] = !prefs[key];
      paintToggles();
      await mem.set('prefs', prefs);
    });
  }
  function renderMemory() {
    const ul = $('memList');
    ul.replaceChildren();
    const rows = mem.items.slice(-40).reverse();
    if (!rows.length) {
      const li = document.createElement('li');
      li.textContent = 'Ainda não guardei nada. Me ensine algo!';
      ul.append(li);
    }
    for (const it of rows) {
      const li = document.createElement('li');
      const span = document.createElement('span');
      const body = it.answer ? `${it.text} → ${it.answer}` : it.text;
      span.textContent = `[${it.type}] ${body.length > 140 ? body.slice(0, 140) + '…' : body}`;
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = '✕';
      del.setAttribute('aria-label', 'Esquecer');
      del.addEventListener('click', async () => { await mem.remove(it.id); renderMemory(); });
      li.append(span, del);
      ul.append(li);
    }
  }
  $('setBtn').addEventListener('click', async () => {
    await brain.affection.load();
    $('bondInfo').textContent = brain.affection.report();
    paintToggles();
    renderMemory();
    $('settings').showModal();
  });
  $('export').addEventListener('click', async () => {
    const blob = new Blob([await mem.exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'pestinha-backup.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  $('import').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    $('settings').close();
    try {
      await mem.importData(JSON.parse(await f.text()));
      await brain.affection.load();
      await brain.study.load();
      refreshStatus();
      show({ text: 'Backup restaurado! Lembrei de tudo.' });
    } catch (err) {
      show({ text: 'Esse arquivo não é um backup válido do Pestinha.' }, { speak: false });
    }
  });
  $('wipe').addEventListener('click', async () => {
    if (!confirm('Apagar toda a memória do Pestinha? Isso não tem volta.')) return;
    await mem.clear();
    location.reload();
  });

  // --- Tela do computador (vídeos do YouTube) ---
  brain.onWatch = (id, title) => {
    $('screenTitle').textContent = title || 'Vídeo';
    $('screenFrame').src = 'https://www.youtube.com/embed/' + encodeURIComponent(id);
    $('screen').hidden = false;
    if (body.on) body.go('computer');
  };
  $('screenClose').addEventListener('click', () => {
    $('screenFrame').src = 'about:blank';
    $('screen').hidden = true;
  });

  // ---------- eventos do cérebro ----------
  brain.onTimer = msg => show({ text: msg });
  brain.onResearch = async () => {
    setState('thinking');
    if (body.on) body.go('computer');
  };

  // ---------- rotinas autônomas ----------
  const idle = () => ready && !thinking && !document.hidden && Date.now() - lastUser > 45000 && !voice.listening;

  setInterval(async () => {
    if (!prefs.study || !ready || document.hidden) return;
    try {
      const note = await brain.study.tick();
      body.letters = brain.study.s.letters;
      const found = await brain.explore().catch(() => null);
      if (!idle()) return;
      if (body.on) body.go(found ? 'shelf' : 'board');
      const r = found || (note ? { text: note.text } : null);
      if (r) show(r, { speak: prefs.chat });
    } catch (e) { console.warn(e); }
  }, STUDY_EVERY);

  setInterval(async () => {
    if (!prefs.auto || !idle()) return;
    try { show(await brain.initiative(), { speak: prefs.chat }); } catch (e) { console.warn(e); }
  }, INITIATIVE_EVERY);

  setInterval(async () => {
    if (!prefs.chat || !idle()) return;
    try { show(await brain.chatter()); } catch (e) { console.warn(e); }
  }, CHATTER_EVERY);

  addEventListener('online', async () => {
    if (!prefs.auto || !ready) return;
    try { const r = await brain.studyPending(); if (r) show(r, { speak: prefs.chat }); } catch (e) { /* tenta depois */ }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) voice.listen(); });

  // ---------- iniciar ----------
  async function init() {
    try {
      await mem.ready;
      await brain.affection.ready;
      await brain.study.load();
      prefs = { ...prefs, ...(await mem.get('prefs', {})) };
      body.letters = brain.study.s.letters;
    } catch (e) { console.warn('Iniciando sem memória permanente:', e); }
    paintToggles();
    ready = true;
    refreshStatus();
    const name = await mem.get('name').catch(() => null);
    if (name) $('caption').textContent = `Oi, ${name}! Toque no microfone, digite algo ou passe a mão na cabeça dele!`;
  }
  init();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
