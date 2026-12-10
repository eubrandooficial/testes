/**
 * PESTINHA v2 - Cérebro Central
 * Coordena Senso Comum, Conselho, Aprendizado, Diário e Mágoas.
 */
class LuxBrain {
  constructor(memory, search) {
    this.mem = memory;
    this.search = search;
    this.affection = new LuxAffection(memory);
    this.council = new LuxCouncil(memory);
    this.pet = new LuxPet(memory);
    this.onCouncilDebate = null;
  }

  async process(input) {
    const raw = (input || '').trim();
    if (!raw) return { text: 'Ué, você mandou o silêncio? Eu não leio pensamentos ainda!' };

    // 1. Checa birra extrema
    if (this.affection.isTantrum && Math.random() < 0.4) {
      const grudge = this.mem.grudges[0]?.reason || 'Tô chateado com o seu sumiço!';
      return { text: `Humpf! Nem sei se quero te responder agora. ${grudge}` };
    }

    // 2. Consulta a base de senso comum instantânea
    const common = LuxCommonSense.find(raw);
    if (common) {
      await this.affection.addXP(2);
      return { text: common };
    }

    // 3. Consulta as memórias gravadas
    const memoryHit = this.mem.search(raw, { minScore: 0.6, limit: 1 })[0];
    if (memoryHit) {
      await this.affection.addXP(3);
      return { text: `Lembro que você me ensinou isso: ${memoryHit.answer || memoryHit.text}` };
    }

    // 4. Se não sabe, orquestra pesquisa multi-fonte
    const researched = await this.search.orchestrate(raw);
    if (researched) {
      // Dispara o debate interno do conselho
      const debateResult = await this.council.debate(raw, researched.text);
      if (this.onCouncilDebate) this.onCouncilDebate(debateResult);

      // Salva no banco de memórias
      await this.mem.add('knowledge', researched.text, { query: raw, source: researched.source });
      await this.affection.addXP(6);

      return {
        text: debateResult.synthesis,
        links: researched.url ? [{ title: researched.source, url: researched.url }] : [],
        images: researched.image ? [{ src: researched.image, title: researched.title }] : []
      };
    }

    // 5. Se mesmo assim não achar, admite com personalidade
    return {
      text: `Olha, revirei meus circuitos e a internet mas não achei nada confiável sobre isso. Me ensina? É só digitar: aprenda: [sua explicação].`
    };
  }

  async learn(text, source = 'usuário') {
    const clean = text.trim();
    if (!clean) return 0;
    const item = await this.mem.add('taught', clean, { source });
    await this.mem.addDiary(`Aprendi: "${clean.slice(0, 60)}..." ensinado por ${source}.`, 'Pestinha');
    await this.affection.addXP(8);
    return item ? 1 : 0;
  }
}
window.LuxBrain = LuxBrain;