/** PESTINHA - Estuda sozinho a cada minuto, como uma criança: letras → sílabas → palavras → frases */
const ABC = 'abcdefghijklmnopqrstuvwxyz'.split(''), VOG = 'aeiou'.split('');
const SEED = ('casa bola gato pato sapo mesa lua sol mar rio flor vida amigo amiga escola livro letra palavra bonito feliz brincar correr pular comer dormir sonho noite dia agua fogo terra vento nuvem chuva menino menina mamae papai bebe dado cola pipoca banana macaco cavalo rato vaca boneca janela porta cama luz cor azul verde roxo doce mel leite caneta papel lousa saber pensar falar ouvir olhar gostar querer poder ' +
  'sim nao oi tchau obrigado legal muito pouco grande pequeno novo velho bom ruim hoje amanha ontem agora sempre nunca tudo nada aqui ali porque como quando onde').split(' ');

class LuxStudy {
  constructor(memory) { this.mem = memory; this.s = null; }
  async load() {
    this.s = await this.mem.get('study', null) || { letters: [], syl: [], words: [], pairs: {}, minutes: 0, read: 0 };
    return this.s;
  }
  save() { return this.mem.set('study', this.s); }
  get level() { const s = this.s; return s.letters.length < 26 ? 1 : s.syl.length < 60 ? 2 : s.words.length < 120 ? 3 : 4; }
  vocab() {
    const v = new Set(SEED);
    for (const i of this.mem.items) for (const w of LuxMemory.norm(i.text + ' ' + (i.answer || '')).split(' ')) if (w.length > 1 && w.length < 14) v.add(w);
    return v;
  }
  // aprende pares de palavras (quem vem depois de quem) para falar mais fluido
  read(text) {
    const w = LuxMemory.norm(text).split(' ').filter(Boolean), p = this.s.pairs;
    for (let i = 0; i < w.length - 1; i++) { const n = (p[w[i]] ||= {}); n[w[i + 1]] = (n[w[i + 1]] || 0) + 1; }
    const keys = Object.keys(p);
    if (keys.length > 4000) for (const k of keys.slice(0, 500)) delete p[k];
  }
  // uma "aula" por minuto; devolve o que aprendeu (ou null)
  async tick() {
    if (!this.s) await this.load();
    const s = this.s, rnd = l => l[Math.floor(Math.random() * l.length)];
    s.minutes++;
    let note = null;
    if (s.letters.length < 26) {
      const l = ABC[s.letters.length];
      s.letters.push(l);
      const ex = SEED.find(w => w[0] === l);
      note = { kind: 'letra', text: `Aprendi a letra ${l.toUpperCase()}!` + (ex ? ` ${l.toUpperCase()} de ${ex}.` : '') };
    } else if (s.syl.length < 100) {
      const novas = [];
      for (let k = 0; k < 4; k++) {
        const c = rnd(ABC.filter(x => !VOG.includes(x))), sy = Math.random() < .25 ? c + rnd(VOG) + rnd(['r', 's', 'l', 'm', 'n']) : c + rnd(VOG);
        if (!s.syl.includes(sy)) { s.syl.push(sy); novas.push(sy); }
      }
      if (novas.length) note = { kind: 'silaba', text: `Juntei letras: ${novas.map(x => x.toUpperCase()).join(', ')}. ${rnd(['Que som engraçado!', 'Tô ficando bom nisso.', 'Repete comigo!'])}` };
    }
    if (s.syl.length > 10) {   // tenta formar palavras com sílabas
      const v = this.vocab();
      for (let k = 0; k < 40 && !note?.word; k++) {
        const parts = Array.from({ length: 2 + (Math.random() < .3) }, () => rnd(s.syl)), w = parts.join('');
        if (v.has(w) && !s.words.includes(w)) { s.words.push(w); note = { kind: 'palavra', word: w, text: `Descobri uma palavra juntando sílabas: ${w.toUpperCase()}! ${parts.join('-')}.` }; }
      }
      if (!note?.word && Math.random() < .4) {   // aprende do vocabulário
        const w = rnd([...v].filter(x => !s.words.includes(x) && x.length > 2));
        if (w) { s.words.push(w); note ||= { kind: 'palavra', word: w, text: `Palavra nova: ${w}. ${w.length} letras, começa com ${w[0].toUpperCase()}.` }; }
      }
    }
    // lê um pouco do que já guardou, para aprender frases
    const items = this.mem.items;
    for (let k = 0; k < 3 && items.length; k++) this.read(items[s.read++ % items.length].text);
    s.words = s.words.slice(-1500);
    await this.save();
    return note;
  }
  // monta uma frase com o que aprendeu, puxando pelo assunto
  sentence(about = '') {
    const p = this.s?.pairs || {}, keys = Object.keys(p);
    if (keys.length < 30) return '';
    const hint = LuxMemory.norm(about).split(' ').filter(w => p[w] && w.length > 3);
    let w = hint.length ? hint[Math.floor(Math.random() * hint.length)] : keys[Math.floor(Math.random() * keys.length)];
    const out = [w];
    for (let i = 0; i < 14 && p[w]; i++) {
      const opts = Object.entries(p[w]), tot = opts.reduce((a, [, c]) => a + c, 0);
      let r = Math.random() * tot;
      w = opts.find(([, c]) => (r -= c) < 0)[0];
      if (out.slice(-3).includes(w)) break;
      out.push(w);
    }
    return out.length > 3 ? out.join(' ').replace(/^./, c => c.toUpperCase()) + '.' : '';
  }
  report() {
    const s = this.s;
    return `Já estudei ${s.minutes} minutos. Sei ${s.letters.length} letras, ${s.syl.length} sílabas, ${s.words.length} palavras e ${Object.keys(s.pairs).length} ligações entre palavras. Estou no nível ${this.level} de 4.`;
  }
}
window.LuxStudy = LuxStudy;
