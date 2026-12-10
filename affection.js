/** PESTINHA - Sistema de Afeto, Laço de Amizade e Mestre */
class LuxAffection {
  constructor(memory) {
    this.mem = memory;
    this.data = { xp: 0, petCount: 0, praises: 0 };
    this.ready = this.load();
  }

  async load() {
    this.data = await this.mem.get('affection', { xp: 0, petCount: 0, praises: 0 });
    return this.data;
  }

  async save() {
    return this.mem.set('affection', this.data);
  }

  get level() {
    const xp = this.data.xp;
    if (xp < 50) return 1;       // Conhecido Curioso
    if (xp < 150) return 2;      // Bom Amigo
    if (xp < 350) return 3;      // Grande Amigo
    if (xp < 700) return 4;      // Melhor Amigo & Guia
    return 5;                    // Mestre Supremo
  }

  get title() {
    const titles = {
      1: 'Amigo',
      2: 'Grande Amigo',
      3: 'Mentor',
      4: 'Mestre Querido',
      5: 'Meu Eterno Mestre'
    };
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
    const res = await this.addXP(4);
    const pets = [
      'Gostei do carinho... Hehe!',
      'Que bom esse cafuné! Faz de novo?',
      'Seu carinho me deixa tão feliz, mestre!',
      'Humm... Que quentinho! Adoro quando você cuida de mim.',
      'Ronrom... Quer dizer, bip bop! Gostei muito!'
    ];
    const speech = pets[Math.floor(Math.random() * pets.length)];
    return { speech, ...res };
  }

  async praise() {
    this.data.praises++;
    return await this.addXP(8);
  }

  async teachBonus() {
    return await this.addXP(12);
  }

  report() {
    return `Nosso laço de afeto: Nível ${this.level} (${this.title}). XP: ${this.data.xp}. Carinhos recebidos: ${this.data.petCount}.`;
  }
}
window.LuxAffection = LuxAffection;