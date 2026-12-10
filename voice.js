/** LUX - Voz: escuta e fala usando os recursos do próprio navegador */
class LuxVoice {
  constructor() {
    this.synth = window.speechSynthesis || null;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.rec = SR ? new SR() : null;
    this.micOn = false;     // o usuário quer o microfone ligado
    this.busy = false;      // pensando ou falando: não escuta
    this.listening = false;
    this.turn = 0;
    this.voice = null;
    this.onResult = null;
    this.onState = null;
    this.onError = null;

    if (this.synth) {
      const choose = () => {
        const pt = this.synth.getVoices().filter(v => v.lang.toLowerCase().startsWith('pt'));
        const br = pt.filter(v => /br/i.test(v.lang)).sort((a, b) => b.localService - a.localService);   // vozes do aparelho funcionam offline
        const pool = br.length ? br : pt;
        this.voice = pool.find(v => /daniel|ant[oô]nio|felipe|ricardo|male|homem/i.test(v.name)) ||
          pool.find(v => /natural|neural/i.test(v.name)) || pool[0] || null;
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
          this.onError?.('Microfone bloqueado ou indisponível. Dá para digitar.');
        }
      };
      this.rec.onend = () => {
        this.listening = false;
        if (!this.busy) this.onState?.('idle');
        setTimeout(() => this.listen(), 350);
      };
    }
  }

  listen() {
    if (!this.rec || !this.micOn || this.busy || this.listening || document.hidden) return;
    try { this.rec.start(); } catch (e) {}
  }
  pause() { try { this.rec?.abort(); } catch (e) {} }
  stop() { this.turn++; this.synth?.cancel(); }

  // Fala em pedaços: textos longos travam a síntese de alguns navegadores
  async speak(text) {
    if (!this.synth) return;
    const turn = ++this.turn;
    this.synth.cancel();
    const parts = text.match(/[^.!?;]{1,180}([.!?;]+|\s|$)/g) || [text];
    for (const part of parts) {
      if (turn !== this.turn) return;
      await new Promise(resolve => {
        const u = new SpeechSynthesisUtterance(part);
        u.lang = 'pt-BR';
        u.rate = 1.05;
        u.pitch = 0.8;
        if (this.voice) u.voice = this.voice;
        // proteção para quando o navegador não avisa que terminou
        const guard = setTimeout(done, 3000 + part.length * 130);
        function done() { clearTimeout(guard); resolve(); }
        u.onend = u.onerror = done;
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
