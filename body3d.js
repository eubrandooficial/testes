/** LUX - Corpo 3D: sala e androide desenhados em canvas 2D, sem biblioteca (leve e offline) */
class LuxBody {
  constructor(canvas) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.state = 'idle';
    this.on = false;
    this.pos = { x: 0, z: 1 };
    this.heading = 0;
    this.sit = 0;          // 0 em pé, 1 sentado
    this.goal = null;
    this.place = 'center';
    this.phase = 0;
    this.yaw = 0.25;
    this.last = 0;
    this.nextWander = 4000;
    let drag = null;
    canvas.addEventListener('pointerdown', e => { drag = e.clientX; });
    addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('pointermove', e => {
      if (drag === null) return;
      this.yaw = Math.max(-0.55, Math.min(0.75, this.yaw + (e.clientX - drag) * 0.006));
      drag = e.clientX;
    });
    this.room = this.buildRoom();
  }

  show(on) {
    this.on = on;
    this.cv.hidden = !on;
    if (on) { this.last = performance.now(); requestAnimationFrame(t => this.tick(t)); }
    else this.arrive();
  }
  setState(s) { this.state = s; }
  arrive() { const done = this.goal?.done; this.goal = null; this.nextWander = performance.now() + 9000; done?.(); }

  // computer | shelf | window | charger | center
  go(place) {
    if (!this.on) return Promise.resolve();
    const spots = { computer: [-2.15, -0.8, -Math.PI / 2, 1], shelf: [1.7, -2.3, Math.PI, 0], window: [-0.6, -2.5, Math.PI, 0], charger: [2.4, 0.9, -0.4, 0], board: [-3.1, 1.9, -Math.PI / 2, 0], bed: [1.6, 2.2, Math.PI / 2, 1], toys: [0.4, -0.6, Math.PI, 0], center: [0, 0.8, 0, 0] };
    const [x, z, h, sit] = spots[place] || [place.x, place.z, 0, 0];
    this.arrive();
    this.place = typeof place === 'string' ? place : 'walk';
    return new Promise(done => {
      const timer = setTimeout(() => this.arrive(), 7000);   // nunca trava a resposta
      this.goal = { x, z, h, sit, done: () => { clearTimeout(timer); done(); } };
    });
  }

  // ---------- geometria ----------
  // caixa dividida em pedaços para a ordem de desenho sair certa
  box(out, cx, cy, cz, w, h, d, color, tf, split = 0.7) {
    const nx = Math.ceil(w / split), nz = Math.ceil(d / split);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const x0 = cx - w / 2 + i * w / nx, x1 = x0 + w / nx, z0 = cz - d / 2 + k * d / nz, z1 = z0 + d / nz;
      const y0 = cy - h / 2, y1 = cy + h / 2;
      const p = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]].map(v => tf ? tf(v) : v);
      const faces = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [3, 7, 6, 2], [0, 1, 5, 4]];
      const edge = [k === nz - 1, k === 0, i === nx - 1, i === 0, true, true];
      faces.forEach((f, n) => { if (edge[n]) out.push({ pts: f.map(j => p[j]), color }); });
    }
    return out;
  }

  buildRoom() {
    const f = [], b = (...a) => this.box(f, ...a);
    // mesa, monitor, teclado
    b(-3.35, 0.82, -0.8, 0.9, 0.08, 1.8, '#b98457');
    for (const z of [-1.62, 0.02]) b(-3.35, 0.39, z, 0.8, 0.78, 0.08, '#8f6240');
    b(-3.6, 0.92, -0.8, 0.12, 0.12, 0.3, '#2b3440', null, 2);
    b(-3.62, 1.3, -0.8, 0.08, 0.66, 1.05, '#2b3440', null, 2);
    b(-3.1, 0.89, -0.8, 0.32, 0.05, 0.72, '#dfe6ee', null, 2);
    // cadeira
    b(-2.15, 0.46, -0.8, 0.62, 0.1, 0.62, '#334a66', null, 2);
    b(-1.82, 0.9, -0.8, 0.09, 0.8, 0.62, '#334a66', null, 2);
    b(-2.15, 0.2, -0.8, 0.12, 0.42, 0.12, '#222c3a');
    // estante com livros
    b(1.8, 1.2, -3.7, 1.8, 2.4, 0.4, '#8f6240', null, 2);
    const colors = ['#e4574c', '#3ba3f3', '#f2c14e', '#4caf7d', '#9a6fd0'];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++)
      b(1.07 + i * 0.18, 0.62 + row * 0.7, -3.45, 0.13, 0.42 + (i * 7 + row) % 3 * 0.05, 0.1, colors[(i + row * 2) % 5], null, 2);
    // base de recarga, planta, tapete
    b(2.7, 0.06, 1.1, 0.9, 0.12, 0.9, '#2b3440', null, 2);
    b(3.15, 0.85, 1.1, 0.14, 1.7, 0.5, '#4a5a70', null, 2);
    b(3.2, 0.3, -3.2, 0.5, 0.6, 0.5, '#c76b4a', null, 2);
    b(3.2, 0.95, -3.2, 0.75, 0.7, 0.75, '#3f9b62', null, 2);
    // cama, lousa, brinquedos, abajur
    b(2.6, 0.22, 2.2, 1.6, 0.3, 1.0, '#e4574c', null, 2);
    b(2.6, 0.42, 2.2, 1.5, 0.1, 0.9, '#ffffff', null, 2);
    b(3.25, 0.5, 2.2, 0.2, 0.25, 0.6, '#f2c14e', null, 2);
    b(-3.95, 1.75, 1.9, 0.05, 1.1, 1.6, '#2c5a3d', null, 2);
    b(-3.9, 1.18, 1.9, 0.1, 0.05, 1.6, '#8f6240', null, 2);
    b(0.6, 0.14, -1.0, 0.28, 0.28, 0.28, '#f2c14e', null, 2);
    b(0.15, 0.12, -1.2, 0.24, 0.24, 0.24, '#e4574c', null, 2);
    b(0.35, 0.36, -1.15, 0.2, 0.2, 0.2, '#4caf7d', null, 2);
    b(-0.8, 0.12, -1.4, 0.26, 0.26, 0.26, '#9a6fd0', null, 2);
    b(3.5, 0.5, 1.2, 0.1, 1.0, 0.1, '#ccc', null, 2);
    b(3.5, 1.1, 1.2, 0.4, 0.3, 0.4, '#ffd45a', null, 2);
    return f;
  }

  android(t) {
    const out = [], walking = !!this.goal && this.sit < 0.05 && this.moving;
    const s = this.sit, swing = walking ? Math.sin(this.phase) * 0.55 : 0;
    const hip = 0.98 - 0.36 * s + (walking ? Math.abs(Math.cos(this.phase)) * 0.05 : Math.sin(t / 700) * 0.012);
    const ch = Math.cos(this.heading), sh = Math.sin(this.heading);
    const world = ([x, y, z]) => [this.pos.x + x * ch + z * sh, y, this.pos.z - x * sh + z * ch];
    // osso que sai de uma junta e gira para a frente
    const bone = (joint, angle, len, w, color) => {
      const c = Math.cos(-angle), n = Math.sin(-angle);
      const tf = ([x, y, z]) => world([joint[0] + x, joint[1] + y * c - z * n, joint[2] + y * n + z * c]);
      this.box(out, 0, -len / 2, 0, w, len, w, color, tf, 2);
      return [joint[0], joint[1] - len * Math.cos(angle), joint[2] + len * Math.sin(angle)];
    };
    const typing = s > 0.9 && this.place === 'computer';
    for (const side of [-1, 1]) {
      const thigh = side * swing * (1 - s) + s * Math.PI / 2;
      const knee = bone([side * 0.17, hip, 0], thigh, 0.46, 0.2, '#dfe9f5');
      const shin = (side * swing - (walking ? Math.max(0, -side * Math.cos(this.phase)) * 0.7 : 0)) * (1 - s);
      const foot = bone(knee, shin, 0.46, 0.17, '#2f8fe0');
      this.box(out, foot[0], foot[1] + 0.02, foot[2] + 0.07, 0.2, 0.1, 0.32, '#1c5f9c', world, 2);
      const talk = this.state === 'speaking' && !typing ? Math.max(0, Math.sin(t / 260 + side)) : 0;
      const tap = typing ? Math.sin(t / 70 + side * 2) * 0.12 : 0;
      const upper = typing ? 0.45 : -side * swing * 0.8 + talk * 0.4;
      const elbow = bone([side * 0.43, hip + 0.68, 0], upper, 0.34, 0.15, '#dfe9f5');
      bone(elbow, typing ? 1.45 + tap : upper + 0.15 + talk, 0.34, 0.13, '#2f8fe0');
    }
    this.box(out, 0, hip + 0.4, 0, 0.66, 0.72, 0.4, '#3ba3f3', world, 2);
    this.box(out, 0, hip + 0.5, 0.21, 0.2, 0.2, 0.02, this.state === 'thinking' && Math.sin(t / 120) > 0 ? '#ffd45a' : '#ffffff', world, 2);
    const hy = hip + 1.08 + (this.state === 'listening' ? 0.03 : 0);
    const head = this.box([], 0, hy, 0, 0.62, 0.52, 0.52, '#3ba3f3', world, 2);
    // rosto da Lux desenhado na frente da cabeça
    const q = (x, y, w, h) => ({ pts: [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]].map(([a, b]) => world([a, hy + b, 0.265])), color: '#fff', flat: true });
    const lid = this.state === 'sleeping' || t % 3800 < 130 ? 0.015 : 0.085;
    const mouth = this.state === 'speaking' ? 0.04 + Math.abs(Math.sin(t / 95)) * 0.09 : 0.05;
    head[0].decals = [q(-0.13, 0.04, 0.1, lid), q(0.13, 0.04, 0.1, lid), q(0, -0.13, 0.38, mouth), q(-0.14, 0.16, 0.17, 0.035), q(0.14, 0.16, 0.17, 0.035)];
    return out.concat(head);
  }

  update(dt, t) {
    this.moving = false;
    const turn = (to, k) => { const d = Math.atan2(Math.sin(to - this.heading), Math.cos(to - this.heading)); this.heading += d * Math.min(1, dt * k); return Math.abs(d); };
    const g = this.goal;
    if (!g) {
      if (this.state === 'idle' && t > this.nextWander && !this.asleep) {
        this.nextWander = t + 9000 + Math.random() * 8000;
        if (Math.random() < 0.5) this.go({ x: Math.random() * 2.6 - 0.8, z: Math.random() * 2.2 - 0.4 });
        else this.go(['center', 'shelf', 'window', 'board', 'toys'][Math.floor(Math.random() * 5)]);
      }
      return;
    }
    const dx = g.x - this.pos.x, dz = g.z - this.pos.z, dist = Math.hypot(dx, dz);
    if (dist > 0.04) {
      if (this.sit > 0) { this.sit = Math.max(0, this.sit - dt * 2.5); return; }   // levanta antes de andar
      turn(Math.atan2(dx, dz), 9);
      const step = Math.min(dist, dt * 1.9);
      this.pos.x += dx / dist * step;
      this.pos.z += dz / dist * step;
      this.phase += dt * 8;
      this.moving = true;
    } else {
      const left = turn(g.h, 8);
      if (g.sit) this.sit = Math.min(1, this.sit + dt * 2.2);
      else this.sit = Math.max(0, this.sit - dt * 2.5);
      if (left < 0.08 && Math.abs(this.sit - g.sit) < 0.01) this.arrive();
    }
  }

  tick(t) {
    if (!this.on) return;
    requestAnimationFrame(n => this.tick(n));
    if (t - this.last < 32 || document.hidden) return;   // ~30 fps para poupar bateria
    const dt = Math.min(0.08, (t - this.last) / 1000);
    this.last = t;
    this.update(dt, t);
    this.draw(t);
  }

  draw(t) {
    const cv = this.cv, g = this.g, dpr = Math.min(devicePixelRatio || 1, 1.5);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr)) cv.width = Math.round(W * dpr);
    if (cv.height !== Math.round(H * dpr)) cv.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(0.42), sp = Math.sin(0.42);
    const f = Math.min(W * 1.55, H * 1.9);
    const view = ([x, y, z]) => {
      const rx = x * cy - z * sy, rz = x * sy + z * cy, ry = y - 0.9;
      return [rx, ry * cp - rz * sp, 12.5 - (ry * sp + rz * cp)];
    };
    const screen = v => [W / 2 + v[0] / v[2] * f, H / 2 - v[1] / v[2] * f];
    const poly = (pts, color) => {
      g.beginPath();
      pts.forEach((p, i) => { const [x, y] = screen(p); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.closePath();
      g.fillStyle = g.strokeStyle = color;
      g.fill();
      g.lineWidth = 0.6;
      g.stroke();
    };
    const flat = (pts, color) => poly(pts.map(view), color);
    // chão e paredes vêm primeiro
    flat([[-4, 0, -4], [4, 0, -4], [4, 0, 3], [-4, 0, 3]], '#d6c3a5');
    flat([[-4, 0, -4], [4, 0, -4], [4, 3, -4], [-4, 3, -4]], '#bfe0fb');
    flat([[-4, 0, 3], [-4, 0, -4], [-4, 3, -4], [-4, 3, 3]], '#a6d0f4');
    flat([[-1.6, 1.1, -3.99], [0.3, 1.1, -3.99], [0.3, 2.4, -3.99], [-1.6, 2.4, -3.99]], new Date().getHours() % 24 >= 6 && new Date().getHours() < 18 ? '#eaf8ff' : '#27406b');
    flat([[-1.6, 0.004, -0.6], [1.4, 0.004, -0.6], [1.4, 0.004, 1.9], [-1.6, 0.004, 1.9]], '#8fc3ee');

    const faces = [];
    for (const face of this.room.concat(this.android(t))) {
      const v = face.pts.map(view);
      const [a, b, c] = v;
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (n[0] * a[0] + n[1] * a[1] + n[2] * a[2] <= 0) continue;   // face virada para trás
      const len = Math.hypot(...n) || 1;
      const light = 0.78 + 0.22 * Math.abs((n[0] * 0.3 + n[1] * 0.8 + n[2] * 0.5) / len);
      faces.push({ v, face, light, depth: v.reduce((s, p) => s + p[2], 0) / v.length });
    }
    faces.sort((a, b) => b.depth - a.depth);
    const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');
    for (const { v, face, light } of faces) {
      poly(v, shade(face.color, light));
      face.decals?.forEach(d => flat(d.pts, d.color));
    }
    // letras na lousa quando ele estuda
    if (this.letters) for (let i = 0; i < Math.min(18, this.letters.length); i++) {
      const y = 2.15 - Math.floor(i / 6) * 0.28, z = 1.25 + (i % 6) * 0.22, live = this.place === 'board' && i === Math.floor(t / 400) % 18;
      flat([[-3.92, y, z], [-3.92, y, z + 0.12], [-3.92, y + 0.14, z + 0.12], [-3.92, y + 0.14, z]], live ? '#ffd45a' : '#e9f3ea');
    }
    if (this.state === 'sleeping' && this.place === 'bed') { g.fillStyle = '#fff'; g.font = '20px sans-serif'; g.fillText('z Z z'.slice(0, 1 + Math.floor(t / 500) % 5), W * 0.7, H * 0.35); }
    // texto correndo na tela do computador
    if (cy * 1 > -1) {
      const busy = this.place === 'computer' && this.sit > 0.9;
      flat([[-3.575, 1.02, -1.27], [-3.575, 1.02, -0.33], [-3.575, 1.58, -0.33], [-3.575, 1.58, -1.27]], busy ? '#0e2c4a' : '#16202c');
      if (busy) for (let i = 0; i < 5; i++) {
        const y = 1.5 - i * 0.1, w = 0.25 + ((i * 37 + Math.floor(t / 220)) % 10) / 16;
        flat([[-3.57, y, -0.4], [-3.57, y, -0.4 - w], [-3.57, y + 0.035, -0.4 - w], [-3.57, y + 0.035, -0.4]], '#6fe0ff');
      }
    }
  }
}
window.LuxBody = LuxBody;
