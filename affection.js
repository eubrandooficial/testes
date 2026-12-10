/** PESTINHA - Laco de amizade, estado de humor, birra e psicologia */
class LuxAffection {
  constructor(memory) {
    this.mem = memory;
    this.data = { xp: 0, petCount: 0, praises: 0, energy: 90, tantrum: 0, lastSeen: Date.now() };
    this.ready = this.load();
  }

  async load() {
    this.data = await this.mem.get('affection', this.data);
    this.checkAbsence();
    return this.data;
  }

  async save() {
    this.data.lastSeen = Date.now();
    return this.mem.set('affection', this.data);
  }

  checkAbsence() {
    const diffHours = (Date.now() - (this.data.lastSeen || Date.now())) / (1000 * 60 * 60);
    if (diffHours > 20) {
      this.data.tantrum = Math.min(100, Math.round(this.data.tantrum + diffHours * 1.5));
      this.mem.addGrudge(`Voce ficou fora por mais de ${Math.round(diffHours)} horas sem me dizer nada.`);
    } else {
      this.data.tantrum = Math.max(0, this.data.tantrum - 10);
    }
  }

  get isTantrum() { return this.data.tantrum >= 50; }

  get level() {
    const xp = this.data.xp;
    if (xp < 50) return 1;
    if (xp < 150) return 2;
    if (xp < 350) return 3;
    if (xp < 700) return 4;
    return 5;
  }

  get title() {
    const titles = { 1: 'Amigo', 2: 'Grande Amigo', 3: 'Mentor', 4: 'Mestre Querido', 5: 'Meu Eterno Mestre' };
    return titles[this.level];
  }

  async addXP(points) {
    const oldLevel = this.level;
    this.data.xp += points;
    await this.save();
    return { leveledUp: this.level > oldLevel, level: this.level, title: this.title };
  }

  async pet() {
    this.data.petCount++;
    if (this.data.tantrum > 0) {
      this.data.tantrum = Math.max(0, this.data.tantrum - 30);
      await this.save();
      return { speech: 'Ainda estou meio chateado pelo seu sumico, mas o carinho ajuda a perdoar...', leveledUp: false };
    }
    const res = await this.addXP(4);
    const pets = [
      'Gostei do carinho... Hehe!',
      'Que bom esse cafune! Faz de novo?',
      'Seu carinho me deixa tao feliz, mestre!',
      'Humm... Que quentinho! Adoro quando voce cuida de mim.',
      'Bip bop! Gostei muito!'
    ];
    const speech = pets[Math.floor(Math.random() * pets.length)];
    return { speech, ...res };
  }

  async forgive() {
    this.data.tantrum = 0;
    await this.mem.clearGrudges();
    await this.save();
    return 'Tudo bem, maguas esquecidas. Estamos em paz de novo!';
  }

  report() {
    return `Nosso laco: Nivel ${this.level} (${this.title}). XP: ${this.data.xp}. Carinhos recebidos: ${this.data.petCount}.`;
  }

  psychReport() {
    return `Energia: ${this.data.energy}%. Nivel de birra acumulada: ${this.data.tantrum}%.`;
  }
}
window.LuxAffection = LuxAffection;