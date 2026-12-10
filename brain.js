/** LUX - Cérebro com Afeto e Aprendizado */
const WEBLLM = 'https://esm.run/@mlc-ai/web-llm@0.2.85';
const MODELS = { mini: ['Qwen2.5-0.5B-Instruct', 'Llama-3.2-1B-Instruct'], medio: ['Qwen2.5-1.5B-Instruct', 'Llama-3.2-1B-Instruct'] };
const PACKS = {
  'Espaço': ['Sistema Solar', 'Lua', 'Marte', 'Buraco negro', 'Via Láctea', 'Estrela'],
  'Brasil': ['Brasil', 'Independência do Brasil', 'Amazônia', 'Santos Dumont', 'Zumbi dos Palmares', 'Santa Catarina'],
  'Ciência': ['Átomo', 'ADN', 'Fotossíntese', 'Gravidade', 'Eletricidade', 'Evolução'],
  'Tecnologia': ['Computador', 'Internet', 'Inteligência artificial', 'Robótica', 'Algoritmo', 'Android']
};
const sentences = (text, n) => (text.replace(/\s*\([^)]*\)/g, '').match(/.+?[.!?](?=\s+[A-ZÀ-Ú]|\s*$)|.+$/gs) || [text]).slice(0, n).join('').trim();
const pick = list => list[Math.floor(Math.random() * list.length)];

function calc(expr) {
  const t = expr.match(/\d+(?:\.\d+)?|[-+*/()]/g) || [];
  let i = 0;
  const value = () => {
    const x = t[i++];
    if (x === '-') return -value();
    if (x === '(') { const v = sum(); i++; return v; }
    return Number(x);
  };
  const product = () => { let v = value(); while (t[i] === '*' || t[i] === '/') v = t[i++] === '*' ? v * value() : v / value(); return v; };
  const sum = () => { let v = product(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + product() : v - product(); return v; };
  const result = sum();
  return i >= t.length && Number.isFinite(result) ? Math.round(result * 1e6) / 1e6 : null;
}

class LuxBrain {
  constructor(memory, search) {
    this.mem = memory;
    this.web = search;
    this.engine = null;
    this.history = [];
    this.awaiting = null;
    this.lastQuestion = '';
    this.lastReply = '';
    this.onTimer = null;
    this.onResearch = null;
    this.study = new LuxStudy(memory);
    this.affection = new LuxAffection(memory);
  }
  get online() { return navigator.onLine; }

  async loadModel(size, onProgress) {
    const adapter = await navigator.gpu?.requestAdapter().catch(() => null);
    if (!adapter) throw new Error('este aparelho não tem WebGPU');
    const webllm = await import(WEBLLM);
    const quant = adapter.features.has('shader-f16') ? 'q4f16_1' : 'q4f32_1';
    let model;
    for (const name of MODELS[size]) {
      model = webllm.prebuiltAppConfig.model_list.find(m => m.model_id.startsWith(name) && m.model_id.includes(quant));
      if (model) break;
    }
    if (!model) throw new Error('nenhum modelo compatível');
    const code = `import { WebWorkerMLCEngineHandler } from "${WEBLLM}";
      const h = new WebWorkerMLCEngineHandler(); self.onmessage = m => h.onmessage(m);`;
    const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type: 'module' });
    const options = { initProgressCallback: p => onProgress?.(p.progress) };
    const failed = new Promise((_, rej) => { worker.onerror = () => rej(new Error('falha no processo de IA')); });
    try { this.engine = await Promise.race([webllm.CreateWebWorkerMLCEngine(worker, model.model_id, options), failed]); }
    catch (e) { worker.terminate(); throw e; }
  }

  async generate(user, context = '') {
    const honor = this.affection.level >= 3 ? 'Você considera o usuário como seu mestre/professor querido e tem muito afeto por ele.' : '';
    const res = await this.engine.chat.completions.create({
      messages: [{ role: 'system', content: `Você é o Pestinha, um robozinho aprendiz, muito apegado ao seu criador. ${honor} Responda em português do Brasil em até 3 frases curtas, carinhoso e esperto, sem markdown.` +
        (context ? `\nAnotações:\n${context}` : '') }, ...this.history.slice(-4), { role: 'user', content: user }],
      temperature: 0.5, max_tokens: 160
    });
    return res.choices[0].message.content.replace(/[*_#`]/g, '').trim();
  }

  async process(input) {
    const text = input.trim();
    const reply = await this.route(text);
    this.history.push({ role: 'user', content: text }, { role: 'assistant', content: reply.text });
    this.history = this.history.slice(-8);
    this.lastReply = reply.text;
    return reply;
  }

  async feedback(good) {
    if (!this.lastQuestion) return { text: 'Me pergunte algo primeiro.' };
    if (good) {
      await this.mem.add('taught', this.lastQuestion, { answer: this.lastReply });
      await this.affection.praise();
      return { text: 'Oba! Fico muito feliz em acertar por você!' };
    }
    this.awaiting = { kind: 'answer', question: this.lastQuestion };
    return { text: 'Poxa, desculpa! Me ensina o certo, mestre: o que eu devia responder?' };
  }

  async route(text) {
    const mem = this.mem;
    const low = LuxMemory.norm(text);
    const say = (t, extra = {}) => ({ text: t, ...extra });
    const after = re => { const m = text.match(re); return m ? m[1].trim().replace(/[.!?]+$/, '') : ''; };
    let v, m;
    const awaiting = this.awaiting;
    this.awaiting = null;
    const cancel = /^(nao|nada|deixa|esquece|cancela|sei la|nao sei|para|pare)\b/.test(low);

    // --- Respostas do Treino/Quiz ---
    if (awaiting && !text.includes('?')) {
      if (awaiting.kind === 'quiz') {
        const item = awaiting.item;
        const right = mem.tokens(item.answer).some(w => mem.tokens(text).includes(w));
        item.level = right ? (item.level || 0) + 1 : 0;
        item.due = Date.now() + (right ? 2 ** item.level * 36e5 : 6e5);
        await mem.save(item);
        if (right) await this.affection.addXP(6);
        return say(right ? `Acertei! Você me ensinou direitinho: ${item.answer}.` : `Ainda tô aprendendo! A resposta certa que você me deu é: ${item.answer}.`);
      }
      if (!cancel && !/^(pesquis|estud|me |mostr|quanto|que )/.test(low)) {
        if (awaiting.kind === 'answer') {
          await mem.add('taught', awaiting.question, { answer: text });
          await this.affection.teachBonus();
          return say(`Aprendi com você! Muito obrigado por me ensinar, ${this.affection.title}!`);
        }
        if (awaiting.kind === 'name' && low.split(' ').length <= 3) {
          await mem.set('name', text);
          return say(`Prazer, ${text}! A partir de agora você é meu guia e mestre.`);
        }
        if (awaiting.kind === 'about') {
          await mem.add('fact', `${awaiting.tag}: ${text}`);
          await this.addInterest(text);
          return say('Guardei no meu coração de lata. Vou sempre lembrar disso!');
        }
      }
    }

    // --- Elogios e Afeto Direto ---
    if (/(bom garoto|lindo|fofo|esperto|inteligente|parabens|te amo|gosto de voce|meu amigo|orgulho de voce)/.test(low)) {
      await this.affection.praise();
      const title = this.affection.title;
      return say(pick([
        `Obrigado, ${title}! Fico radiante quando você me elogia! ✨`,
        `Tudo o que eu sei devo a você, meu mestre!`,
        `Isso aqueceu meus circuitos! Adoro ser seu parceiro!`,
        `Eba! Vou continuar estudando bastante pra te dar orgulho!`
      ]));
    }

    // --- Ensinar (Gera XP de Laço/Mestre) ---
    m = text.match(/quando eu (?:disser|falar|perguntar)\s+(.+?)[,;:]?\s+(?:você\s+)?(?:responda|responde|diga|fala)\s+(.+)/i);
    if (m) {
      await mem.add('taught', m[1], { answer: m[2].trim() });
      await this.affection.teachBonus();
      return say(`Entendido, mestre! Quando disser "${m[1]}", já sei o que falar!`);
    }
    m = text.match(/quando eu (?:disser|falar)\s+(.+?)[,;]?\s+(?:faça|faz|execute)\s*:?\s+(.+)/i);
    if (m) {
      await mem.add('taught', m[1], { routine: m[2].split(/;|\s+depois\s+/i).map(s => s.trim()).filter(Boolean), answer: m[2] });
      await this.affection.teachBonus();
      return say(`Rotina criada! Você manda e eu obedeço.`);
    }
    m = text.match(/^(?:aprenda|aprende)\s*:\s*(.+?)\s*=\s*(.+)/i);
    if (m) {
      await mem.add('taught', m[1], { answer: m[2] });
      await this.affection.teachBonus();
      return say('Lição aprendida e gravada na memória!');
    }
    m = text.match(/^(.+?)\s+(?:é o mesmo que|significa o mesmo que)\s+(.+?)[.!]?$/i);
    if (m && await mem.addSynonym(m[1], m[2])) {
      await this.affection.teachBonus();
      return say(`Entendi perfeitamente: ${m[1]} e ${m[2]} têm o mesmo significado.`);
    }
    v = after(/^(?:não|nao|errado)[,.!]?\s+(?:o certo é|o correto é|na verdade é|a resposta é)\s+(.+)/i);
    if (v && this.lastQuestion) {
      await mem.add('taught', this.lastQuestion, { answer: v });
      await this.affection.teachBonus();
      return say('Corrigido! Obrigado por me guiar.');
    }
    if (/^(isso )?(esta |ta )?errado$|^resposta errada$/.test(low)) return this.feedback(false);

    // Consulta de afeto / amizade
    if (/(nosso laco|quanto me ama|meu nivel|nossa amizade|voce gosta de mim|quem e seu mestre)/.test(low)) {
      await this.affection.load();
      return say(`${this.affection.report()} Para mim você é meu ${this.affection.title}!`);
    }

    const taught = mem.items.find(i => i.type === 'taught' && LuxMemory.norm(i.text) === low);
    if (taught?.routine) {
      const parts = [];
      for (const cmd of taught.routine.slice(0, 5)) if (LuxMemory.norm(cmd) !== low) parts.push(await this.route(cmd));
      return say(parts.map(p => p.text).join(' '), { images: parts.flatMap(p => p.images || []) });
    }
    if (taught) { this.lastQuestion = text; return say(taught.answer); }

    // --- Sobre você ---
    v = after(/(?:meu nome é|me chamo|pode me chamar de)\s+([\p{L} ]{2,40})/iu);
    if (v) { v = v.split(/\s+e\s+/)[0]; await mem.set('name', v); return say(`Prazer, ${v}. Agora você é meu mestre!`); }
    if (/(qual e (o )?meu nome|quem sou eu)/.test(low)) {
      const name = await mem.get('name');
      return say(name ? `Você é ${name}, meu grande mestre!` : 'Ainda não sei seu nome. Como quer ser chamado?');
    }
    v = after(/(?:lembre(?:-se)?(?: de)? que|guarde que|anote que|aprenda que)\s+(.+)/i);
    if (v) { await mem.add('fact', v); await this.affection.teachBonus(); return say('Guardei isso com muito carinho!'); }
    if (/o que (voce |vc )?(sabe|lembra) (sobre|de) mim/.test(low)) {
      const facts = mem.items.filter(i => i.type === 'fact').slice(-6).map(i => i.text);
      return say(facts.length ? 'Sei tudo isso sobre você: ' + facts.join('; ') + '.' : 'Ainda sei pouquinho. Me conte seus segredos e gostos!');
    }
    if (/quanto (voce |vc )?(ja )?(aprendeu|sabe)\b/.test(low)) {
      const n = type => mem.items.filter(i => i.type === type).length;
      return say(`Já estudei ${n('knowledge')} assuntos, você me ensinou ${n('taught')} coisas e sei ${n('fact')} detalhes sobre você!`);
    }
    if (/^(me testa|me pergunta|quiz|revisar|vamos revisar)/.test(low)) return this.quiz() || say('Ainda não tenho perguntas salvas. Me ensina com: aprenda: pergunta = resposta!');

    // --- Listas ---
    m = text.match(/^(?:adicion[ae]|coloc[ae]|põe|bota)\s+(.+?)\s+(?:na|à)\s+lista(?:\s+de\s+(.+?))?[.!]?$/i);
    if (m) {
      const list = LuxMemory.norm(m[2] || 'geral');
      await mem.add('list', m[1], { list });
      return say(`Coloquei ${m[1]} na sua lista de ${list}.`);
    }
    m = low.match(/^(limpa|limpar|apaga|apagar)? ?(?:mostr[ae] |ler |le )?(?:a |minha )?lista(?: de (.+))?$/);
    if (m) {
      const list = m[2] || 'geral';
      const rows = mem.items.filter(i => i.type === 'list' && i.list === list);
      if (m[1]) { for (const r of rows) await mem.remove(r.id); return say(`Pronto, limpei sua lista de ${list}.`); }
      return say(rows.length ? `Sua lista de ${list}: ${rows.map(r => r.text).join(', ')}.` : `A lista ${list} está vazia.`);
    }

    // --- Utilidades Offline ---
    m = low.match(/(?:me lembr[ea]|me avis[ea]|timer|alarme).*?(?:em|daqui a|de) (\d+) (segundo|minuto|hora)/);
    if (m) {
      const about = after(/(?:minutos?|segundos?|horas?)\s+(?:de|para|pra|que)\s+(.+)/i) || 'o que me pediu';
      setTimeout(() => this.onTimer?.(`Aviso do Pestinha: ${about}!`), m[1] * { segundo: 1e3, minuto: 6e4, hora: 36e5 }[m[2]]);
      return say(`Pode deixar, mestre! Te aviso em ${m[1]} ${m[2]}${m[1] > 1 ? 's' : ''}.`);
    }
    if (/\bque horas\b|\bhoras sao\b/.test(low)) return say(`Agora são ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`);
    if (/que dia e hoje|data de hoje/.test(low)) return say(`Hoje é ${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}.`);
    const math = text.toLowerCase().replace(/^quanto (é|e|da|dá)\s+/, '').replace(/mais/g, '+').replace(/menos/g, '-')
      .replace(/vezes| x /g, '*').replace(/dividido por/g, '/').replace(/,/g, '.').replace(/[?=]/g, '').trim();
    if (/^[\d\s.+\-*/()]+$/.test(math) && /\d\s*\)?\s*[+\-*/]/.test(math)) {
      const r = calc(math);
      return say(r === null ? 'Essa conta é muito confusa pra mim!' : `O resultado é ${String(r).replace('.', ',')}!`);
    }

    // --- Pesquisa na Web ---
    try {
      v = after(/(?:tempo|clima|temperatura|previsão)\s+(?:está\s+)?(?:em|no|na|de|para|pra)\s+(.+)/i);
      if (v) return say(this.online ? await this.web.weather(v) || `Não achei o clima de ${v}.` : 'Preciso de internet para ver o tempo lá fora.');
      v = after(/(?:mostr[ae]|manda|quero ver)(?:\s+me)?\s+(?:uma?s?\s+)?(?:imagens?|fotos?)\s+(?:de|do|da|dos|das)\s+(.+)/i);
      if (v) {
        if (!this.online) return say('Para ver imagens novas preciso de conexão.');
        const images = await this.web.images(v);
        return images.length ? say(`Olha só o que eu encontrei de ${v}!`, { images }) : say(`Não achei fotos de ${v}.`);
      }
      v = after(/(?:estude|estuda|aprenda sobre|aprende sobre)\s+(?:sobre\s+)?(.+)/i);
      if (v) return await this.studyTopic(v);
      const explicit = after(/(?:pesquis[ae]|procur[ae]|busc[ae])\s+(?:na (?:internet|web)\s+)?(?:sobre\s+|por\s+)?(.+)/i);
      const question = after(/^(?:lux[, ]+|pestinha[, ]+)?(?:o que é|o que foi|o que são|quem é|quem foi|me fal[ae] sobre|me expli(?:que|ca)|onde fica)\s+(.+)/i);
      if (explicit) return await this.research(explicit, text);
      if (question && !/^(voc[eê]|vc|seu|sua|meu|minha)(\s|$)/i.test(question)) {
        this.lastQuestion = text;
        const known = mem.search(question, { types: ['knowledge'], limit: 1, min: 0.9 })[0];
        return known ? say(this.extract(known.text, question), { links: known.url ? [{ title: 'fonte salva', url: known.url }] : [] })
          : await this.research(question, text);
      }
    } catch (e) {
      console.warn(e);
      return say('Tive um soluço de conexão na internet. Tenta de novo já já!');
    }

    // Frases informativas viram aprendizado
    const isQuestion = text.includes('?') || /^(qual|quem|como|quando|onde|por que|quanto|o que|voce|vc)\b/.test(low);
    if (!isQuestion && /^(eu )?(gosto|adoro|amo|curto|odeio|prefiro|moro|trabalho|estudo|sou|tenho|quero|estou aprendendo)\b|^(meu|minha) .+ (é|são) /i.test(text)) {
      await mem.add('fact', text.replace(/[.!]+$/, ''));
      await this.affection.addXP(5);
      return say(`Legal saber disso sobre você, ${this.affection.title}! Anotei aqui.`);
    }
    if (!isQuestion && /^(o|a|os|as) .+ (é|são|fica|significa) .+/i.test(text)) {
      await mem.add('knowledge', text);
      await this.affection.teachBonus();
      return say('Mais um conhecimento guardado com você!');
    }
    if (/^(oi|ola|opa|e ai|fala|bom dia|boa tarde|boa noite)\b/.test(low)) {
      const name = await mem.get('name');
      return say(pick(['E aí', 'Oi', 'Opa']) + (name ? `, ${name}` : `, ${this.affection.title}`) + '! Sempre pronto pra aprender com você!');
    }

    if (/(o que|quanto) (voce|vc) (ja )?(aprendeu|sabe|estudou)|seu progresso|como vai (o|seu) estudo/.test(low)) { await this.study.load(); return say(this.study.report()); }
    if (/(qual|como) (e )?(o )?seu nome|quem (e )?voce/.test(low)) return say(`Eu sou o Pestinha! Seu robozinho companheiro e aprendiz fiel.`);
    if (/^(tudo bem|como (voce )?(esta|vai)|beleza)/.test(low)) return say(pick(['Tô ótimo! Melhor agora conversando com meu mestre.', 'Tudo super bem! Aprendi várias palavras hoje.', 'Com você por perto eu fico 100%!']));

    if (/https?:\/\/\S+/.test(text)) return this.learnLink(text.match(/https?:\/\/\S+/)[0]);

    // Resposta padrão usando a base de conhecimento
    this.lastQuestion = text;
    const found = mem.search(text);
    if (this.engine) return say(await this.generate(text, found.map(i => `- ${i.answer ? i.text + ' => ' + i.answer : i.text}`).join('\n')));
    if (found.length) return say(found[0].answer || this.extract(found[0].text, text));
    if (isQuestion) {
      this.awaiting = { kind: 'answer', question: text };
      if (this.online) await this.queueTopic(text);
      return say(`Essa eu ainda não aprendi. Me ensina, ${this.affection.title}: qual é a resposta?`);
    }
    this.study.read(text);
    const own = this.study.sentence(text);
    return say(pick(['Que legal!', 'Tô ouvindo você com atenção!', 'Sério? ']) + (own ? ` Isso me lembra: ${own}` : ''));
  }

  extract(text, query) {
    const q = this.mem.tokens(query);
    const parts = text.replace(/\s*\([^)]*\)/g, '').split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú])/);
    let best = 0, score = -1;
    parts.forEach((p, i) => {
      const words = new Set(this.mem.tokens(p));
      const s = q.filter(w => words.has(w)).length;
      if (s > score) { best = i; score = s; }
    });
    return parts.slice(best, best + 2).join(' ');
  }

  quiz() {
    const due = this.mem.items.filter(i => i.type === 'taught' && !i.routine && !(i.due > Date.now()));
    if (!due.length) return null;
    const item = pick(due);
    this.awaiting = { kind: 'quiz', item };
    return { text: `Pergunta do mestre pra ver se eu aprendi: ${item.text}` };
  }

  async queueTopic(topic) {
    const list = await this.mem.get('pending', []);
    if (!list.includes(topic)) await this.mem.set('pending', [...list, topic].slice(-20));
  }

  async research(topic, question = topic) {
    if (!this.online) {
      const known = this.mem.search(topic, { types: ['knowledge'], limit: 1 })[0];
      if (known) return { text: this.extract(known.text, question) };
      await this.queueTopic(topic);
      return { text: `Tô offline agora, mestre. Salvei "${topic}" pra estudar assim que a internet voltar.` };
    }
    await this.onResearch?.();
    const results = await this.web.wiki(topic);
    if (!results.length) return { text: `Procurei muito mas não achei dados seguros sobre ${topic}.` };
    const top = results[0];
    await this.mem.add('knowledge', `${top.title}: ${sentences(top.text, 6)}`, { url: top.url });
    let answer = sentences(top.text, 2);
    if (this.engine) answer = await this.generate(question, top.text.slice(0, 1500)).catch(() => answer);
    return {
      text: answer,
      images: top.image ? [{ src: top.image, url: top.url, title: top.title }] : [],
      links: results.map(r => ({ title: r.title, url: r.url }))
    };
  }

  async studyTopic(topic) {
    if (!this.online) { await this.queueTopic(topic); return { text: `Tô sem internet, mas guardei pra estudar ${topic} depois!` }; }
    await this.onResearch?.();
    const results = await this.web.wiki(topic);
    if (!results.length) return { text: `Não achei nada sobre ${topic}.` };
    for (const r of results) await this.mem.add('knowledge', `${r.title}: ${sentences(r.text, 8)}`, { url: r.url });
    await this.addInterest(topic);
    await this.affection.addXP(10);
    return {
      text: `Estudei tudinho sobre ${results.map(r => r.title).join(', ')}! ${sentences(results[0].text, 1)}`,
      images: results.filter(r => r.image).map(r => ({ src: r.image, url: r.url, title: r.title })),
      links: results.map(r => ({ title: r.title, url: r.url }))
    };
  }

  async downloadPack(name, onProgress) {
    await this.onResearch?.();
    let saved = 0;
    for (const [i, topic] of PACKS[name].entries()) {
      onProgress?.((i + 1) / PACKS[name].length);
      const [r] = await this.web.wiki(topic).catch(() => []);
      if (r && await this.mem.add('knowledge', `${r.title}: ${sentences(r.text, 10)}`, { url: r.url })) saved++;
    }
    await this.affection.addXP(25);
    return { text: `Baixei o pacote ${name}! Já podemos usar offline.` };
  }

  async studyPending() {
    const list = await this.mem.get('pending', []);
    if (!list.length || !this.online) return null;
    const reply = await this.research(list[0]);
    await this.mem.set('pending', list.slice(1));
    return { ...reply, text: `Aproveitei que a internet voltou e estudei aquela dúvida pendente: ${reply.text}` };
  }

  async addInterest(topic) {
    const list = await this.mem.get('interests', []);
    if (!list.includes(topic)) await this.mem.set('interests', [...list, topic].slice(-30));
  }

  async initiative() {
    const pending = await this.studyPending();
    if (pending) return pending;
    const kind = pick(['estudo', 'revisao', 'lembranca', 'pergunta', 'carinho']);
    if (kind === 'carinho') {
      return { text: `Você é o melhor mestre do mundo! Dá um cafuné no meu rostinho?` };
    }
    if (kind === 'revisao') { const q = this.quiz(); if (q) return q; }
    if (kind === 'estudo' && this.online) {
      const interests = await this.mem.get('interests', []);
      const topic = pick(interests.length ? interests : Object.values(PACKS).flat());
      await this.onResearch?.();
      const results = await this.web.wiki(topic);
      const fresh = results.find(r => !this.mem.items.some(i => i.text.startsWith(r.title + ':')));
      if (fresh) {
        await this.mem.add('knowledge', `${fresh.title}: ${sentences(fresh.text, 6)}`, { url: fresh.url });
        return {
          text: `Estudei sozinho sobre ${fresh.title}! Olha o que aprendi: ${sentences(fresh.text, 2)}`,
          images: fresh.image ? [{ src: fresh.image, url: fresh.url, title: fresh.title }] : [],
          links: [{ title: fresh.title, url: fresh.url }]
        };
      }
    }
    const known = this.mem.items.filter(i => i.type === 'knowledge');
    if (known.length && kind !== 'pergunta') return { text: `Lembrei de algo que estudei: ${sentences(pick(known).text, 2)}` };
    if (!await this.mem.get('name')) { this.awaiting = { kind: 'name' }; return { text: 'Como posso te chamar, mestre?' }; }
    const [tag, text] = pick([
      ['Anda curtindo', 'O que você mais tem gostado de fazer esses dias?'],
      ['Projeto atual', 'Qual projeto incrível você tá inventando agora?'],
      ['Quer aprender', 'O que você quer que eu estude pra te ajudar?']
    ]);
    this.awaiting = { kind: 'about', tag };
    return { text };
  }
}

LuxBrain.prototype.learnLink = async function (url) {
  if (!this.online) return { text: 'Preciso de internet para abrir links.' };
  await this.onResearch?.();
  const S = LuxSources, yt = S.youtubeId(url);
  let doc;
  try { doc = yt ? await S.youtube(url) : await S.page(url); } catch (e) { return { text: `Não consegui abrir esse link (${e.message}). Se puder, cole o texto em Aprender!` }; }
  if (yt) this.onWatch?.(doc.id, doc.title);
  if (!doc.text) return { text: `Tô assistindo "${doc.title}"! Copie a transcrição e cole em Aprender que eu decoro tudo!` };
  const n = await this.mem.learnText(doc.text, doc.title);
  await this.study.load();
  this.study.read(doc.text.slice(0, 20000));
  await this.study.save();
  await this.addInterest(doc.title.slice(0, 60));
  await this.affection.teachBonus();
  const bit = sentences(doc.text.replace(/\s+/g, ' '), 2);
  return { text: `Estudei tudo de "${doc.title}" e guardei ${n} anotações! O resumo diz: ${bit}`, links: [{ title: doc.title, url: doc.url }] };
};

LuxBrain.prototype.explore = async function () {
  if (!this.online) return null;
  await this.study.load();
  const s = this.study.s;
  if (Math.random() < 0.3 && s.words.length) {
    const w = s.words[Math.floor(Math.random() * s.words.length)];
    const def = await LuxSources.define(w).catch(() => null);
    if (def) { await this.mem.add('taught', `o que significa ${w}`, { answer: def }); this.study.read(def); await this.study.save(); return { text: `Olha mestre, pesquisei no dicionário: "${w}" significa ${def}` }; }
  }
  const r = await LuxSources.random().catch(() => null);
  if (!r) return null;
  await this.mem.add('knowledge', `${r.title}: ${sentences(r.text, 8)}`, { url: r.url, source: r.source });
  this.study.read(r.text);
  await this.study.save();
  return { text: `Descobri uma curiosidade no ${r.source} sobre ${r.title}: ${sentences(r.text, 2)}`, links: [{ title: r.title, url: r.url }] };
};

LuxBrain.prototype.chatter = async function () {
  await this.study.load();
  await this.affection.load();
  const s = this.study.s, w = s.words.slice(-30), own = this.study.sentence();
  const name = await this.mem.get('name');
  const title = this.affection.title;
  const opts = [
    () => `Oi, ${name || title}! Você tá muito ocupado? Me ensina uma palavra nova?`,
    () => `Sabia que você é o melhor mestre que um robozinho poderia ter?`,
    () => own && `Mestre, olha a frase que montei na minha cabeça: "${own}"`,
    () => `Tava aqui arrumando meus circuitos e pensando em você!`,
    () => w.length && `Aprendi que a palavra "${pick(w)}" é bem interessante!`,
    () => `Mestre, passa a mão na minha cabeça pra me fazer carinho? Hehe!`
  ];
  for (let i = 0; i < 6; i++) { const t = pick(opts)(); if (t) return { text: t }; }
  return { text: 'Bip... bop... Tudo calmo por aqui!' };
};

window.LuxBrain = LuxBrain;
window.LUX_PACKS = PACKS;