/** LUX - Rosto 2D. A flutuação é feita em CSS para não gastar bateria. */
class LuxFace {
  constructor(svg) {
    this.svg = svg;
    this.look = svg.querySelector('#look');
    this.mouth = svg.querySelector('#mouth');
    addEventListener('pointermove', e => {
      this.look.style.translate = `${(e.clientX / innerWidth - .5) * 6}px ${(e.clientY / innerHeight - .5) * 5}px`;
    }, { passive: true });
    const blink = () => {
      this.look.style.scale = '1 .08';
      setTimeout(() => { this.look.style.scale = ''; }, 120);
      setTimeout(blink, 2200 + Math.random() * 3200);
    };
    setTimeout(blink, 2000);
  }
  setState(state) {
    this.svg.classList.remove('listening', 'thinking', 'speaking', 'happy', 'sleeping');
    if (state !== 'idle') this.svg.classList.add(state);
  }
}
window.LuxFace = LuxFace;
