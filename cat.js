/** PESTINHA - O Gato de estimacao que habita o quarto */
class LuxCat {
  constructor(memory) {
    this.mem = memory;
    this.name = 'Frajola';
    this.state = { hunger: 20, happiness: 80, energy: 70, lastTick: Date.now() };
    this.load();
  }

  async load() {
    this.state = await this.mem.get('cat_state', this.state);
  }

  async save() {
    this.state.lastTick = Date.now();
    await this.mem.set('cat_state', this.state);
  }

  feed() {
    this.state.hunger = Math.max(0, this.state.hunger - 45);
    this.state.happiness = Math.min(100, this.state.happiness + 20);
    this.save();
    return `${this.name} comeu a racao toda e limpou os bigodes com a pata.`;
  }

  pet() {
    this.state.happiness = Math.min(100, this.state.happiness + 15);
    this.save();
    return `${this.name} se esfregou no seu braco e ronronou baixo.`;
  }

  play() {
    if (this.state.energy < 20) return `${this.name} esta com sono demais para correr agora.`;
    this.state.energy = Math.max(0, this.state.energy - 30);
    this.state.hunger = Math.min(100, this.state.hunger + 15);
    this.state.happiness = Math.min(100, this.state.happiness + 30);
    this.save();
    return `${this.name} saltou atras do novelo de la e quase derrubou os blocos!`;
  }

  tick() {
    this.state.hunger = Math.min(100, this.state.hunger + 4);
    this.state.energy = Math.min(100, this.state.energy + 5);
    if (this.state.hunger >= 80) {
      return `${this.name} esta miando ao lado do pratinho vazio pedindo racao.`;
    }
    if (Math.random() < 0.25) {
      const atos = [
        `${this.name} deitou em cima da mesa perto do monitor.`,
        `${this.name} ficou encarando o teto fixamente como se visse algo invisivel.`,
        `${this.name} foi ate a janela tomar o solzinho da manha.`
      ];
      return atos[Math.floor(Math.random() * atos.length)];
    }
    return null;
  }

  report() {
    return `Nome: ${this.name}. Fome: ${this.state.hunger}%, Felicidade: ${this.state.happiness}%, Energia: ${this.state.energy}%.`;
  }
}
window.LuxCat = LuxCat;