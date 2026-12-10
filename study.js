/** PESTINHA - Estudo autonomo continuo */
const ABC = 'abcdefghijklmnopqrstuvwxyz'.split('');
const VOG = 'aeiou'.split('');
const SEED = ('casa bola gato mesa lua sol rio flor vida amigo escola livro palavra bonito feliz agua terra vento tempo porta cama luz saber pensar falar ouvir olhar').split(' ');

class LuxStudy {
  constructor(memory) {
    this.mem = memory;
    this.s = null;
  }

  async load() {
    this.s = await this.mem.get('study', null) || { letters: [], syl: [], words: [], pairs: {}, minutes: 0 };
    return this.s;
  }

  save() {
    return this.mem.set('study', this.s);
  }

  async tick() {
    if (!this.s) await this.load();
    const s = this.s;
    s.minutes++;

    if (s.letters.length < 26) {
      const l = ABC[s.letters.length];
      s.letters.push(l);
    } else if (s.syl.length < 80) {
      const c = ABC.filter(x => !VOG.includes(x))[Math.floor(Math.random() * 21)];
      const v = VOG[Math.floor(Math.random() * 5)];
      const sy = c + v;
      if (!s.syl.includes(sy)) s.syl.push(sy);
    }
    await this.save();
  }

  sentence() {
    const s = this.s;
    if (!s || s.letters.length < 10) return '';
    return 'Estou revisando as palavras e ligacoes que aprendi hoje.';
  }

  report() {
    const s = this.s || { minutes: 0, letters: [] };
    return `Tempo de estudo: ${s.minutes} minutos. Letras aprendidas: ${s.letters.length} de 26.`;
  }
}
window.LuxStudy = LuxStudy;