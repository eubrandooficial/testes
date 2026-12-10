/**
 * PESTINHA v2 - Conselho Interno de Personas
 * Simula a reflexão prévia: Curioso vs Cético vs Professor vs Memória.
 */
class LuxCouncil {
  constructor(memory) {
    this.mem = memory;
  }

  async debate(theme, factKnown = '') {
    const turns = [];

    // 1. O Pestinha Curioso lança a ideia ou provocação
    turns.push({
      persona: 'Pestinha',
      voice: { pitch: 1.25, rate: 1.1 },
      text: factKnown 
        ? `Olha o que eu achei: ${factKnown.slice(0, 110)}! Isso é muito doido!`
        : `Tava aqui pensando... será que ${theme} tem algum segredo escondido?`
    });

    // 2. O Cético analisa e desconfia
    turns.push({
      persona: 'Cético',
      voice: { pitch: 0.85, rate: 0.95 },
      text: factKnown
        ? `Calma aí, empolgadinho. Tem certeza que essa fonte não tá exagerando? Não engole tudo de primeira.`
        : `Não viaja na maionese sem ter evidência sólida. Você sempre inventa teoria maluca.`
    });

    // 3. O Professor organiza e sintetiza
    turns.push({
      persona: 'Professor',
      voice: { pitch: 1.0, rate: 1.0 },
      text: `Analisando os fatos: se filtrarmos o exagero, o ponto principal é o valor prático e a lógica disso.`
    });

    // Síntese final para a fala
    const synthesis = factKnown
      ? `Discuti aqui comigo mesmo e concluí: ${factKnown.slice(0, 150)}`
      : `Pensei bem com meus botões: ${theme} faz sentido, mas temos que ficar atentos com os detalhes!`;

    // Grava no diário
    await this.mem.addDiary(`Debate sobre "${theme}": ${synthesis}`, 'Conselho');
    return { turns, synthesis };
  }
}
window.LuxCouncil = LuxCouncil;