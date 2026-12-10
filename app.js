/** PESTINHA - Integracao principal com suporte ao Quarto Gamer 3D */
(() => {
  const $ = id => document.getElementById(id);
  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : '');

  const mem = new LuxMemory();
  const brain = new LuxBrain(mem, LuxSearch);
  const voice = new LuxVoice();
  const face = new LuxFace($('face'), () => onPet());
  const body = new LuxBody($('room'));

  let prefs = { auto: true, chat: true, study: true };
  let thinking = false;
  let shown = 0;
  let lastUser = 0;
  let ready = false;

  function setState(s) { face.setState(s); body.setState(s); }
  function setStatus(t) { $('status').textContent = t; }

  function refreshStatus() {
    const a = brain.affection;
    setStatus(`Pestinha · Nv ${a.level}`);
    if (a.isTantrum) face.setState('tantrum');
  }

  function mark(btn, on) {
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
  }

  async function show(reply, { speak = true, rate = false } = {}) {
    const id = ++shown;
    const text = reply?.text || '';
    $('caption').textContent = text;

    const media = $('media');
    media.replaceChildren();
    for (const img of reply?.images || []) {
      if (!safeUrl(img.src)) continue;
      const el = document.createElement('img');
      el.src = img.src;
      el.alt = img.title || '';
      media.append(el);
    }

    const links = $('links');
    links.replaceChildren();
    for (const l of reply?.links || []) {
      if (!safeUrl(l.url)) continue;
      const a = document.createElement('a');
      a.href = l.url;
      a.target = '_blank';
      a.textContent = l.title || l.url;
      links.append(a);
    }
    $('rate').hidden = !rate;

    if (speak && text) {
      setState('speaking');
      try { await voice.speak(text); } catch {}
    }
    if (id === shown && !thinking) setState('idle');
  }

  async function send(raw) {
    const text = (raw || '').trim();
    if (!text || !ready) return;
    lastUser = Date.now();
    voice.stop();
    voice.busy = true;
    thinking = true;
    setState('thinking');

    let reply;
    try {
      reply = await brain.process(text);
    } catch {
      reply = { text: 'Ocorreu uma falha no processamento do meu pensamento.' };
    }

    thinking = false;
    refreshStatus();
    await show(reply, { rate: true });
    voice.busy = false;
    if (voice.micOn) voice.listen();
  }

  async function onPet() {
    if (!ready) return;
    lastUser = Date.now();
    const r = await brain.affection.pet();
    refreshStatus();
    let text = r.speech;
    if (r.leveledUp) text += ` Subimos de nivel! Agora voce e meu ${r.title}!`;
    show({ text });
  }

  window.addEventListener('pet-pestinha', () => onPet());

  voice.onBoundary = e => {
    if (!e) face.setLipSync(0.5);
    else face.setLipSync(Math.random());
  };

  voice.onResult = said => { lastUser = Date.now(); send(said); };
  voice.onState = s => { if (!thinking && s === 'listening') setState('listening'); else if (!thinking && s === 'idle') setState('idle'); };

  $('mic').addEventListener('click', () => {
    voice.unlock();
    voice.micOn = !voice.micOn;
    mark($('mic'), voice.micOn);
    if (voice.micOn) voice.listen(); else voice.pause();
  });

  $('form').addEventListener('submit', e => {
    e.preventDefault();
    voice.unlock();
    const input = $('text');
    const v = input.value;
    input.value = '';
    send(v);
  });

  $('good').addEventListener('click', async () => {
    voice.stop();
    const r = await brain.feedback(true);
    refreshStatus();
    await show(r);
  });

  $('bad').addEventListener('click', async () => {
    voice.stop();
    const r = await brain.feedback(false);
    refreshStatus();
    await show(r);
  });

  document.querySelectorAll('dialog .close').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

  // Entrar / Sair do Quarto Gamer 3D
  $('bodyBtn').addEventListener('click', () => {
    const on = !body.on;
    body.show(on);
    $('faceWrapper').hidden = on;
    mark($('bodyBtn'), on);
    if (on) {
      show({ text: 'Voce entrou no quarto em 1a pessoa! Use o joystick ou WASD para andar e interagir.' }, { speak: false });
    }
  });

  // Modal do Quarto
  const PLACES = [
    ['computer', 'Computador'], ['shelf', 'Estante'], ['window', 'Janela'],
    ['charger', 'Carregador'], ['board', 'Lousa'], ['bed', 'Cama'],
    ['toys', 'Brinquedos'], ['center', 'Centro']
  ];

  $('roomBtn').addEventListener('click', async () => {
    await brain.study.load();
    $('studyInfo').textContent = brain.study.report();
    $('catInfo').textContent = brain.cat.report();
    const box = $('roomActs');
    box.replaceChildren();
    for (const [place, label] of PLACES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', () => {
        $('roomDlg').close();
        if (!body.on) $('bodyBtn').click();
        body.go(place);
        show({ text: `Pestinha indo para: ${label.toLowerCase()}!` }, { speak: false });
      });
      box.append(b);
    }
    $('roomDlg').showModal();
  });

  $('feedCatBtn').onclick = () => { show({ text: brain.cat.feed() }); $('catInfo').textContent = brain.cat.report(); };
  $('petCatBtn').onclick = () => {
    show({ text: brain.cat.pet() });
    body.triggerPetting(true);
    $('catInfo').textContent = brain.cat.report();
  };
  $('playCatBtn').onclick = () => { show({ text: brain.cat.play() }); $('catInfo').textContent = brain.cat.report(); };
  $('nameCatBtn').onclick = () => {
    const n = prompt('Qual o novo nome do gato?', brain.cat.name);
    if (n && n.trim()) {
      brain.cat.name = n.trim();
      brain.cat.save();
      $('catInfo').textContent = brain.cat.report();
    }
  };

  // Monitor do PC em 3D
  $('btnApplyPc').onclick = () => {
    const val = $('pcUrlInput').value.trim();
    if (val) {
      body.updateScreenTexture('Pesquisa Ativa', val);
      body.screenTex.needsUpdate = true;
      send(val);
    }
    $('pcModal').close();
  };

  // Leitura de Documentos e Imagens
  $('learnBtn').addEventListener('click', () => $('learn').showModal());

  $('universalFile').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    $('learn').close();
    setState('thinking');
    show({ text: `Analisando arquivo "${file.name}"...` }, { speak: false });

    try {
      if (file.type.startsWith('image/')) {
        const analysis = await LuxSources.understandImage(file, p => {
          show({ text: `Lendo imagem: ${Math.round(p * 100)}% concluido.` }, { speak: false });
        });
        const rep = await brain.analyzeImageContent(analysis, file.name);
        setState('idle');
        show(rep);
      } else if (file.name.endsWith('.pdf')) {
        const text = await LuxSources.readPdf(file);
        await mem.learnText(text, file.name);
        setState('idle');
        show({ text: `Li o PDF "${file.name}" e guardei os topicos na memoria.` });
      } else if (file.name.endsWith('.docx')) {
        const text = await LuxSources.readDocx(file);
        await mem.learnText(text, file.name);
        setState('idle');
        show({ text: `Li o documento "${file.name}" com sucesso.` });
      } else {
        const text = await file.text();
        await mem.learnText(text, file.name);
        setState('idle');
        show({ text: `Li e assimilei o conteudo de "${file.name}".` });
      }
    } catch (err) {
      setState('idle');
      show({ text: `Nao consegui ler este arquivo: ${err.message}` });
    }
  });

  $('learnPaste').addEventListener('click', async () => {
    const t = $('paste').value.trim();
    if (!t) return;
    $('paste').value = '';
    $('learn').close();
    await mem.learnText(t, 'texto colado');
    await brain.affection.teachBonus();
    show({ text: 'Texto assimilado e guardado na minha memoria!' });
  });

  $('quiz').addEventListener('click', () => {
    $('learn').close();
    show(brain.quiz() || { text: 'Ainda nao tenho registros suficientes para um teste.' });
  });

  // Ajustes e Diario
  function renderMemory() {
    const ul = $('memList');
    ul.replaceChildren();
    for (const it of mem.items.slice(-30).reverse()) {
      const li = document.createElement('li');
      li.textContent = `[${it.type}] ${it.text.slice(0, 100)}`;
      ul.append(li);
    }

    const dList = $('diaryList');
    dList.replaceChildren();
    for (const d of mem.diary.slice(0, 10)) {
      const li = document.createElement('li');
      li.textContent = `[${d.persona} - ${d.date}] ${d.text}`;
      dList.append(li);
    }
  }

  $('setBtn').addEventListener('click', async () => {
    await brain.affection.load();
    $('bondInfo').textContent = brain.affection.report();
    $('psychInfo').textContent = brain.affection.psychReport();
    renderMemory();
    $('settings').showModal();
  });

  $('forgiveBtn').addEventListener('click', async () => {
    const msg = await brain.affection.forgive();
    $('psychInfo').textContent = brain.affection.psychReport();
    renderMemory();
    refreshStatus();
    show({ text: msg });
  });

  $('export').addEventListener('click', async () => {
    const blob = new Blob([await mem.exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'pestinha-backup.json';
    a.click();
  });

  $('import').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    $('settings').close();
    try {
      await mem.importData(JSON.parse(await f.text()));
      await brain.affection.load();
      refreshStatus();
      show({ text: 'Backup restaurado com exito.' });
    } catch {
      show({ text: 'Arquivo de backup incompativel.' });
    }
  });

  $('wipe').addEventListener('click', async () => {
    if (!confirm('Apagar toda a memoria do Pestinha?')) return;
    await mem.clear();
    location.reload();
  });

  // Ciclos autonomos
  setInterval(async () => {
    if (!prefs.study || !ready || document.hidden) return;
    try { await brain.study.tick(); } catch {}
  }, 180000);

  setInterval(async () => {
    if (!prefs.chat || !ready || document.hidden || thinking) return;
    if (Date.now() - lastUser > 60000) {
      try { const r = await brain.chatter(); if (r) show(r, { speak: true }); } catch {}
    }
  }, 240000);

  async function init() {
    await mem.ready;
    await brain.affection.ready;
    await brain.study.load();
    ready = true;
    refreshStatus();
  }
  init();
})();