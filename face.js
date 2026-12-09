/**
 * LUX AI - FACE & PHYSICS ENGINE (face.js)
 * Movimentação Fluida, Expressões Faciais e Sincronia Geométrica
 */

class LuxFace {
  constructor() {
    this.wrapper = null;
    this.faceSvg = null;
    this.mouth = null;
    this.eyes = [];
    this.brows = [];

    // Variáveis de física e flutuação
    this.currentX = 0;
    this.currentY = 0;
    this.targetX = 0;
    this.targetY = 0;
    this.rotation = 0;
    this.targetRotation = 0;
    this.floatAngle = 0;

    // Estado emocional
    this.currentState = 'idle'; // idle, listening, thinking, speaking, happy
    this.blinkTimer = null;
    this.mouthAnimInterval = null;

    // Rastreamento de ponteiro/toque
    this.pointerX = 0;
    this.pointerY = 0;
  }

  init(wrapperId = 'faceWrapper', svgId = 'face') {
    this.wrapper = document.getElementById(wrapperId);
    this.faceSvg = document.getElementById(svgId);

    if (!this.wrapper || !this.faceSvg) {
      console.warn("Elementos do rosto não encontrados.");
      return;
    }

    this.mouth = this.faceSvg.querySelector('#mouth');
    this.eyes = this.faceSvg.querySelectorAll('.eye');
    this.brows = this.faceSvg.querySelectorAll('.brow');

    this.setupPointerTracking();
    this.scheduleBlink();
    this.startPhysicsLoop();
  }

  // 1. RASTREAMENTO SUAVE DO PONTEIRO
  setupPointerTracking() {
    window.addEventListener('pointermove', (e) => {
      // Normaliza de -1 a 1 baseado no centro da janela
      const normX = (e.clientX / window.innerWidth - 0.5) * 2;
      const normY = (e.clientY / window.innerHeight - 0.5) * 2;
      this.pointerX = normX * 3;
      this.pointerY = normY * 2.5;

      // Aplica micro-deslocamento apenas nos olhos quando não estiver pensando
      if (this.currentState !== 'thinking') {
        this.eyes.forEach(eye => {
          eye.style.transform = `translate(${this.pointerX}px, ${this.pointerY}px)`;
        });
      }
    }, { passive: true });
  }

  // 2. FÍSICA DE FLUTUAÇÃO PELA TELA (60 FPS LERP)
  startPhysicsLoop() {
    const loop = () => {
      this.floatAngle += 0.038;

      // Sorteia novo ponto de destino a cada intervalo aleatório
      if (Math.random() < 0.016) {
        this.targetX = (Math.random() - 0.5) * 50;
        this.targetY = (Math.random() - 0.5) * 36;
        this.targetRotation = (Math.random() - 0.5) * 6;
      }

      // Interpolação de movimento suave (Lerp)
      this.currentX += (this.targetX - this.currentX) * 0.045;
      this.currentY += (this.targetY - this.currentY) * 0.045;
      this.rotation += (this.targetRotation - this.rotation) * 0.04;

      // Oscilação vertical de respiração
      const breatheY = Math.sin(this.floatAngle) * 7.5;
      const breatheX = Math.cos(this.floatAngle * 0.75) * 3.5;

      if (this.wrapper) {
        this.wrapper.style.transform = `translate(${this.currentX + breatheX}px, ${this.currentY + breatheY}px) rotate(${this.rotation}deg)`;
      }

      requestAnimationFrame(loop);
    };

    requestAnimationFrame(loop);
  }

  // 3. PISCAR ORGÂNICO DOS OLHOS QUADRADOS
  blink() {
    if (this.currentState === 'thinking') return;

    this.eyes.forEach(eye => {
      eye.style.transform = `scaleY(0.08) translate(${this.pointerX}px, ${this.pointerY}px)`;
    });

    setTimeout(() => {
      this.eyes.forEach(eye => {
        eye.style.transform = `scaleY(1) translate(${this.pointerX}px, ${this.pointerY}px)`;
      });
    }, 115);
  }

  scheduleBlink() {
    clearTimeout(this.blinkTimer);
    this.blinkTimer = setTimeout(() => {
      this.blink();
      // 28% de chance de dar uma piscada dupla rápida
      if (Math.random() < 0.28) {
        setTimeout(() => this.blink(), 220);
      }
      this.scheduleBlink();
    }, 2200 + Math.random() * 3200);
  }

  // 4. MUDANÇA DE ESTADO & EXPRESSÕES
  setState(state) {
    if (!this.faceSvg) return;
    this.currentState = state;

    // Remove classes anteriores
    this.faceSvg.classList.remove('listening', 'thinking', 'speaking', 'happy');

    // Para animação contínua da boca se não estiver falando
    if (state !== 'speaking') {
      this.stopSpeakingAnimation();
    }

    if (state && state !== 'idle') {
      this.faceSvg.classList.add(state);
    }

    if (state === 'speaking') {
      this.startSpeakingAnimation();
    }
  }

  // Modulação dinâmica da barra reta da boca
  startSpeakingAnimation() {
    this.stopSpeakingAnimation();
    let phase = 0;
    this.mouthAnimInterval = setInterval(() => {
      phase += 0.45;
      const scaleY = 0.6 + Math.abs(Math.sin(phase)) * 1.35;
      const scaleX = 0.94 + Math.random() * 0.12;
      if (this.mouth) {
        this.mouth.style.transform = `scale(${scaleX.toFixed(2)}, ${scaleY.toFixed(2)})`;
      }
    }, 95);
  }

  stopSpeakingAnimation() {
    if (this.mouthAnimInterval) {
      clearInterval(this.mouthAnimInterval);
      this.mouthAnimInterval = null;
    }
    if (this.mouth) {
      this.mouth.style.transform = '';
    }
  }
}

// Expõe a instância global
window.LuxFaceInstance = new LuxFace();