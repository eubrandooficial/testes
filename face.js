/**
 * PESTINHA v2 - Rosto 2D Reativo
 * Expressões dinâmicas: Idle, Listening, Thinking, Speaking, Happy, Tantrum, Skeptic e Sleepy.
 */
class LuxFace {
  constructor(svg, onPet) {
    this.svg = svg;
    this.onPet = onPet;
    this.look = svg.querySelector('#look');
    this.mouth = svg.querySelector('#mouth');

    let isTouching = false;
    let dist = 0;
    let lastX = 0, lastY = 0;

    // Acompanha o toque ou mouse na tela
    addEventListener('pointermove', e => {
      if (!this.look) return;
      const x = (e.clientX / innerWidth - 0.5) * 10;
      const y = (e.clientY / innerHeight - 0.5) * 8;
      this.look.style.transform = `translate(${x}px, ${y}px)`;
    }, { passive: true });

    // Detecção do gesto de carinho na cabeça
    svg.addEventListener('pointerdown', e => {
      isTouching = true;
      dist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    svg.addEventListener('pointermove', e => {
      if (!isTouching) return;
      dist += Math.hypot(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
      if (dist > 80) {
        dist = 0;
        this.setState('happy');
        if (this.onPet) this.onPet();
      }
    });

    const endTouch = () => { isTouching = false; dist = 0; };
    svg.addEventListener('pointerup', endTouch);
    svg.addEventListener('pointercancel', endTouch);
  }

  setMouthOpen(scaleY) {
    if (this.mouth) {
      this.mouth.style.transform = `scaleY(${scaleY})`;
    }
  }

  setState(st) {
    this.svg.classList.remove('listening', 'thinking', 'speaking', 'happy', 'tantrum', 'skeptic', 'sleeping');
    if (st && st !== 'idle') this.svg.classList.add(st);
  }
}
window.LuxFace = LuxFace;