/** LUX - Rosto 2D: Carinho seguro e olhar fluido */
class LuxFace {
  constructor(svg, onPet) {
    this.svg = svg;
    this.onPet = onPet;
    this.look = svg.querySelector('#look');
    this.mouth = svg.querySelector('#mouth');

    let isTouching = false;
    let strokeDistance = 0;
    let lastX = 0, lastY = 0;
    let petCooldown = false;

    // Acompanha a ponta do dedo / mouse
    addEventListener('pointermove', e => {
      if (!this.look) return;
      const x = (e.clientX / innerWidth - 0.5) * 8;
      const y = (e.clientY / innerHeight - 0.5) * 6;
      this.look.style.transform = `translate(${x}px, ${y}px)`;
    }, { passive: true });

    // Início do toque/clique no rosto
    svg.addEventListener('pointerdown', e => {
      isTouching = true;
      strokeDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    // Arrasto (Carinho na cabeça)
    svg.addEventListener('pointermove', e => {
      if (!isTouching || petCooldown) return;
      const dist = Math.hypot(e.clientX - lastX, e.clientY - lastY);
      strokeDistance += dist;
      lastX = e.clientX;
      lastY = e.clientY;

      if (strokeDistance > 90) {
        strokeDistance = 0;
        petCooldown = true;
        this.setState('happy');
        if (this.onPet) this.onPet();
        setTimeout(() => { petCooldown = false; }, 3000);
      }
    });

    const stopTouch = () => { isTouching = false; strokeDistance = 0; };
    svg.addEventListener('pointerup', stopTouch);
    svg.addEventListener('pointercancel', stopTouch);

    // Piscada
    const blink = () => {
      if (this.look) {
        this.look.style.transform = 'scale(1, 0.08)';
        setTimeout(() => {
          if (this.look) this.look.style.transform = '';
        }, 120);
      }
      setTimeout(blink, 2500 + Math.random() * 3000);
    };
    setTimeout(blink, 2000);
  }

  setState(state) {
    this.svg.classList.remove('listening', 'thinking', 'speaking', 'happy', 'sleeping');
    if (state !== 'idle') this.svg.classList.add(state);
  }
}
window.LuxFace = LuxFace;