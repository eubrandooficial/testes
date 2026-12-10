/**
 * PESTINHA - Quarto Gamer 3D em 1a Pessoa
 * Contem: Pestinha em 3D, Gato Branco com Cinza interativo,
 * colisao real, navegacao por joystick/WASD, braco 3D para carinho e PC navegavel.
 */
class LuxBody {
  constructor(canvas) {
    this.cv = canvas;
    this.on = false;
    this.state = 'idle';
    this.place = 'center';
    this.letters = [];

    // Audios procedurais nativos
    this.audio = {
      ctx: null,
      init() { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); },
      click() {
        this.init();
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(800, this.ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.04);
        g.gain.setValueAtTime(0.12, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.04);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(); o.stop(this.ctx.currentTime + 0.04);
      },
      meow() {
        this.init();
        const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(400, t);
        o.frequency.exponentialRampToValueAtTime(750, t + 0.2);
        o.frequency.exponentialRampToValueAtTime(400, t + 0.5);
        g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.15, t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(t); o.stop(t + 0.52);
      },
      purr() {
        this.init();
        const t = this.ctx.currentTime, o = this.ctx.createOscillator(), m = this.ctx.createOscillator(), mg = this.ctx.createGain(), g = this.ctx.createGain();
        o.frequency.value = 65; m.frequency.value = 24; mg.gain.value = 30;
        m.connect(o.frequency);
        g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(t); m.start(t); o.stop(t + 1.2); m.stop(t + 1.2);
      }
    };

    this.initThree();
    this.buildGamerRoom();
    this.buildPestinhaModel();
    this.buildCatModel();
    this.buildFirstPersonArm();
    this.setupControls();
  }

  initThree() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b12);
    this.scene.fog = new THREE.FogExp2(0x070b12, 0.045);

    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 50);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.cv, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));

    // Luzes do quarto gamer
    const amb = new THREE.AmbientLight(0x1a2638, 0.7);
    this.scene.add(amb);

    this.cyanLight = new THREE.PointLight(0x00d2ff, 1.8, 6);
    this.cyanLight.position.set(-1.8, 1.4, -2.6);
    this.scene.add(this.cyanLight);

    const bedLight = new THREE.PointLight(0xb5179e, 1.4, 7);
    bedLight.position.set(2.2, 2.0, 1.4);
    this.scene.add(bedLight);

    // Caixas de colisao
    this.colliders = [
      { minX: -4.2, maxX: -3.8, minZ: -4.2, maxZ: 4.2 }, // parede esq
      { minX: 3.8, maxX: 4.2, minZ: -4.2, maxZ: 4.2 },   // parede dir
      { minX: -4.2, maxX: 4.2, minZ: -4.2, maxZ: -3.8 }, // parede fundo
      { minX: -4.2, maxX: 4.2, minZ: 3.8, maxZ: 4.2 },   // parede frente
      { minX: -3.3, maxX: -0.6, minZ: -3.8, maxZ: -2.1 }, // mesa gamer
      { minX: 1.0, maxX: 3.8, minZ: 0.4, maxZ: 3.8 },     // cama
      { minX: -2.2, maxX: -1.3, minZ: -2.3, maxZ: -1.4 }  // cadeira
    ];
  }

  buildGamerRoom() {
    // Chao de madeira escura
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#161920'; ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#0e1117'; ctx.lineWidth = 3;
    for (let i = 0; i < 512; i += 64) {
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    const floorTex = new THREE.CanvasTexture(cv);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(4, 4);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 }));
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // Paredes industriais
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x121722, roughness: 0.9 });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.6), wallMat);
    backWall.position.set(0, 1.8, -4);
    this.scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.6), wallMat);
    leftWall.position.set(-4, 1.8, 0); leftWall.rotation.y = Math.PI / 2;
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.6), wallMat);
    rightWall.position.set(4, 1.8, 0); rightWall.rotation.y = -Math.PI / 2;
    this.scene.add(rightWall);

    // Janela com ceu noturno
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), new THREE.MeshBasicMaterial({ color: 0x061122 }));
    win.position.set(1.5, 2.1, -3.95);
    this.scene.add(win);

    // Mesa industrial preta
    this.deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 1.2), new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.4, metalness: 0.6 }));
    this.deskTop.position.set(-1.9, 0.82, -3.0);
    this.scene.add(this.deskTop);

    // Tela do PC Gamer dinamica
    this.screenCv = document.createElement('canvas');
    this.screenCv.width = 1024; this.screenCv.height = 512;
    this.screenCtx = this.screenCv.getContext('2d');
    this.updateScreenTexture('PESTINHA OS - PRONTO', 'Clique para navegar ou pesquisar');
    this.screenTex = new THREE.CanvasTexture(this.screenCv);

    this.monitor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.65, 0.04), new THREE.MeshBasicMaterial({ map: this.screenTex }));
    this.monitor.position.set(-1.9, 1.3, -3.2);
    this.scene.add(this.monitor);

    // Gabinete com ventoinhas RGB
    this.fans = [];
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.07, 16), new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide }));
      f.position.set(-0.7, 0.96 + (i * 0.16), -3.1);
      f.rotation.y = Math.PI / 2;
      this.scene.add(f);
      this.fans.push(f);
    }

    // Teclado e Mouse
    this.keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.2), new THREE.MeshStandardMaterial({ color: 0x1f242d, roughness: 0.3 }));
    this.keyboard.position.set(-1.9, 0.88, -2.75);
    this.scene.add(this.keyboard);

    this.mouse = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.14), new THREE.MeshStandardMaterial({ color: 0x1f242d, roughness: 0.2, metalness: 0.5 }));
    this.mouse.position.set(-1.45, 0.88, -2.75);
    this.scene.add(this.mouse);

    // Cadeira gamer
    this.chair = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.58), new THREE.MeshStandardMaterial({ color: 0x1c2331, roughness: 0.6 }));
    this.chair.position.set(-1.9, 0.52, -2.0);
    this.scene.add(this.chair);

    // Cama aconchegante
    this.bed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 2.5), new THREE.MeshStandardMaterial({ color: 0x151922, roughness: 0.8 }));
    this.bed.position.set(2.4, 0.18, 2.2);
    this.scene.add(this.bed);

    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.15, 1.7), new THREE.MeshStandardMaterial({ color: 0x1a2130, roughness: 0.95 }));
    blanket.position.set(2.4, 0.52, 2.5);
    this.scene.add(blanket);
  }

  updateScreenTexture(title, sub) {
    const ctx = this.screenCtx;
    ctx.fillStyle = '#0a101d'; ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = '#141d2e'; ctx.fillRect(0, 0, 1024, 50);
    ctx.fillStyle = '#3ba3f3'; ctx.font = 'bold 22px monospace';
    ctx.fillText('NAVEGADOR // ' + title.toUpperCase(), 24, 34);
    ctx.strokeStyle = '#22324d'; ctx.lineWidth = 4;
    ctx.strokeRect(30, 80, 964, 390);
    ctx.fillStyle = '#f0f6fc'; ctx.font = '26px sans-serif';
    ctx.fillText(sub, 60, 180);
    ctx.fillStyle = '#6e84a3'; ctx.font = '20px sans-serif';
    ctx.fillText('Sistema Pestinha Conectado. Clique para interagir.', 60, 240);
  }

  // PESTINHA ROBOTICO EM 3D
  buildPestinhaModel() {
    this.pestinha = new THREE.Group();
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x3ba3f3, roughness: 0.3 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });

    // Torso
    this.pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.3), blueMat);
    this.pTorso.position.y = 0.85;
    this.pestinha.add(this.pTorso);

    // Nucleo no peito
    this.pCore = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.05), whiteMat);
    this.pCore.position.set(0, 0.9, 0.16);
    this.pestinha.add(this.pCore);

    // Cabeca
    this.pHead = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 0.44), blueMat);
    this.pHead.position.set(0, 1.45, 0);
    this.pestinha.add(this.pHead);

    // Olhos e sobrancelhas brancas
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.pEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), eyeMat);
    this.pEyeL.position.set(-0.12, 1.46, 0.23);
    this.pestinha.add(this.pEyeL);

    this.pEyeR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), eyeMat);
    this.pEyeR.position.set(0.12, 1.46, 0.23);
    this.pestinha.add(this.pEyeR);

    // Boca para lip-sync
    this.pMouth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.02), eyeMat);
    this.pMouth.position.set(0, 1.34, 0.23);
    this.pestinha.add(this.pMouth);

    this.pestinha.position.set(-1.9, 0, -2.1); // Inicialmente sentado perto do PC
    this.scene.add(this.pestinha);
  }

  // GATO BRANCO COM CINZA EM 3D
  buildCatModel() {
    this.catGroup = new THREE.Group();
    const grayMat = new THREE.MeshStandardMaterial({ color: 0x6e7681, roughness: 0.85 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf0f6fc, roughness: 0.85 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x39ff14 });

    // Torso cinza com barriga branca
    this.catBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.44), grayMat);
    this.catBody.position.y = 0.2;
    this.catGroup.add(this.catBody);

    const belly = new THREE.Mesh(new THREE.BoxGeometry(0.222, 0.1, 0.28), whiteMat);
    belly.position.set(0, -0.05, 0.04);
    this.catBody.add(belly);

    // Cabeca com focinho branco
    const head = new THREE.Group();
    head.position.set(0, 0.32, 0.24);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.18), grayMat);
    head.add(skull);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.07), whiteMat);
    snout.position.set(0, -0.04, 0.1);
    head.add(snout);

    // Olhos
    [-0.055, 0.055].forEach(x => {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.01), eyeMat);
      e.position.set(x, 0.02, 0.092);
      head.add(e);
    });
    this.catGroup.add(head);

    // Patas com meias brancas
    this.catLegs = [];
    [[-0.08, 0.15], [0.08, 0.15], [-0.08, -0.15], [0.08, -0.15]].forEach(([x, z]) => {
      const leg = new THREE.Group();
      leg.position.set(x, 0.1, z);
      const topL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.06), grayMat);
      leg.add(topL);
      const sock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.07, 0.08), whiteMat);
      sock.position.set(0, -0.05, 0.01);
      leg.add(sock);
      this.catGroup.add(leg);
      this.catLegs.push(leg);
    });

    // Cauda listrada
    this.catTail = new THREE.Group();
    this.catTail.position.set(0, 0.25, -0.22);
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.09, 8), (i === 3 ? whiteMat : grayMat));
      seg.position.set(0, i * 0.07, -i * 0.025);
      seg.rotation.x = -0.4;
      this.catTail.add(seg);
    }
    this.catGroup.add(this.catTail);

    this.catGroup.position.set(0.6, 0, -1.0);
    this.scene.add(this.catGroup);

    this.catState = 'idle';
    this.catTimer = 0;
  }

  // BRACO 3D EM 1A PESSOA (Carinho no Gato e no Pestinha)
  buildFirstPersonArm() {
    this.arm = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd89d78, roughness: 0.6 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x111622, roughness: 0.8 });

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.45, 12), sleeveMat);
    fore.rotation.x = Math.PI / 3;
    fore.position.set(0.18, -0.22, -0.32);
    this.arm.add(fore);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.11), skinMat);
    palm.position.set(0.18, -0.1, -0.52);
    this.arm.add(palm);

    this.fingers = [];
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.06), skinMat);
      f.position.set(0.145 + i * 0.024, -0.1, -0.6);
      this.arm.add(f);
      this.fingers.push(f);
    }
    this.camera.add(this.arm);
    this.scene.add(this.camera);
    this.arm.position.set(0, -0.6, 0);
    this.isPetting = false;
    this.petProgress = 0;
  }

  triggerPetting(isCat = true) {
    if (this.isPetting) return;
    this.isPetting = true;
    this.petProgress = 0;
    if (isCat) {
      this.catState = 'purring';
      this.audio.purr();
    }
  }

  // CONTROLES DE MOVIMENTO, MOUSE E JOYSTICK
  setupControls() {
    this.player = {
      pos: new THREE.Vector3(0, 1.65, 0),
      yaw: 0, pitch: 0, mode: 'free',
      moveFwd: 0, moveRgt: 0
    };
    this.keys = {};
    window.addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (e.code === 'KeyE') this.interact();
    });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });

    // Mouse Look (Desktop)
    this.cv.addEventListener('click', () => {
      if (this.on && this.player.mode === 'free') {
        this.cv.requestPointerLock?.();
      } else if (this.on) {
        this.interact();
      }
    });

    window.addEventListener('mousemove', e => {
      if (document.pointerLockElement === this.cv && this.player.mode === 'free') {
        this.player.yaw -= e.movementX * 0.0022;
        this.player.pitch = Math.max(-1.3, Math.min(1.3, this.player.pitch - e.movementY * 0.0022));
      }
    });

    // Touch Joystick (Mobile)
    const joyZone = document.getElementById('joyZone');
    const joyThumb = document.getElementById('joyThumb');
    let joyId = null, joyCenter = { x: 0, y: 0 };

    joyZone.addEventListener('touchstart', e => {
      const t = e.changedTouches[0];
      joyId = t.identifier;
      const rect = joyZone.getBoundingClientRect();
      joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }, { passive: false });

    window.addEventListener('touchmove', e => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          const dx = t.clientX - joyCenter.x, dy = t.clientY - joyCenter.y;
          const dist = Math.min(45, Math.hypot(dx, dy));
          const ang = Math.atan2(dy, dx);
          joyThumb.style.transform = `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px))`;
          this.player.moveRgt = (Math.cos(ang) * dist) / 45;
          this.player.moveFwd = -(Math.sin(ang) * dist) / 45;
        }
      }
    }, { passive: false });

    const endJoy = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          joyId = null;
          joyThumb.style.transform = 'translate(-50%, -50%)';
          this.player.moveFwd = 0; this.player.moveRgt = 0;
        }
      }
    };
    window.addEventListener('touchend', endJoy);
    window.addEventListener('touchcancel', endJoy);

    // Touch Look (Mobile)
    const lookZone = document.getElementById('touchLookZone');
    let lookId = null, lastX = 0, lastY = 0;

    lookZone.addEventListener('touchstart', e => {
      const t = e.changedTouches[0];
      lookId = t.identifier; lastX = t.clientX; lastY = t.clientY;
    });

    lookZone.addEventListener('touchmove', e => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookId) {
          const dx = t.clientX - lastX, dy = t.clientY - lastY;
          lastX = t.clientX; lastY = t.clientY;
          this.player.yaw -= dx * 0.005;
          this.player.pitch = Math.max(-1.3, Math.min(1.3, this.player.pitch - dy * 0.005));
        }
      }
    });

    const endLook = e => {
      for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null;
    };
    window.addEventListener('touchend', endLook);
    window.addEventListener('touchcancel', endLook);

    this.raycaster = new THREE.Raycaster();
  }

  checkCollision(nx, nz) {
    for (const c of this.colliders) {
      if (nx > c.minX && nx < c.maxX && nz > c.minZ && nz < c.maxZ) return true;
    }
    return false;
  }

  show(enable) {
    this.on = enable;
    this.cv.hidden = !enable;
    document.getElementById('crosshair').style.display = enable ? 'block' : 'none';
    document.getElementById('joyZone').style.display = enable ? 'block' : 'none';
    document.getElementById('touchLookZone').style.display = enable ? 'block' : 'none';

    if (enable) {
      this.renderer.setSize(this.cv.clientWidth, this.cv.clientHeight);
      this.camera.aspect = this.cv.clientWidth / this.cv.clientHeight;
      this.camera.updateProjectionMatrix();
      this.lastTime = performance.now();
      requestAnimationFrame(t => this.loop(t));
    }
  }

  setState(st) {
    this.state = st;
    if (st === 'thinking') {
      this.pCore.material.color.setHex(0xffd45a);
    } else {
      this.pCore.material.color.setHex(0xffffff);
    }
  }

  go(spot) {
    this.place = spot;
    if (spot === 'computer') {
      this.pestinha.position.set(-1.9, 0, -2.1);
      this.pestinha.rotation.y = 0;
    } else if (spot === 'bed') {
      this.pestinha.position.set(2.4, 0.45, 2.2);
      this.pestinha.rotation.y = -Math.PI / 2;
    } else if (spot === 'shelf' || spot === 'window') {
      this.pestinha.position.set(1.5, 0, -3.2);
      this.pestinha.rotation.y = Math.PI;
    } else {
      this.pestinha.position.set(0, 0, 0);
      this.pestinha.rotation.y = 0;
    }
  }

  interact() {
    if (!this.currentTarget) return;
    const t = this.currentTarget;
    if (t === 'cat') {
      this.triggerPetting(true);
    } else if (t === 'pestinha') {
      this.triggerPetting(false);
      window.dispatchEvent(new CustomEvent('pet-pestinha'));
    } else if (t === 'pc') {
      this.audio.click();
      document.getElementById('pcModal').showModal();
      if (document.pointerLockElement) document.exitPointerLock();
    } else if (t === 'chair') {
      this.audio.click();
      this.player.mode = this.player.mode === 'seated' ? 'free' : 'seated';
    } else if (t === 'bed') {
      this.player.mode = this.player.mode === 'bed' ? 'free' : 'bed';
    } else if (t === 'keyboard' || t === 'mouse') {
      this.audio.click();
      this.updateScreenTexture('Entrada Recebida', 'Digitando comandos no computador...');
      this.screenTex.needsUpdate = true;
    }
  }

  updateRaycast() {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const targets = [
      { obj: this.catBody, id: 'cat', text: 'Acariciar o Gato' },
      { obj: this.pHead, id: 'pestinha', text: 'Conversar com o Pestinha' },
      { obj: this.monitor, id: 'pc', text: 'Abrir Monitor do PC' },
      { obj: this.chair, id: 'chair', text: 'Sentar na Cadeira Gamer' },
      { obj: this.bed, id: 'bed', text: 'Deitar na Cama' },
      { obj: this.keyboard, id: 'keyboard', text: 'Digitar no Teclado' },
      { obj: this.mouse, id: 'mouse', text: 'Mover Mouse' }
    ];

    let hit = null;
    for (const t of targets) {
      const ints = this.raycaster.intersectObject(t.obj, true);
      if (ints.length && ints[0].distance < 3.2) {
        hit = t; break;
      }
    }

    const prompt = document.getElementById('actionPrompt');
    const cross = document.getElementById('crosshair');
    if (hit) {
      this.currentTarget = hit.id;
      prompt.textContent = hit.text;
      prompt.style.opacity = '1';
      cross.classList.add('active');
    } else {
      this.currentTarget = null;
      prompt.style.opacity = '0';
      cross.classList.remove('active');
    }
  }

  loop(now) {
    if (!this.on) return;
    requestAnimationFrame(t => this.loop(t));
    const dt = Math.min(0.08, (now - (this.lastTime || now)) / 1000);
    this.lastTime = now;

    // Ventiladores do PC girando
    this.fans.forEach(f => f.rotation.z += dt * 12);

    // Animacao do gato
    this.catTimer += dt;
    if (this.catState === 'idle' && this.catTimer > 6.0) {
      this.catTimer = 0;
      const r = Math.random();
      if (r < 0.4) {
        this.catState = 'walking';
        this.catTarget = new THREE.Vector3(Math.random() * 2.5 - 1.2, 0, Math.random() * 2.5 - 1.2);
      } else if (r < 0.7) {
        this.catState = 'asking_food';
        this.audio.meow();
      }
    }
    if (this.catState === 'walking' && this.catTarget) {
      const dir = new THREE.Vector3().subVectors(this.catTarget, this.catGroup.position);
      dir.y = 0;
      if (dir.length() > 0.1) {
        dir.normalize();
        this.catGroup.position.addScaledVector(dir, dt * 0.7);
        this.catGroup.rotation.y = Math.atan2(dir.x, dir.z);
        this.catLegs.forEach((l, idx) => l.rotation.x = Math.sin(now * 0.008 + idx) * 0.4);
      } else {
        this.catLegs.forEach(l => l.rotation.x = 0);
        this.catState = 'idle';
      }
    } else if (this.catState === 'purring') {
      this.catBody.position.y = 0.2 + Math.sin(now * 0.03) * 0.008;
      if (this.catTimer > 3.0) this.catState = 'idle';
    }

    // Animacao de fala e olhar do Pestinha
    if (this.state === 'speaking') {
      this.pMouth.scale.y = 1 + Math.abs(Math.sin(now * 0.015)) * 2.2;
    } else {
      this.pMouth.scale.y = 1;
    }

    // Animacao do braco em 1a pessoa
    if (this.isPetting) {
      this.petProgress += dt * 2.5;
      this.arm.position.y = THREE.MathUtils.lerp(this.arm.position.y, -0.05, dt * 8);
      this.arm.position.z = Math.sin(this.petProgress * Math.PI) * 0.14;
      this.fingers.forEach((f, idx) => f.rotation.x = Math.sin(this.petProgress * 6 + idx) * 0.3);
      if (this.petProgress >= Math.PI) {
        this.isPetting = false;
        this.arm.position.y = -0.6;
      }
    }

    // Movimentacao do jogador em 1a pessoa
    if (this.player.mode === 'free') {
      let fwd = this.player.moveFwd;
      let rgt = this.player.moveRgt;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) fwd += 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) fwd -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) rgt += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) rgt -= 1;

      const cos = Math.cos(this.player.yaw), sin = Math.sin(this.player.yaw);
      const mx = (rgt * cos - fwd * sin) * 2.6 * dt;
      const mz = (-rgt * sin - fwd * cos) * 2.6 * dt;
      const nx = this.player.pos.x + mx;
      const nz = this.player.pos.z + mz;

      if (!this.checkCollision(nx, this.player.pos.z)) this.player.pos.x = nx;
      if (!this.checkCollision(this.player.pos.x, nz)) this.player.pos.z = nz;

      this.camera.position.set(this.player.pos.x, 1.65, this.player.pos.z);
      this.camera.rotation.set(0, 0, 0);
      this.camera.rotation.y = this.player.yaw;
      this.camera.rotation.x = this.player.pitch;
    } else if (this.player.mode === 'seated') {
      this.camera.position.lerp(new THREE.Vector3(-1.9, 1.25, -2.1), dt * 6);
      this.camera.rotation.y = THREE.MathUtils.lerp(this.camera.rotation.y, 0, dt * 6);
      this.camera.rotation.x = THREE.MathUtils.lerp(this.camera.rotation.x, -0.15, dt * 6);
    } else if (this.player.mode === 'bed') {
      this.camera.position.lerp(new THREE.Vector3(2.4, 0.75, 1.6), dt * 6);
      this.camera.rotation.x = THREE.MathUtils.lerp(this.camera.rotation.x, 0.6, dt * 6);
    }

    this.updateRaycast();
    this.renderer.render(this.scene, this.camera);
  }
}
window.LuxBody = LuxBody;