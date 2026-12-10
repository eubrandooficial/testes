/** PESTINHA - Sintese de voz e escuta com vozes do conselho e sincronizacao labial */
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
    this.onBoundary = null;
    this.onResult = null;
    this.onState = null;
    this.onError = null;

    if (this.synth) {
      const choose = () => {
        const pt = this.synth.getVoices().filter(v => v.lang.toLowerCase().startsWith('pt'));
        const br = pt.filter(v => /br/i.test(v.lang)).sort((a, b) => b.localService - a.localService);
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

  listen() {
    if (!this.rec || !this.micOn || this.busy || this.listening || document.hidden) return;
    try { this.rec.start(); } catch {}
  }

  pause() { try { this.rec?.abort(); } catch {} }
  stop() { this.turn++; this.synth?.cancel(); }

  async speak(text, { pitch = 1.05, rate = 1.05 } = {}) {
    if (!this.synth) return;
    const turn = ++this.turn;
    this.synth.cancel();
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