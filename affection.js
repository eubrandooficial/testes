/**
 * PESTINHA v2 - Psicologia, Humor, Birra e Afeto
 * Modela: Energia, Curiosidade, Mau-humor/Birra e Mágoa persistida.
 */
class LuxAffection {
  constructor(memory) {
    this.mem = memory;
    this.data = { xp: 0, petCount: 0, energy: 100, curiosity: 80, tantrum: 0, lastSeen: Date.now() };
    this.ready = this.load();
  }

  async load() {
    this.data = await this.mem.get('affection', this.data);
    this.evaluateAbsence();
    return this.data;
  }

  async save() {
    this.data.lastSeen = Date.now();
    return this.mem.set('affection', this.data);
  }

  evaluateAbsence() {
    const now = Date.now();
    const hours = (now - (this.data.lastSeen || now)) / (1000 * 60 * 60);
    if (hours > 24) {
      this.data.tantrum = Math.min(100, this.data.tantrum + Math.round(hours * 2));
      this.mem.addGrudge(`Você sumiu por mais de ${Math.round(hours)} horas sem me avisar!`, Math.round(hours / 12));
    } else {
      this.data.tantrum = Math.max(0, this.data.tantrum - 10);
    }
  }

  get isTantrum() { return this.data.tantrum >= 50; }
  get isSleepy() { return this.data.energy <= 20; }

  get level() {
    const xp = this.data.xp;
    if (xp < 60) return 1;
    if (xp < 180) return 2;
    if (xp < 400) return 3;
    if (xp < 800) return 4;
    return 5;
  }

  get title() {
    const t = { 1: 'Humano Estranho', 2: 'Companheiro', 3: 'Mestre Amigo', 4: 'Grande Mentor', 5: 'Meu Eterno Mestre' };
    return t[this.level];
  }

  async addXP(n) {
    const old = this.level;
    this.data.xp += n;
    this.data.curiosity = Math.min(100, this.data.curiosity + 5);
    await this.save();
    return { leveledUp: this.level > old, level: this.level, title: this.title };
  }

  async pet() {
    this.data.petCount++;
    if (this.data.tantrum > 0) {
      this.data.tantrum = Math.max(0, this.data.tantrum - 25);
      await this.save();
      return { speech: 'Humpf... Fazer carinho na cabeça agora não apaga seu sumiço, mas confesso que é bom.', leveledUp: false };
    }
    const res = await this.addXP(4);
    const falas = [
      'Gostei do cafuné... Faz de novo!',
      'Hehe, fez cócega nos meus circuitos!',
      'Assim eu fico manhoso, mestre...',
      'Cafuné quentinho! Minha birra evaporou toda.'
    ];
    return { speech: falas[Math.floor(Math.random() * falas.length)], ...res };
  }

  report() {
    return `Nível ${this.level} (${this.title}) | Energia: ${this.data.energy}% | Curiosidade: ${this.data.curiosity}% | Birra: ${this.data.tantrum}%`;
  }
}
window.LuxAffection = LuxAffection;