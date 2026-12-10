/**
 * PESTINHA v2 - Quarto Vivo e Canvas 2D Pseudo-3D
 * Contém mesa, monitor, janela reativa, estante, TV e o Pet dormindo.
 */
class LuxBody {
  constructor(canvas) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.on = false;
    this.time = 0;
  }

  show(enable) {
    this.on = enable;
    this.cv.hidden = !enable;
    if (enable) requestAnimationFrame(t => this.render(t));
  }

  render(t) {
    if (!this.on) return;
    this.time = t;
    const g = this.g, cv = this.cv;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w; cv.height = h;
    }

    g.clearRect(0, 0, w, h);

    // Fundo do Quarto (Gradiente suave de luz ambiente)
    const skyGrad = g.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#101721');
    skyGrad.addColorStop(1, '#1b2737');
    g.fillStyle = skyGrad;
    g.fillRect(0, 0, w, h);

    // Chão de madeira
    g.fillStyle = '#2a1e17';
    g.beginPath();
    g.moveTo(0, h * 0.7);
    g.lineTo(w, h * 0.7);
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.fill();

    // Janela com o clima
    g.fillStyle = '#0a101d';
    g.fillRect(w * 0.65, h * 0.15, w * 0.25, h * 0.35);
    g.strokeStyle = '#5a738e';
    g.lineWidth = 4;
    g.strokeRect(w * 0.65, h * 0.15, w * 0.25, h * 0.35);

    // Estante de Livros
    g.fillStyle = '#4a3324';
    g.fillRect(w * 0.08, h * 0.25, w * 0.22, h * 0.45);
    const bookColors = ['#e4574c', '#3ba3f3', '#f2c14e', '#4caf7d'];
    for (let i = 0; i < 4; i++) {
      g.fillStyle = bookColors[i];
      g.fillRect(w * 0.1 + (i * 12), h * 0.38, 9, 32);
    }

    // O Pet "Fagulha" enroladinho dormindo no chão
    g.fillStyle = '#d97736';
    const breath = Math.sin(t / 400) * 2;
    g.beginPath();
    g.ellipse(w * 0.75, h * 0.82, 18 + breath, 12, 0, 0, Math.PI * 2);
    g.fill();

    requestAnimationFrame(t => this.render(t));
  }
}
window.LuxBody = LuxBody;