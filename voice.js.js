/**
 * PESTINHA v2 - Síntese Vocal & Reconhecimento de Voz
 * Suporte a vozes das 4 personas e lip-sync via eventos de fronteira (boundary).
 */
class LuxVoice {
  constructor() {
    this.synth = window.speechSynthesis || null;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.rec = SR ? new SR() : null;
    this.micOn = false;
    this.busy = false;
    this.onBoundary = null;
    this.onResult = null;
    this.onState = null;

    if (this.rec) {
      this.rec.lang = 'pt-BR';
      this.rec.continuous = false;
      this.rec.onstart = () => this.onState?.('listening');
      this.rec.onresult = e => {
        const said = e.results[0][0].transcript.trim();
        if (said && !this.busy) this.onResult?.(said);
      };
      this.rec.onend = () => {
        this.onState?.('idle');
        if (this.micOn && !this.busy) setTimeout(() => this.listen(), 300);
      };
    }
  }

  listen() {
    if (!this.rec || !this.micOn || this.busy) return;
    try { this.rec.start(); } catch {}
  }

  stop() {
    this.synth?.cancel();
  }

  speak(text, { pitch = 1.1, rate = 1.05 } = {}) {
    if (!this.synth) return Promise.resolve();
    this.synth.cancel();
    return new Promise(resolve => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'pt-BR';
      u.pitch = pitch;
      u.rate = rate;

      u.onboundary = e => {
        if (this.onBoundary) this.onBoundary(e);
      };

      u.onend = u.onerror = () => {
        if (this.onBoundary) this.onBoundary(null);
        resolve();
      };

      this.synth.speak(u);
    });
  }
}
window.LuxVoice = LuxVoice;