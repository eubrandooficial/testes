/**
 * LUX AI - VOICE ENGINE (voice.js)
 * Sintetizador Masculino de Alta Fidelidade + Reconhecimento Contínuo Anti-Queda
 */

class LuxVoice {
  constructor() {
    this.synth = window.speechSynthesis || null;
    this.recognition = null;
    this.isListening = false;
    this.isSpeaking = false;
    this.selectedVoice = null;
    this.onSpeechResultCallback = null;
    this.onStateChangeCallback = null;

    this.initVoices();
    this.initRecognition();
  }

  // 1. CARREGAMENTO E SELEÇÃO DE VOZ MASCULINA DE ALTA QUALIDADE
  initVoices() {
    if (!this.synth) return;

    const findBestVoice = () => {
      const voices = this.synth.getVoices();
      if (!voices || voices.length === 0) return;

      // Filtra por vozes em português
      const ptVoices = voices.filter(v => v.lang.toLowerCase().startsWith('pt'));

      // Prioriza vozes masculinas mais naturais e modernas
      const priorityPatterns = [
        /daniel/i, /antonio/i, /antônio/i, /felipe/i, /ricardo/i, 
        /thiago/i, /pedro/i, /natural/i, /neural/i, /male/i, /homem/i
      ];

      for (const pattern of priorityPatterns) {
        const match = ptVoices.find(v => pattern.test(v.name));
        if (match) {
          this.selectedVoice = match;
          return;
        }
      }

      // Se não achar específica por nome, pega a primeira disponível em PT
      this.selectedVoice = ptVoices[0] || voices[0];
    };

    findBestVoice();
    if (this.synth.onvoiceschanged !== undefined) {
      this.synth.onvoiceschanged = findBestVoice;
    }
  }

  // 2. RECONHECIMENTO DE FALA RESILIENTE
  initRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn("Reconhecimento de voz WebSpeech não disponível neste navegador.");
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.lang = 'pt-BR';
    this.recognition.continuous = false;
    this.recognition.interimResults = false;

    this.recognition.onstart = () => {
      this.isListening = true;
      if (this.onStateChangeCallback && !this.isSpeaking) {
        this.onStateChangeCallback('listening');
      }
    };

    this.recognition.onresult = (e) => {
      const transcript = e.results[0][0].transcript.trim();
      if (transcript && this.onSpeechResultCallback) {
        this.onSpeechResultCallback(transcript);
      }
    };

    this.recognition.onerror = (e) => {
      // Ignora saídas comuns de silêncio e cancelamento
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      console.warn("Aviso de reconhecimento:", e.error);
    };

    this.recognition.onend = () => {
      this.isListening = false;
      // Reinicia escuta automática se não estiver falando e se estiver ativo
      if (!this.isSpeaking && window.LuxAppStarted) {
        setTimeout(() => this.startListening(), 280);
      }
    };
  }

  startListening() {
    if (!this.recognition || this.isSpeaking || this.isListening) return;
    try {
      this.recognition.start();
    } catch (e) {
      // Já está rodando ou foi chamado em transição rápida
    }
  }

  stopListening() {
    if (!this.recognition) return;
    try {
      this.recognition.abort();
    } catch (e) {}
    this.isListening = false;
  }

  // 3. SÍNTESE DE FALA NATURAL E MODULADA
  speak(text) {
    return new Promise((resolve) => {
      if (!this.synth) {
        resolve();
        return;
      }

      // Interrompe qualquer áudio pendente
      this.synth.cancel();
      this.stopListening();

      // Limpa pontuações que gerem silêncio estranho
      const cleanText = text.replace(/[*_#`]/g, '').trim();
      const utterance = new SpeechSynthesisUtterance(cleanText);

      utterance.lang = 'pt-BR';
      utterance.rate = 1.05; // Cadência conversacional ágil
      utterance.pitch = 0.78; // Tom ligeiramente grave para masculinidade e firmeza
      utterance.volume = 1.0;

      if (this.selectedVoice) {
        utterance.voice = this.selectedVoice;
      }

      utterance.onstart = () => {
        this.isSpeaking = true;
        if (this.onStateChangeCallback) {
          this.onStateChangeCallback('speaking');
        }
      };

      utterance.onend = () => {
        this.isSpeaking = false;
        if (this.onStateChangeCallback) {
          this.onStateChangeCallback('idle');
        }
        resolve();
      };

      utterance.onerror = () => {
        this.isSpeaking = false;
        if (this.onStateChangeCallback) {
          this.onStateChangeCallback('idle');
        }
        resolve();
      };

      this.synth.speak(utterance);
    });
  }

  // Desbloqueio obrigatório de áudio para iOS e Android no primeiro toque
  unlockMobileAudio() {
    if (!this.synth) return;
    const blank = new SpeechSynthesisUtterance(' ');
    blank.volume = 0;
    this.synth.speak(blank);
  }
}

// Expõe a instância global
window.LuxVoiceInstance = new LuxVoice();