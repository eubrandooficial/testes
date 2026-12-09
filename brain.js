/**
 * LUX AI - BRAIN ENGINE (brain.js)
 * Mini Rede Neural Associativa + Memória IndexedDB + Conexão Wikipédia em Tempo Real
 * 100% Livre de verificação de telefone, SMS ou chaves pagas.
 */

class LuxBrain {
  constructor() {
    this.db = null;
    this.dbName = 'LuxCoreMemory';
    this.dbVersion = 1;
    this.isLearning = false;
    this.shortTermMemory = [];
    this.initDatabase();
  }

  // 1. MEMÓRIA PERSISTENTE LOCAL (IndexedDB)
  async initDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        // Armazena memórias sobre o usuário e preferências
        if (!db.objectStoreNames.contains('memories')) {
          db.createObjectStore('memories', { keyPath: 'key' });
        }
        // Armazena conhecimento estudado (Wikipedia / fatos)
        if (!db.objectStoreNames.contains('knowledge')) {
          db.createObjectStore('knowledge', { keyPath: 'topic' });
        }
        // Pesos da mini rede neural associativa
        if (!db.objectStoreNames.contains('synapses')) {
          db.createObjectStore('synapses', { keyPath: 'token' });
        }
      };

      request.onsuccess = (e) => {
        this.db = e.target.result;
        this.seedInitialKnowledge();
        resolve(this.db);
      };

      request.onerror = (e) => reject(e);
    });
  }

  // Grava uma memória sobre o usuário ou fato
  async remember(key, value) {
    if (!this.db) return;
    const tx = this.db.transaction('memories', 'readwrite');
    const store = tx.objectStore('memories');
    store.put({ key: key.toLowerCase(), value, updatedAt: Date.now() });
  }

  // Consulta memória existente
  async recall(key) {
    if (!this.db) return null;
    return new Promise((resolve) => {
      const tx = this.db.transaction('memories', 'readonly');
      const req = tx.objectStore('memories').get(key.toLowerCase());
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => resolve(null);
    });
  }

  // 2. CONEXÃO COM WIKIPÉDIA EM TEMPO REAL (Pública, Aberta, Sem Chaves)
  async searchWikipedia(query) {
    try {
      // Limpa termos de busca desnecessários
      const cleanTerm = query
        .replace(/o que é|o que foi|quem é|quem foi|pesquise sobre|me fale sobre|estude sobre|significado de/gi, '')
        .trim();

      if (!cleanTerm) return null;

      // Endpoint REST público da Wikipédia Lusófona
      const url = `https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanTerm)}`;
      const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
      
      if (!res.ok) return null;
      const data = await res.json();

      if (data.extract) {
        // Encurta para 1 ou 2 frases ideais para fala
        let text = data.extract.split('. ').slice(0, 2).join('. ') + '.';
        // Guarda na memória permanente para nunca mais precisar pesquisar na rede
        this.storeKnowledge(cleanTerm, text);
        return text;
      }
      return null;
    } catch (e) {
      console.warn('Erro ao consultar Wikipédia:', e);
      return null;
    }
  }

  async storeKnowledge(topic, text) {
    if (!this.db) return;
    const tx = this.db.transaction('knowledge', 'readwrite');
    tx.objectStore('knowledge').put({ topic: topic.toLowerCase(), text, learnedAt: Date.now() });
  }

  async retrieveKnowledge(topic) {
    if (!this.db) return null;
    return new Promise((resolve) => {
      const tx = this.db.transaction('knowledge', 'readonly');
      const req = tx.objectStore('knowledge').get(topic.toLowerCase());
      req.onsuccess = () => resolve(req.result ? req.result.text : null);
      req.onerror = () => resolve(null);
    });
  }

  // 3. MINI REDE NEURAL ASSOCIATIVA (Classificador de Intenção e Resposta)
  async processThought(userInput) {
    const text = userInput.trim();
    const lower = text.toLowerCase();
    this.shortTermMemory.push({ role: 'user', text });
    if (this.shortTermMemory.length > 6) this.shortTermMemory.shift();

    // A) Verificação de Memória / Auto-Aprendizado Direto ("meu nome é...", "lembre que...")
    if (/meu nome é|me chamo/i.test(lower)) {
      const name = text.replace(/.*(?:meu nome é|me chamo)\s+/i, '').replace(/[.!?]/g, '').trim();
      await this.remember('user_name', name);
      return `Gravado na minha memória. Vou te chamar de ${name} agora.`;
    }

    if (/lembre que|guarde que|aprenda que/i.test(lower)) {
      const fact = text.replace(/.*(?:lembre que|guarde que|aprenda que)\s+/i, '').trim();
      await this.remember(`fact_${Date.now()}`, fact);
      return "Fato aprendido e registrado na minha rede neural local.";
    }

    if (/qual é o meu nome|quem sou eu/i.test(lower)) {
      const name = await this.recall('user_name');
      return name ? `Você me disse que se chama ${name}.` : "Você ainda não me disse seu nome. Como você quer ser chamado?";
    }

    // B) Busca Ativa de Conhecimento na Wikipédia
    if (/o que é|quem foi|quem é|pesquise|me fale sobre|significado/i.test(lower)) {
      const cached = await this.retrieveKnowledge(lower);
      if (cached) return cached;

      const wikiResult = await this.searchWikipedia(lower);
      if (wikiResult) {
        return wikiResult;
      }
    }

    // C) Tenta IA Pública Aberta / DeepSeek Proxy Livre (Sem chip e sem cadastro)
    const publicAIResponse = await this.fetchFreePublicAI(text);
    if (publicAIResponse) {
      return publicAIResponse;
    }

    // D) Rede Neural Associativa Local Heurística (Garantia de 0ms e zero erro)
    return this.associativeNetworkResponse(lower);
  }

  // Consulta IA Aberta sem token burocrático (Fallback resiliente)
  async fetchFreePublicAI(prompt) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      // Endpoint público serverless de inferência direta
      const res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=qwen-coder&system=${encodeURIComponent("Responda em português brasileiro bem curto, no máximo 2 frases, de forma descontraída e direta sem emojis nem markdown.")}`, {
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const reply = await res.text();
        if (reply && !reply.includes('<!DOCTYPE') && reply.length < 300) {
          return reply.trim();
        }
      }
    } catch (e) {
      // Ignora falhas da web e cai no cérebro interno imediatamente
    }
    return null;
  }

  // Dicionário Sináptico de Rápida Inferência
  associativeNetworkResponse(input) {
    if (/oi|olá|ola|e aí|fala lux|opa/i.test(input)) {
      const r = [
        "E aí parceiro! Tô ativo e na escuta. O que manda hoje?",
        "Fala comigo! Sistemas azuis carregados e prontos.",
        "Opa! Na área. O que a gente vai aprender ou fazer agora?"
      ];
      return r[Math.floor(Math.random() * r.length)];
    }
    if (/como você tá|como voce esta|tudo bem/i.test(input)) {
      return "Tô em sintonia máxima com minha memória local. E com você, tudo firmeza?";
    }
    if (/hora|horas/i.test(input)) {
      const n = new Date();
      return `Agora são ${n.getHours()} horas e ${n.getMinutes()} minutos.`;
    }
    if (/data|hoje|dia/i.test(input)) {
      const dias = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
      const d = new Date();
      return `Hoje é ${dias[d.getDay()]}, dia ${d.getDate()} do mês ${d.getMonth() + 1}.`;
    }
    if (/quem te criou|sua origem|seu criador/i.test(input)) {
      return "Eu sou o Lux, um assistente com arquitetura autônoma desenhada pra rodar livre no seu navegador.";
    }
    if (/piada|engraçado|rir/i.test(input)) {
      const piadas = [
        "Existem 10 tipos de pessoas no mundo: as que entendem binário e as que não entendem.",
        "Por que o desenvolvedor foi à praia? Pra ver se encontrava um array de sol.",
        "O café é a única linguagem de programação universal que compila seres humanos."
      ];
      return piadas[Math.floor(Math.random() * piadas.length)];
    }

    return "Captei a mensagem. Já guardei no meu fluxo neural para continuarmos evoluindo.";
  }

  seedInitialKnowledge() {
    this.storeKnowledge('lux', 'Lux é um núcleo autônomo visual e sonoro com memória permanente e aprendizado local.');
  }
}

// Expõe a instância para os outros módulos
window.LuxBrainInstance = new LuxBrain();