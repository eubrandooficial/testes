/** LUX - Rosto 2D com suporte a Carinho (arrastar) */
class LuxFace {
  constructor(svg, onPet) {
    this.svg = svg;
    this.onPet = onPet;
    this.look = svg.querySelector('#look');
    this.mouth = svg.querySelector('#mouth');

    let isTouching = false;
    let strokeDistance = 0;
    let lastX = 0, lastY = 0;

    // Acompanha o olhar
    addEventListener('pointermove', e => {
      if (!this.look) return;
      this.look.style.translate = `${(e.clientX / innerWidth - .5) * 8}px ${(e.clientY / innerHeight - .5) * 6}px`;
    }, { passive: true });

    // Detecção de Carinho (segurar e arrastar em cima do rostinho)
    svg.addEventListener('pointerdown', e => {
      isTouching = true;
      strokeDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      svg.setPointerCapture?.(e.pointerId);
    });

    svg.addEventListener('pointermove', e => {
      if (!isTouching) return;
      const dist = Math.hypot(e.clientX - lastX, e.clientY - lastY);
      strokeDistance += dist;
      lastX = e.clientX;
      lastY = e.clientY;

      // Se arrastou o suficiente na área do rosto, ativa o carinho
      if (strokeDistance > 140) {
        strokeDistance = 0;
        this.setState('happy');
        if (this.onPet) this.onPet();
      }
    });

    const finishPet = () => { isTouching = false; strokeDistance = 0; };
    svg.addEventListener('pointerup', finishPet);
    svg.addEventListener('pointercancel', finishPet);

    // Piscada natural
    const blink = () => {
      if (this.look) {
        this.look.style.scale = '1 .08';
        setTimeout(() => { if (this.look) this.look.style.scale = ''; }, 120);
      }
      setTimeout(blink, 2400 + Math.random() * 3000);
    };
    setTimeout(blink, 2000);
  }

  setState(state) {
    this.svg.classList.remove('listening', 'thinking', 'speaking', 'happy', 'sleeping');
    if (state !== 'idle') this.svg.classList.add(state);
  }
}
window.LuxFace = LuxFace;