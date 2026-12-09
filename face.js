/** LUX - Rosto: flutuação, olhar, piscadas e expressões */
class LuxFace {
  constructor(wrapper, svg) {
    this.wrapper = wrapper;
    this.svg = svg;
    this.mouth = svg.querySelector('#mouth');
    this.look = svg.querySelector('#look');   // grupo separado: não briga com as expressões
    this.x = this.y = this.tx = this.ty = this.angle = 0;
    this.gaze = '';
    this.talk = null;

    addEventListener('pointermove', e => {
      this.gaze = `translate(${(e.clientX / innerWidth - .5) * 6}px, ${(e.clientY / innerHeight - .5) * 5}px)`;
      this.look.style.transform = this.gaze;
    }, { passive: true });

    const loop = () => {
      this.angle += .035;
      if (Math.random() < .014) { this.tx = (Math.random() - .5) * 40; this.ty = (Math.random() - .5) * 26; }
      this.x += (this.tx - this.x) * .045;
      this.y += (this.ty - this.y) * .045;
      wrapper.style.transform = `translate(${this.x}px, ${this.y + Math.sin(this.angle) * 6}px)`;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    const blink = () => {
      this.look.style.transform = `${this.gaze} scaleY(.08)`;
      setTimeout(() => { this.look.style.transform = this.gaze; }, 120);
      setTimeout(blink, 2200 + Math.random() * 3200);
    };
    setTimeout(blink, 2000);
  }

  setState(state) {
    this.svg.classList.remove('listening', 'thinking', 'speaking', 'happy');
    clearInterval(this.talk);
    this.mouth.style.transform = '';
    if (state !== 'idle') this.svg.classList.add(state);
    if (state === 'speaking') {
      let p = 0;
      this.talk = setInterval(() => {
        p += .45;
        this.mouth.style.transform = `scale(${.94 + Math.random() * .12}, ${.6 + Math.abs(Math.sin(p)) * 1.35})`;
      }, 95);
    }
  }
}
window.LuxFace = LuxFace;
