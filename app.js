/** PESTINHA - Integração geral com afeto e correção de cliques */
const $ = id => document.getElementById(id);
const memory = new LuxMemory();
const brain = new LuxBrain(memory, LuxSearch);
const voice = new LuxVoice();
const body = new LuxBody($('room'));

// Inicia o rosto com suporte ao carinho por arrasto
const face = new LuxFace($('face'), async () => {
  begin();
  voice.stop();
  const petResult = await brain.affection.pet();
  expression('happy');
  show({ text: petResult.speech });
  voice.speak(petResult.speech);
  setTimeout(() => expression('idle'), 2500);
});

const QUIET_MS = 50000, MAX_SOLO = 4;
let chatty = pref('p_chat') !== '0', studying = pref('p_study') !== '0', sleeping = false, nextChat = Date.now() + 30000;
let autonomy = true, started = false, solo = 0, lastActivity = Date.now(), queue = Promise.resolve();
const pref = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
const idleName = () => navigator.onLine ? 'Pestinha' : 'Pestinha offline';
const status = t => { $('status').textContent = t; };
const expression = s => { face.setState(s); body.setState(s); };

// CORREÇÃO CRÍTICA DO replaceChildren COM TEXTO
function show({ text = '', images = [], links = [] }, heard) {
  const small = document.createElement('small');
  small.textContent = heard ? `“${heard}”` : '';
  const textNode = document.createTextNode(text ? (heard ? ' ' + text : text) : '');
  
  $('caption').replaceChildren(small, textNode);
  $('media').replaceChildren(...images.map(i => {
    const a = Object.assign(document.createElement('a'), { href: i.url, target: '_blank', rel: 'noopener' });
    a.append(Object.assign(document.createElement('img'), { src: i.src, alt: i.title }));
    return a;
  }));
  $('links').replaceChildren(...links.map(l =>
    Object.assign(document.createElement('a'), { href: l.url, target: '_blank', rel: 'noopener', textContent: 'Fonte: ' + l.title })));
  $('rate').hidden = !heard;
}

function run(task, heard) {
  queue = queue.then(async () => {
    voice.busy = true;
    voice.pause();
    expression('thinking');
    status('Pensando');
    try {
      await memory.ready;
      const reply = await task();
      if (reply) {
        show(reply, heard);
        expression('speaking');
        status('Falando');
        await voice.speak(reply.text);
      }
    } catch (e) {
      console.error(e);
      show({ text: 'Tive um probleminha nisso. Pode tentar de novo?' });
    }
    expression('idle');
    status(idleName());
    voice.busy = false;
    lastActivity = Date.now();
    if (body.place === 'computer') setTimeout(() => { if (!voice.busy && !watching && body.place === 'computer') body.go('center'); }, 5000);
    voice.listen();
  });
}

function begin() {
  if (started) return;
  started = true;
  voice.unlock();
  status(idleName());
}

function ask(said) {
  begin();
  solo = 0;
  if (sleeping) { sleeping = body.asleep = false; body.go('center'); }
  voice.stop();
  run(() => brain.process(said), said);
}

function setMic(on) {
  voice.micOn = on && !!voice.rec;
  $('mic').classList.toggle('on', voice.micOn);
  $('mic').setAttribute('aria-pressed', voice.micOn);
  voice.micOn ? voice.listen() : voice.pause();
}

voice.onResult = ask;
voice.onState = s => { if (!voice.busy) { expression(s); status(s === 'listening' ? 'Ouvindo' : idleName()); } };
voice.onError = msg => { setMic(false); show({ text: msg }); };
brain.onTimer = text => run(async () => ({ text }));
brain.onResearch = () => body.go('computer');

let watching = false;
brain.onWatch = (id, title) => {
  watching = true;
  $('screenTitle').textContent = '▶ ' + title;
  $('screenFrame').src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1`;
  $('screen').hidden = false;
};
$('screenClose').onclick = () => { watching = false; $('screen').hidden = true; $('screenFrame').src = 'about:blank'; body.go('center'); };

// Form de envio totalmente funcional
$('form').onsubmit = e => {
  e.preventDefault();
  const inp = $('text');
  const said = inp.value.trim();
  inp.value = '';
  if (said) ask(said);
};
$('text').oninput = () => { lastActivity = Date.now(); };

$('mic').onclick = () => {
  begin();
  if (!voice.rec) return show({ text: 'Seu navegador não tem suporte a microfone direto. Pode usar o microfone do teclado do celular!' });
  setMic(!voice.micOn);
};

$('good').onclick = () => { $('rate').hidden = true; run(() => brain.feedback(true)); };
$('bad').onclick = () => { $('rate').hidden = true; run(() => brain.feedback(false)); };

function set3D(on) {
  $('faceWrapper').hidden = on;
  body.show(on);
  $('bodyBtn').classList.toggle('on', on);
  $('bodyBtn').setAttribute('aria-pressed', on);
  pref('lux_3d', on ? '1' : '');
}
$('bodyBtn').onclick = () => { begin(); set3D(!body.on); };

// ---- Aprender ----
$('learnBtn').onclick = () => { begin(); $('learn').showModal(); };
document.querySelectorAll('.close').forEach(b => { b.onclick = () => b.closest('dialog').close(); });

async function learn(text, source) {
  $('learn').close();
  run(async () => {
    await body.go('shelf');
    const n = await memory.learnText(text, source);
    await brain.affection.teachBonus();
    return { text: n ? `Guardei ${n} ${n > 1 ? 'trechos' : 'trecho'} desse assunto com você, mestre!` : 'Não encontrei nenhum texto.' };
  });
}
$('learnUrl').onclick = () => { const u = $('url').value.trim(); $('url').value = ''; $('learn').close(); if (/^https?:\/\//.test(u)) ask(u); else show({ text: 'Cole um link começando com https://' }); };
$('learnPaste').onclick = () => { learn($('paste').value, 'colado'); $('paste').value = ''; };
$('learnFile').onclick = () => $('textFile').click();
$('textFile').onchange = async () => {
  const file = $('textFile').files[0];
  if (file && file.size > 1e6) show({ text: 'Arquivo muito grande. O limite é 1 MB.' }), $('learn').close();
  else if (file) learn(await file.text(), file.name);
  $('textFile').value = '';
};

for (const name of Object.keys(LUX_PACKS)) {
  const b = Object.assign(document.createElement('button'), { textContent: name });
  b.onclick = () => {
    $('learn').close();
    if (!navigator.onLine) return show({ text: 'Preciso de internet para baixar este pacote.' });
    $('progress').hidden = false;
    run(() => brain.downloadPack(name, p => { $('progress').value = p; }).finally(() => { $('progress').hidden = true; }));
  };
  $('packs').append(b);
}
$('quiz').onclick = () => { $('learn').close(); ask('me testa'); };

// ---- Ajustes ----
const LABELS = { fact: 'Sobre você', knowledge: 'Estudado', taught: 'Ensinado', list: 'Lista', idea: 'Ideia' };
function renderMemory() {
  const rows = memory.items.slice(-60).reverse().map(item => {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.textContent = `${LABELS[item.type] || item.type}: ${item.text.slice(0, 140)}${item.answer ? ' → ' + item.answer : ''}`;
    const del = Object.assign(document.createElement('button'), { textContent: 'Apagar' });
    del.onclick = async () => { await memory.remove(item.id); renderMemory(); };
    li.append(span, del);
    return li;
  });
  $('memList').replaceChildren(...(rows.length ? rows : [Object.assign(document.createElement('li'), { textContent: 'Nenhuma lembrança salva.' })]));
}

$('setBtn').onclick = async () => {
  begin();
  await memory.ready;
  await brain.affection.load();
  $('bondInfo').textContent = brain.affection.report();
  renderMemory();
  $('settings').showModal();
};

$('auto').onclick = () => {
  autonomy = !autonomy;
  solo = 0;
  $('auto').textContent = 'Iniciativa: ' + (autonomy ? 'ligada' : 'desligada');
  $('auto').setAttribute('aria-pressed', autonomy);
};

$('wipe').onclick = async () => {
  if (confirm('Apagar toda a memória e recomeçar a amizade do zero?')) {
    await memory.clear();
    brain.history = [];
    await brain.affection.load();
    renderMemory();
    $('bondInfo').textContent = brain.affection.report();
  }
};
$('export').onclick = async () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([await memory.exportData()], { type: 'application/json' }));
  a.download = 'pestinha-memoria.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  try { await memory.importData(JSON.parse(await $('file').files[0].text())); renderMemory(); }
  catch (e) { alert(e.message); }
  $('file').value = '';
};

// ---- Quarto ----
const ROOM = [
  ['Estudar na lousa', 'board', 'Vou praticar as letras na lousa!'],
  ['Brincar', 'toys', 'Oba, vou brincar com meus blocos!'],
  ['Ler na estante', 'shelf', 'Vou pegar um livro na estante.'],
  ['Olhar a janela', 'window', 'Olha o céu pela janela!'],
  ['Computador', 'computer', 'Vou pesquisar no computador.'],
  ['Recarregar', 'charger', 'Recarregando minhas energias...'],
  ['Dormir', 'bed', 'Boa noite, mestre... zzz'],
  ['Acordar', 'center', 'Acordei! Pronto para aprender!']
];

for (const [label, place, line] of ROOM) {
  const b = Object.assign(document.createElement('button'), { textContent: label });
  b.onclick = () => {
    $('roomDlg').close();
    if (!body.on) set3D(true);
    sleeping = place === 'bed';
    body.asleep = sleeping;
    run(async () => {
      await body.go(place);
      if (place === 'board') { const n = await brain.study.tick(); updateBoard(); return { text: n ? line + ' ' + n.text : line }; }
      return { text: line };
    });
    if (sleeping) setTimeout(() => expression('sleeping'), 4000);
  };
  $('roomActs').append(b);
}

function updateBoard() { if (brain.study.s) body.letters = brain.study.s.letters.concat(brain.study.s.words.slice(-12).map(w => w[0])); }
$('roomBtn').onclick = async () => {
  begin();
  await memory.ready;
  await brain.study.load();
  $('studyInfo').textContent = brain.study.report();
  $('roomDlg').showModal();
};

const toggle = (id, label, get, set) => {
  const upd = () => { $(id).textContent = `${label}: ${get() ? 'ligado' : 'desligado'}`; $(id).setAttribute('aria-pressed', get()); };
  $(id).onclick = () => { set(!get()); upd(); };
  upd();
};
toggle('chat', 'Falar sozinho', () => chatty, v => { chatty = v; pref('p_chat', v ? '1' : '0'); });
toggle('studyTgl', 'Estudo a cada minuto', () => studying, v => { studying = v; pref('p_study', v ? '1' : '0'); });

let minute = 0;
setInterval(async () => {
  if (!studying || sleeping) return;
  await memory.ready;
  if (++minute % 3 === 0 && navigator.onLine) {
    const found = await brain.explore().catch(() => null);
    if (found && started && chatty && !voice.busy && !watching && !document.hidden && !document.querySelector('dialog[open]') && Math.random() < 0.4) run(async () => found);
  }
  const note = await brain.study.tick().catch(() => null);
  updateBoard();
  if (note && started && chatty && !voice.busy && !document.hidden && !document.querySelector('dialog[open]') && Math.random() < 0.35) {
    if (body.on) body.go('board');
    run(async () => note);
  }
}, 60000);

setInterval(() => {
  if (!started || !chatty || sleeping || watching || document.hidden || voice.busy || document.querySelector('dialog[open]') || $('text').value) return;
  if (Date.now() < nextChat || Date.now() - lastActivity < 25000) return;
  nextChat = Date.now() + 45000 + Math.random() * 90000;
  run(() => brain.chatter());
}, 5000);

setInterval(() => {
  if (!started || !autonomy || document.hidden || voice.busy || document.querySelector('dialog[open]') || $('text').value) return;
  if (solo >= MAX_SOLO || Date.now() - lastActivity < QUIET_MS) return;
  solo++;
  lastActivity = Date.now();
  run(() => brain.initiative().catch(() => null));
}, 5000);

addEventListener('online', () => { status(idleName()); if (started) run(() => brain.studyPending()); });
addEventListener('offline', () => status(idleName()));
document.addEventListener('visibilitychange', () => { if (!document.hidden) voice.listen(); });

status(idleName());
if (pref('lux_3d')) set3D(true);
memory.ready.then(() => brain.study.load()).then(updateBoard);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn(e));