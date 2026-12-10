/** PESTINHA - Sintese de voz masculina adolescente com modulacao emocional */
class LuxVoice {
  constructor() {
    this.synth = window.speechSynthesis || null;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.rec = SR ? new SR() : null;
    this.micOn = false;
    this.busy = false;
    this.listening = false;
    this.turn = 0;
    this.voice = null;
    this.currentEmotion = 'normal';
    this.onBoundary = null;
    this.onResult = null;
    this.onState = null;
    this.onError = null;

    // Tabela de modulacao emocional para voz adolescente
    // Base: pitch 1.25 (timbre jovem), rate 1.15 (ritmo adolescente)
    this.emotionProfiles = {
      normal:   { pitch: 1.25, rate: 1.15 },
      happy:    { pitch: 1.38, rate: 1.22 }, // Mais agudo e rapido, entusiasmado
      tantrum:  { pitch: 1.10, rate: 1.02 }, // Mais fechado, pesado e rispido, tom de birra
      skeptic:  { pitch: 1.18, rate: 0.98 }, // Cadenciado, pausado e desconfiado
      thinking: { pitch: 1.22, rate: 0.92 }, // Mais lento e hesitante
      sleepy:   { pitch: 1.05, rate: 0.85 }  // Arrastado, baixo e com sono
    };

    if (this.synth) {
      const choose = () => {
        const pt = this.synth.getVoices().filter(v => v.lang.toLowerCase().startsWith('pt'));
        const br = pt.filter(v => /br/i.test(v.lang)).sort((a, b) => b.localService - a.localService);
        const pool = br.length ? br : pt;

        // Prioridade para vozes masculinas de timbre mais jovem
        this.voice = pool.find(v => /felipe|gabriel|tiago|lucas/i.test(v.name)) ||
          pool.find(v => /google.*portugu[eê]s/i.test(v.name)) ||
          pool.find(v => /daniel|ant[oô]nio|ricardo|male|homem/i.test(v.name)) ||
          pool.find(v => /natural|neural/i.test(v.name)) ||
          pool[0] || null;
      };
      choose();
      this.synth.onvoiceschanged = choose;
    }

    if (this.rec) {
      this.rec.lang = 'pt-BR';
      this.rec.onstart = () => { this.listening = true; this.onState?.('listening'); };
      this.rec.onresult = e => {
        const said = e.results[0][0].transcript.trim();
        if (said && !this.busy) this.onResult?.(said);
      };
      this.rec.onerror = e => {
        if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error)) {
          this.micOn = false;
          this.onError?.('Microfone bloqueado ou indisponivel.');
        }
      };
      this.rec.onend = () => {
        this.listening = false;
        if (!this.busy) this.onState?.('idle');
        if (this.micOn && !this.busy) setTimeout(() => this.listen(), 350);
      };
    }
  }

  setEmotion(emotion) {
    if (this.emotionProfiles[emotion]) {
      this.currentEmotion = emotion;
    }
  }

  // Deducao automatica de tom caso a emocao nao seja passada de forma explicita
  detectEmotion(text) {
    const t = String(text || '').toLowerCase();
    if (/humpf|chateado|raiva|sumico|sumiu|magua|birra|esquecer/i.test(t)) return 'tantrum';
    if (/hehe|gostei|cafune|carinho|legal|obrigado|adoro|maravilha|subimos de nivel/i.test(t)) return 'happy';
    if (/sera|evidencia|desconfio|estranho|duvido|fonte/i.test(t)) return 'skeptic';
    if (/sono|dormir|cansado|ronrom|preguica/i.test(t)) return 'sleepy';
    if (/pensando|circuitos|calculando|analisando/i.test(t)) return 'thinking';
    return this.currentEmotion || 'normal';
  }

  listen() {
    if (!this.rec || !this.micOn || this.busy || this.listening || document.hidden) return;
    try { this.rec.start(); } catch {}
  }

  pause() { try { this.rec?.abort(); } catch {} }
  stop() { this.turn++; this.synth?.cancel(); }

  async speak(text, options = {}) {
    if (!this.synth) return;
    const turn = ++this.turn;
    this.synth.cancel();

    // Define perfil de voz conforme a emocao detectada ou especificada
    const emotion = options.emotion || this.detectEmotion(text);
    const profile = this.emotionProfiles[emotion] || this.emotionProfiles.normal;

    const pitch = options.pitch !== undefined ? options.pitch : profile.pitch;
    const rate = options.rate !== undefined ? options.rate : profile.rate;

    const parts = text.match(/[^.!?;]{1,160}([.!?;]+|\s|$)/g) || [text];
    for (const part of parts) {
      if (turn !== this.turn) return;
      await new Promise(res => {
        const u = new SpeechSynthesisUtterance(part);
        u.lang = 'pt-BR';
        u.pitch = pitch;
        u.rate = rate;
        if (this.voice) u.voice = this.voice;

        u.onboundary = e => this.onBoundary?.(e);
        const guard = setTimeout(() => { this.onBoundary?.(null); res(); }, 3000 + part.length * 120);
        u.onend = u.onerror = () => {
          clearTimeout(guard);
          this.onBoundary?.(null);
          res();
        };
        this.synth.speak(u);
      });
    }
  }

  unlock() {
    if (!this.synth) return;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    this.synth.speak(u);
  }
}
window.LuxVoice = LuxVoice;