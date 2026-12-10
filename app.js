/**
 * PESTINHA v2 - Inicialização, Interface e Ciclos Autônomos
 */
(() => {
  const $ = id => document.getElementById(id);
  const mem = new LuxMemory();
  const brain = new LuxBrain(mem, LuxSearch);
  const voice = new LuxVoice();
  const face = new LuxFace($('face'), () => onPetFace());
  const body = new LuxBody($('room'));

  let autonomousTimer = null;

  async function init() {
    await mem.ready;
    await brain.affection.ready;
    refreshStatus();
    startAutonomousCycle();
  }

  function refreshStatus() {
    const aff = brain.affection;
    $('status').textContent = `Pestinha · Nv ${aff.level}`;
    const dot = $('statusDot');
    dot.className = 'status-dot';
    if (aff.isTantrum) dot.classList.add('tantrum');
    else if (aff.isSleepy) dot.classList.add('sleepy');

    $('petStatus').textContent = `Fagulha (${brain.pet.state.hunger > 60 ? 'Fome' : 'Feliz'})`;
  }

  // Lip-Sync dinâmico na fala
  voice.onBoundary = e => {
    if (!e) face.setMouthOpen(1);
    else face.setMouthOpen(1.2 + Math.random() * 0.8);
  };

  // Carinho no rosto
  async function onPetFace() {
    const res = await brain.affection.pet();
    refreshStatus();
    showCaption(res.speech);
    voice.speak(res.speech);
  }

  function showCaption(text) {
    $('caption').textContent = text;
  }

  // Envio de perguntas / bate-papo
  async function handleSend(text) {
    if (!text.trim()) return;
    face.setState('thinking');
    showCaption('Pensando com meus circuitos...');

    const reply = await brain.process(text);
    face.setState('speaking');
    showCaption(reply.text);

    // Renderiza mídias e links se houver
    const mediaBox = $('media');
    mediaBox.replaceChildren();
    if (reply.images) {
      for (const img of reply.images) {
        const el = document.createElement('img');
        el.src = img.src;
        mediaBox.append(el);
      }
    }

    const linksBox = $('links');
    linksBox.replaceChildren();
    if (reply.links) {
      for (const l of reply.links) {
        const a = document.createElement('a');
        a.href = l.url;
        a.target = '_blank';
        a.textContent = l.title;
        linksBox.append(a);
      }
    }

    $('rate').hidden = false;
    await voice.speak(reply.text);
    face.setState('idle');
  }

  // Debate interno transmitido na Mini TV
  brain.onCouncilDebate = debate => {
    const tv = $('tvDebate');
    const body = $('tvBody');
    tv.hidden = false;
    body.innerHTML = debate.turns
      .map(t => `<div><span class="speaker" style="color:var(--accent-gold)">[${t.persona}]:</span> ${t.text}</div>`)
      .join('');
  };

  $('closeTv').onclick = () => $('tvDebate').hidden = true;

  // Ciclo autônomo e estímulos do Pet
  function startAutonomousCycle() {
    if (autonomousTimer) clearInterval(autonomousTimer);
    autonomousTimer = setInterval(async () => {
      const petEvent = brain.pet.tick();
      if (petEvent && Math.random() < 0.4) {
        showCaption(`Pestinha: Olha lá, ${petEvent}`);
        voice.speak(`Ei, o Fagulha tá aprontando.`);
      }
      refreshStatus();
    }, 45000);
  }

  // Manipulação de Formulário e Entrada
  $('form').onsubmit = e => {
    e.preventDefault();
    const input = $('text');
    const val = input.value;
    input.value = '';
    handleSend(val);
  };

  // Microfone
  voice.onResult = said => handleSend(said);
  $('mic').onclick = () => {
    voice.micOn = !voice.micOn;
    $('mic').classList.toggle('on', voice.micOn);
    if (voice.micOn) voice.listen();
    else voice.stop();
  };

  // Leitura Universal de Documentos & OCR
  $('visionBtn').onclick = () => $('learnDlg').showModal();
  $('learnBtn').onclick = () => $('learnDlg').showModal();
  $('petBtn').onclick = () => {
    $('petDetail').textContent = `Fome: ${brain.pet.state.hunger}% | Felicidade: ${brain.pet.state.happiness}%`;
    $('petDlg').showModal();
  };
  $('diaryBtn').onclick = () => {
    renderDiary();
    $('diaryDlg').showModal();
  };
  $('setBtn').onclick = () => {
    $('psychReport').textContent = brain.affection.report();
    $('setDlg').showModal();
  };

  // Cuidados do Pet
  $('feedPet').onclick = () => { showCaption(brain.pet.feed()); refreshStatus(); };
  $('petPet').onclick = () => { showCaption(brain.pet.caress()); refreshStatus(); };
  $('playPet').onclick = () => { showCaption(brain.pet.play()); refreshStatus(); };

  // Arquivos: PDF, DOCX, TXT e OCR
  $('docFile').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    $('learnDlg').close();
    showCaption(`Lendo documento "${file.name}"...`);
    face.setState('thinking');

    try {
      let content = '';
      if (file.name.endsWith('.pdf')) {
        content = await LuxSources.readPdfFile(file);
      } else if (file.name.endsWith('.docx')) {
        content = await LuxSources.readDocxFile(file);
      } else if (file.type.startsWith('image/')) {
        content = await LuxSources.ocrImage(file, p => {
          showCaption(`Reconhecendo imagem: ${Math.round(p * 100)}%`);
        });
      } else {
        content = await LuxSources.readTextFile(file);
      }

      await brain.learn(content.slice(0, 10000), file.name);
      face.setState('happy');
      showCaption(`Li "${file.name}" com sucesso! Agora sei esse conteúdo.`);
      voice.speak(`Terminei de ler ${file.name}. Aprendi bastante coisa nova.`);
    } catch (err) {
      face.setState('tantrum');
      showCaption(`Não consegui ler esse arquivo: ${err.message}`);
    }
  };

  function renderDiary() {
    const list = $('diaryList');
    list.replaceChildren();
    for (const d of mem.diary.slice(0, 25)) {
      const li = document.createElement('li');
      li.innerHTML = `<div><strong>[${d.persona}]</strong> <small>${d.date}</small><br>${d.text}</div>`;
      list.append(li);
    }
  }

  // Alternador 3D do Quarto
  $('bodyBtn').onclick = () => {
    const on = !body.on;
    body.show(on);
    $('faceWrapper').hidden = on;
    $('bodyBtn').classList.toggle('on', on);
  };

  // Fechar Modais
  document.querySelectorAll('dialog .close').forEach(b => {
    b.onclick = () => b.closest('dialog').close();
  });

  // Exportar Projeto Completo como ZIP (Embutido no Navegador via JSZip)
  $('btnExportZip').onclick = async () => {
    if (!window.JSZip) {
      alert('Carregando biblioteca de ZIP, tente em instantes...');
      return;
    }
    const zip = new JSZip();
    // Lista de arquivos desta versão
    const files = [
      'index.html', 'commonsense.js', 'memory.js', 'affection.js',
      'pet.js', 'sources.js', 'search.js', 'voice.js', 'council.js',
      'brain.js', 'face.js', 'body3d.js', 'app.js', 'manifest.json'
    ];

    try {
      for (const f of files) {
        const resp = await fetch(f);
        if (resp.ok) zip.file(f, await resp.text());
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'pestinha-v2-completo.zip';
      a.click();
    } catch {
      alert('Para gerar o zip localmente com todos os arquivos, publique ou sirva a pasta em um servidor HTTP local.');
    }
  };

  init();
})();