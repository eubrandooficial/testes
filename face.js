/** PESTINHA - Rosto 2D e Expressao minimalista */
class LuxFace {
  constructor(svg, onPet) {
    this.svg = svg;
    this.onPet = onPet;
    this.look = svg.querySelector('#look');
    this.mouth = svg.querySelector('#mouth');

    let isTouching = false;
    let dist = 0;
    let lastX = 0, lastY = 0;
    let petCooldown = false;

    addEventListener('pointermove', e => {
      if (!this.look) return;
      const x = (e.clientX / innerWidth - 0.5) * 8;
      const y = (e.clientY / innerHeight - 0.5) * 6;
      this.look.style.transform = `translate(${x}px, ${y}px)`;
    }, { passive: true });

    svg.addEventListener('pointerdown', e => {
      isTouching = true;
      dist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    svg.addEventListener('pointermove', e => {
      if (!isTouching || petCooldown) return;
      dist += Math.hypot(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
      if (dist > 85) {
        dist = 0;
        petCooldown = true;
        this.setState('happy');
        if (this.onPet) this.onPet();
        setTimeout(() => { petCooldown = false; }, 2500);
      }
    });

    const stopTouch = () => { isTouching = false; dist = 0; };
    svg.addEventListener('pointerup', stopTouch);
    svg.addEventListener('pointercancel', stopTouch);

    const blink = () => {
      if (this.look) {
        this.look.style.transform = 'scale(1, 0.08)';
        setTimeout(() => { if (this.look) this.look.style.transform = ''; }, 120);
      }
      setTimeout(blink, 2500 + Math.random() * 3000);
    };
    setTimeout(blink, 2000);
  }

  setLipSync(openRatio) {
    if (this.mouth) {
      const s = 0.6 + openRatio * 1.2;
      this.mouth.style.transform = `scaleY(${s})`;
    }
  }

  setState(state) {
    this.svg.classList.remove('listening', 'thinking', 'speaking', 'happy', 'tantrum', 'skeptic', 'sleeping');
    if (state !== 'idle') this.svg.classList.add(state);
  }
}
window.LuxFace = LuxFace;