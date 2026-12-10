/** PESTINHA - Liga os módulos */
const $ = id => document.getElementById(id);
const memory = new LuxMemory();
const brain = new LuxBrain(memory, LuxSearch);
const voice = new LuxVoice();
const face = new LuxFace($('face'));
const body = new LuxBody($('room'));

const QUIET_MS = 60000, MAX_SOLO = 4;
let chatty = pref('p_chat') !== '0', studying = pref('p_study') !== '0', sleeping = false, nextChat = Date.now() + 40000;
let autonomy = true, started = false, solo = 0, lastActivity = Date.now(), queue = Promise.resolve();
const pref = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
const idleName = () => navigator.onLine ? 'Pestinha' : 'Pestinha offline';
const status = t => { $('status').textContent = t; };
const expression = s => { face.setState(s); body.setState(s); };

function show({ text, images = [], links = [] }, heard) {
  const small = document.createElement('small');
  small.textContent = heard ? `“${heard}”` : '';
  $('caption').replaceChildren(small, text);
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
      console.warn(e);
      show({ text: 'Tive um problema nisso. Tenta de novo.' });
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

$('form').onsubmit = e => {
  e.preventDefault();
  const said = $('text').value.trim();
  $('text').value = '';
  if (said) ask(said);
};
$('text').oninput = () => { lastActivity = Date.now(); };
$('mic').onclick = () => {
  begin();
  if (!voice.rec) return show({ text: 'Este navegador não reconhece voz. Use o microfone do teclado.' });
  if (!navigator.onLine && !voice.micOn) show({ text: 'Offline o reconhecimento pode falhar. Se falhar, use o microfone do teclado.' });
  setMic(!voice.micOn);
};
$('face').onclick = () => { begin(); voice.stop(); };
$('room').addEventListener('click', () => voice.stop());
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
    return { text: n ? `Li e guardei ${n} ${n > 1 ? 'trechos' : 'trecho'}. Pode perguntar.` : 'Não veio texto nenhum.' };
  });
}
$('learnUrl').onclick = () => { const u = $('url').value.trim(); $('url').value = ''; $('learn').close(); if (/^https?:\/\//.test(u)) ask(u); else show({ text: 'Cole um link começando com https://' }); };
$('learnPaste').onclick = () => { learn($('paste').value, 'colado'); $('paste').value = ''; };
$('learnFile').onclick = () => $('textFile').click();
$('textFile').onchange = async () => {
  const file = $('textFile').files[0];
  if (file.size > 1e6) show({ text: 'Arquivo grande demais. O limite é 1 MB.' }), $('learn').close();
  else learn(await file.text(), file.name);
  $('textFile').value = '';
};
for (const name of Object.keys(LUX_PACKS)) {
  const b = Object.assign(document.createElement('button'), { textContent: name });
  b.onclick = () => {
    $('learn').close();
    if (!navigator.onLine) return show({ text: 'Para baixar o pacote preciso de internet.' });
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
  $('memList').replaceChildren(...(rows.length ? rows : [Object.assign(document.createElement('li'), { textContent: 'Nada ainda.' })]));
}
$('setBtn').onclick = async () => { begin(); await memory.ready; renderMemory(); $('settings').showModal(); };
$('auto').onclick = () => {
  autonomy = !autonomy;
  solo = 0;
  $('auto').textContent = 'Iniciativa: ' + (autonomy ? 'ligada' : 'desligada');
  $('auto').setAttribute('aria-pressed', autonomy);
};
async function loadExtra(size) {
  $('progress').hidden = false;
  try {
    await brain.loadModel(size, p => { $('progress').value = p; status(`IA extra ${Math.round(p * 100)}%`); });
    show({ text: 'IA extra ligada.' });
  } catch (e) {
    console.warn(e);
    pref('lux_model', '');
    $('model').value = '';
    show({ text: `A IA extra não ligou: ${e.message}. Sigo no modo leve.` });
  }
  $('progress').hidden = true;
  status(idleName());
}
$('model').onchange = () => {
  const size = $('model').value;
  pref('lux_model', size);
  $('settings').close();
  if (size) loadExtra(size); else location.reload();
};
$('wipe').onclick = async () => { if (confirm('Apagar toda a memória do Pestinha?')) { await memory.clear(); brain.history = []; renderMemory(); } };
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
const ROOM = [['Estudar na lousa', 'board', 'Vou praticar as letras na lousa!'], ['Brincar', 'toys', 'Oba, hora de brincar com os blocos!'], ['Ler na estante', 'shelf', 'Vou pegar um livro.'], ['Olhar a janela', 'window', 'Olha que bonito lá fora.'], ['Computador', 'computer', 'Vou pesquisar umas coisas.'], ['Recarregar', 'charger', 'Recarregando a bateria...'], ['Dormir', 'bed', 'Boa noite... zzz'], ['Acordar', 'center', 'Acordei! Bom dia!']];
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
$('roomBtn').onclick = async () => { begin(); await memory.ready; await brain.study.load(); $('studyInfo').textContent = brain.study.report(); $('roomDlg').showModal(); };
const toggle = (id, label, get, set) => { const upd = () => { $(id).textContent = `${label}: ${get() ? 'ligado' : 'desligado'}`; $(id).setAttribute('aria-pressed', get()); }; $(id).onclick = () => { set(!get()); upd(); }; upd(); };
toggle('chat', 'Falar sozinho', () => chatty, v => { chatty = v; pref('p_chat', v ? '1' : '0'); });
toggle('studyTgl', 'Estudo a cada minuto', () => studying, v => { studying = v; pref('p_study', v ? '1' : '0'); });

let minute = 0;
// estuda a cada minuto, mesmo sem ninguém por perto (com o app aberto)
setInterval(async () => {
  if (!studying || sleeping) return;
  await memory.ready;
  if (++minute % 3 === 0 && navigator.onLine) {   // a cada 3 minutos lê algo novo em fontes livres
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
// fala sozinho de vez em quando, em horários aleatórios
setInterval(() => {
  if (!started || !chatty || sleeping || watching || document.hidden || voice.busy || document.querySelector('dialog[open]') || $('text').value) return;
  if (Date.now() < nextChat || Date.now() - lastActivity < 25000) return;
  nextChat = Date.now() + 45000 + Math.random() * 120000;
  run(() => brain.chatter());
}, 5000);

// ---- Iniciativa ----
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
if (pref('lux_model')) { $('model').value = pref('lux_model'); loadExtra(pref('lux_model')); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn(e));
