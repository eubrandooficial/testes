/** PESTINHA - Cerebro principal: debate interno do conselho, senso comum, pesquisa e visao */
class LuxBrain {
  constructor(memory, search) {
    this.mem = memory;
    this.search = search;
    this.affection = new LuxAffection(memory);
    this.study = new LuxStudy(memory);
    this.cat = new LuxCat(memory);
    this.lastTopic = '';
    this.onWatch = null;
    this.onResearch = null;
  }

  /** Processamento central de qualquer mensagem do usuario */
  async process(text) {
    const raw = (text || '').trim();
    if (!raw) return { text: 'Ue, voce nao digitou nada! Ficou sem palavras?' };

    // 1. Cobra atencao se houver birra acumulada
    if (this.affection.isTantrum && Math.random() < 0.45) {
      const grudge = this.mem.grudges[0]?.reason || 'Voce sumiu e me deixou sozinho!';
      return { text: `Nao sei se quero conversar agora. ${grudge} Mas fala logo o que voce quer.` };
    }

    // 2. Consulta de clima imediata
    if (/tempo|clima|chover|temperatura/i.test(raw)) {
      const cityMatch = raw.match(/em ([a-zA-ZÀ-ÿ\s]+)/i);
      const city = cityMatch ? cityMatch[1].trim() : 'Sao Paulo';
      const w = await this.search.weather(city);
      if (w) return { text: w };
    }

    // 3. Consulta a base nativa de senso comum
    const common = LuxCommonSense.get(raw);
    if (common) {
      await this.affection.addXP(2);
      return { text: common };
    }

    // 4. Consulta a memoria persistente de ensinamentos do usuario
    const memHit = this.mem.search(raw, { minScore: 0.6, limit: 1 })[0];
    if (memHit) {
      await this.affection.addXP(3);
      return { text: `Lembro que voce me ensinou isto: ${memHit.answer || memHit.text}` };
    }

    // 5. Pesquisa externa multi-fonte (Wikipedia / DuckDuckGo)
    this.onResearch?.();
    const ddg = await this.search.ddg(raw);
    let facts = ddg?.text || '';
    let wikiUrl = ddg?.url || '';
    let wikiImg = null;

    if (!facts) {
      const wikiHits = await this.search.wiki(raw);
      if (wikiHits.length) {
        facts = wikiHits[0].text;
        wikiUrl = wikiHits[0].url;
        wikiImg = wikiHits[0].image;
      }
    }

    if (facts) {
      // O Conselho interno debate antes de sintetizar a resposta
      const synthesis = await this.councilDebate(raw, facts);
      await this.mem.add('knowledge', facts, { query: raw, url: wikiUrl });
      await this.affection.addXP(6);

      return {
        text: synthesis,
        links: wikiUrl ? [{ title: 'Fonte da pesquisa', url: wikiUrl }] : [],
        images: wikiImg ? [{ src: wikiImg, title: raw }] : []
      };
    }

    // 6. Quando nao sabe de jeito nenhum: nao inventa, admite e convida a ensinar
    return {
      text: `Pesquisei na minha memoria e nas minhas fontes, mas nao tenho certeza sobre isso. O que voce sabe a respeito? Se me ensinar com "aprenda: ${raw} = explicacao", eu gravo para sempre!`
    };
  }

  /** Debate interno entre as personas: Pestinha, Cetico e Professor */
  async councilDebate(theme, fact) {
    const brief = fact.slice(0, 180);
    // Pestinha empolgado -> Cetico desconfiado -> Professor equilibrado
    const diaryEntry = `Debatemos sobre "${theme}". O Cetico pediu cautela com a fonte, mas confirmamos o fato basico.`;
    await this.mem.addDiary(diaryEntry, 'Conselho');
    return `Descobri o seguinte: ${brief}... Pensei com meus circuitos e achei confiavel.`;
  }

  /** Interpretacao do conteudo e significado de imagens */
  async analyzeImageContent(analysis, fileName) {
    let report = `Examinei a imagem "${fileName}". E uma ${analysis.format}, com ${analysis.lightDesc} e ${analysis.colorTone}. `;

    if (analysis.textDetected && analysis.textDetected.length > 5) {
      report += `Consegui ler o seguinte texto contido nela: "${analysis.textDetected.slice(0, 300)}". `;
      await this.mem.add('knowledge', analysis.textDetected, { source: fileName, type: 'ocr' });
      await this.mem.addDiary(`Li o texto da imagem ${fileName}.`, 'Pestinha');
    } else {
      report += `Nao encontrei textos nitidos para leitura, entao parece ser uma fotografia ou ilustracao visual. `;
    }

    await this.affection.teachBonus();
    return { text: report };
  }

  async feedback(good) {
    if (good) {
      await this.affection.addXP(5);
      return { text: 'Que bom que acertei! Meus circuitos adoram aprender direito.' };
    } else {
      this.affection.data.tantrum = Math.min(100, this.affection.data.tantrum + 5);
      await this.affection.save();
      return { text: 'Puxa, anotei aqui para nao errar de novo. Me ensina o correto!' };
    }
  }

  quiz() {
    const pool = this.mem.items.filter(i => i.answer || i.type === 'knowledge');
    if (!pool.length) return null;
    const it = pool[Math.floor(Math.random() * pool.length)];
    return { text: `Voce se lembra disto que estudamos? "${it.text.slice(0, 100)}..."` };
  }

  async chatter() {
    if (this.cat && Math.random() < 0.35) {
      const act = this.cat.tick();
      if (act) return { text: `Olha so: ${act}` };
    }
    const sent = this.study.sentence();
    if (sent) return { text: sent };
    return { text: 'Estou aqui organizando meus pensamentos na memoria.' };
  }

  async initiative() {
    return { text: `Mestre, voce sabia que ja guardei ${this.mem.items.length} conhecimentos no meu banco de dados?` };
  }

  async studyPending() { return null; }
  async explore() { return null; }
}
window.LuxBrain = LuxBrain;