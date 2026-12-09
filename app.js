/** LUX - Liga os módulos e controla a iniciativa própria */
const $ = id => document.getElementById(id);
const memory = new LuxMemory();
const brain = new LuxBrain(memory, LuxSearch);
const voice = new LuxVoice();
const face = new LuxFace($('faceWrapper'), $('face'));

const QUIET_MS = 90000;   // silêncio antes de tomar iniciativa
const MAX_SOLO = 3;       // depois disso espera você responder
let autonomy = true, started = false, solo = 0, lastActivity = Date.now(), queue = Promise.resolve();

const status = t => { $('status').textContent = t; };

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
}

// Uma tarefa por vez, para falas não se atropelarem
function run(task, heard) {
  queue = queue.then(async () => {
    voice.busy = true;
    voice.pause();
    face.setState('thinking');
    status('Pensando');
    try {
      const reply = await task();
      if (reply) {
        show(reply, heard);
        face.setState('speaking');
        status('Falando (toque no rosto para parar)');
        await voice.speak(reply.text);
      }
    } catch (e) {
      console.warn(e);
      show({ text: 'Tive um problema para responder. Tenta de novo.' }, heard);
    }
    face.setState('idle');
    status('Lux');
    voice.busy = false;
    lastActivity = Date.now();
    voice.listen();
  });
}

function ask(said) {
  solo = 0;
  lastActivity = Date.now();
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
voice.onState = s => { if (!voice.busy) { face.setState(s); status(s === 'listening' ? 'Ouvindo' : 'Lux'); } };
voice.onError = msg => { setMic(false); show({ text: msg }); };
brain.onTimer = text => run(async () => ({ text }));

for (const [key, t] of Object.entries(LUX_TIERS)) $('tier').add(new Option(t.label, key));
try { $('tier').value = localStorage.getItem('lux_tier') || (/Mobi|Android/i.test(navigator.userAgent) ? 'leve' : 'medio'); } catch (e) { $('tier').value = 'medio'; }

$('go').onclick = async () => {
  started = true;
  const tier = $('tier').value;
  try { localStorage.setItem('lux_tier', tier); } catch (e) {}
  $('start').hidden = true;
  voice.unlock();
  setMic(true);
  await memory.ready;
  const name = await memory.get('name');
  if (!name) brain.awaiting = 'name';
  run(async () => ({ text: name ? `Oi de novo, ${name}.` : 'Oi, eu sou a Lux. Como você se chama?' }));

  $('progress').hidden = false;
  try {
    await brain.loadModel(tier, p => { $('progress').value = p; status(`Carregando cérebro ${Math.round(p * 100)}%`); });
    status('Lux');
    run(async () => ({ text: 'Cérebro ligado. Pode conversar.' }));
  } catch (e) {
    console.warn(e);
    show({ text: `Não consegui ligar o cérebro de conversa (${e.message}). Pesquisa, imagens e memória continuam funcionando.` });
    status('Modo leve');
  }
  $('progress').hidden = true;
  memory.loadEmbedder();
};

$('form').onsubmit = e => {
  e.preventDefault();
  const said = $('text').value.trim();
  $('text').value = '';
  if (said) ask(said);
};
$('text').oninput = () => { lastActivity = Date.now(); };
$('mic').onclick = () => {
  if (!voice.rec) return show({ text: 'Este navegador não reconhece voz. Use Chrome, Edge ou Safari, ou digite.' });
  setMic(!voice.micOn);
};
$('face').onclick = () => { voice.stop(); lastActivity = Date.now(); };
$('auto').onclick = () => {
  autonomy = !autonomy;
  solo = 0;
  $('auto').classList.toggle('on', autonomy);
  $('auto').setAttribute('aria-pressed', autonomy);
};

setInterval(() => {
  if (!started || !autonomy || document.hidden || voice.busy || $('panel').open || $('text').value) return;
  if (solo >= MAX_SOLO || Date.now() - lastActivity < QUIET_MS) return;
  solo++;
  lastActivity = Date.now();
  run(() => brain.initiative().catch(() => null));
}, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) voice.listen(); });

// ---- Painel de memória ----
const LABELS = { fact: 'Sobre você', knowledge: 'Estudado', taught: 'Ensinado', idea: 'Ideia' };
function renderMemory() {
  const rows = [...memory.items].reverse().map(item => {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.textContent = `${LABELS[item.type] || item.type}: ${item.text.slice(0, 160)}${item.answer ? ' → ' + item.answer : ''}`;
    const del = Object.assign(document.createElement('button'), { textContent: 'Apagar' });
    del.onclick = async () => { await memory.remove(item.id); renderMemory(); };
    li.append(span, del);
    return li;
  });
  $('memList').replaceChildren(...(rows.length ? rows : [Object.assign(document.createElement('li'), { textContent: 'Nada ainda.' })]));
}
$('memBtn').onclick = () => { renderMemory(); $('panel').showModal(); };
$('close').onclick = () => $('panel').close();
$('wipe').onclick = async () => { if (confirm('Apagar toda a memória da Lux?')) { await memory.clear(); brain.history = []; renderMemory(); } };
$('export').onclick = async () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([await memory.exportData()], { type: 'application/json' }));
  a.download = 'lux-memoria.json';
  a.click();
  URL.revokeObjectURL(a.href);
};
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  try { await memory.importData(await $('file').files[0].text()); renderMemory(); }
  catch (e) { alert(e.message); }
  $('file').value = '';
};
