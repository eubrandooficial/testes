/**
 * PESTINHA v2 - Pet Virtual Companheiro ("Fagulha")
 * Vive no quarto, sente fome, sono e provoca eventos cômicos pro Pestinha reagir.
 */
class LuxPet {
  constructor(memory) {
    this.mem = memory;
    this.state = { name: 'Fagulha', hunger: 30, energy: 80, happiness: 75, lastTick: Date.now() };
    this.load();
  }

  async load() {
    this.state = await this.mem.get('pet_state', this.state);
  }

  async save() {
    this.state.lastTick = Date.now();
    await this.mem.set('pet_state', this.state);
  }

  feed() {
    this.state.hunger = Math.max(0, this.state.hunger - 40);
    this.state.happiness = Math.min(100, this.state.happiness + 20);
    this.save();
    return 'Fagulha mastigou o peixinho e ronronou alto!';
  }

  caress() {
    this.state.happiness = Math.min(100, this.state.happiness + 15);
    this.save();
    return 'Fagulha se esfregou no seu pé todo manhoso!';
  }

  play() {
    if (this.state.energy < 20) return 'Fagulha está com soninho demais pra caçar o laser.';
    this.state.energy = Math.max(0, this.state.energy - 25);
    this.state.hunger = Math.min(100, this.state.hunger + 15);
    this.state.happiness = Math.min(100, this.state.happiness + 25);
    this.save();
    return 'Fagulha deu um salto acrobático e quase derrubou o abajur!';
  }

  tick() {
    this.state.hunger = Math.min(100, this.state.hunger + 5);
    this.state.energy = Math.min(100, this.state.energy + 4);
    if (this.state.hunger > 70) {
      return 'Fagulha está miando fininho perto da tigela vazia.';
    }
    if (Math.random() < 0.25) {
      const peripécias = [
        'Fagulha pulou no teclado e digitou "asdfghjk"!',
        'Fagulha tentou caçar uma mosca invisível na parede.',
        'Fagulha dormiu em cima dos cadernos do Pestinha.'
      ];
      return peripécias[Math.floor(Math.random() * peripécias.length)];
    }
    return null;
  }
}
window.LuxPet = LuxPet;