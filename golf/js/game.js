(() => {
  // ========== DOM ==========
  const lobbyEl = document.getElementById('lobby');
  const gameEl = document.getElementById('game');
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const btnCreate = document.getElementById('btn-create');
  const btnJoin = document.getElementById('btn-join');
  const roomInput = document.getElementById('room-code');
  const lobbyStatus = document.getElementById('lobby-status');
  const roomDisplay = document.getElementById('room-display');
  const turnText = document.getElementById('turn-text');
  const statusText = document.getElementById('status-text');
  const p1Strokes = document.getElementById('p1-strokes');
  const p2Strokes = document.getElementById('p2-strokes');
  const overlayMsg = document.getElementById('overlay-msg');

  // ========== CONSTANTS ==========
  const BALL_R = 12;
  const HOLE_R = 17;
  const BASE_FRICTION = 0.986;
  const MIN_SPEED = 0.085;
  const MAX_POWER = 16.5;
  const BOUNCE = 0.76;

  // ========== MAPS ==========
  const MAPS = [
    // Map 0 - Classic
    {
      name: 'Классика',
      walls: [
        { x: 0, y: 0, w: 800, h: 20 }, { x: 0, y: 580, w: 800, h: 20 },
        { x: 0, y: 0, w: 20, h: 600 }, { x: 780, y: 0, w: 20, h: 600 },
        { x: 170, y: 130, w: 20, h: 170 }, { x: 170, y: 130, w: 130, h: 20 },
        { x: 490, y: 290, w: 20, h: 190 }, { x: 370, y: 290, w: 140, h: 20 },
        { x: 310, y: 70, w: 20, h: 110 }, { x: 590, y: 70, w: 110, h: 20 },
        { x: 90, y: 410, w: 150, h: 20 }, { x: 640, y: 410, w: 20, h: 130 },
      ],
      hole: { x: 690, y: 190 },
      tee1: { x: 90, y: 290 }, tee2: { x: 90, y: 350 },
      sand: [ { x: 270, y: 390, w: 100, h: 75 }, { x: 510, y: 110, w: 80, h: 65 } ],
      bushes: [ {x: 50, y: 50}, {x: 720, y: 500}, {x: 400, y: 50} ]
    },
    // Map 1 - Corridor
    {
      name: 'Коридор',
      walls: [
        { x: 0, y: 0, w: 800, h: 20 }, { x: 0, y: 580, w: 800, h: 20 },
        { x: 0, y: 0, w: 20, h: 600 }, { x: 780, y: 0, w: 20, h: 600 },
        { x: 200, y: 100, w: 20, h: 180 }, { x: 200, y: 320, w: 20, h: 180 },
        { x: 400, y: 80, w: 20, h: 160 }, { x: 400, y: 360, w: 20, h: 160 },
        { x: 580, y: 140, w: 20, h: 320 },
        { x: 250, y: 280, w: 100, h: 20 }, { x: 450, y: 300, w: 90, h: 20 },
      ],
      hole: { x: 700, y: 300 },
      tee1: { x: 80, y: 280 }, tee2: { x: 80, y: 340 },
      sand: [ { x: 300, y: 450, w: 120, h: 60 }, { x: 500, y: 80, w: 70, h: 50 } ],
      bushes: [ {x: 60, y: 60}, {x: 720, y: 60}, {x: 60, y: 520} ]
    },
    // Map 2 - Arena
    {
      name: 'Арена',
      walls: [
        { x: 0, y: 0, w: 800, h: 20 }, { x: 0, y: 580, w: 800, h: 20 },
        { x: 0, y: 0, w: 20, h: 600 }, { x: 780, y: 0, w: 20, h: 600 },
        { x: 280, y: 180, w: 240, h: 20 }, { x: 280, y: 400, w: 240, h: 20 },
        { x: 280, y: 180, w: 20, h: 240 }, { x: 500, y: 180, w: 20, h: 240 },
        { x: 150, y: 100, w: 20, h: 80 }, { x: 630, y: 420, w: 20, h: 80 },
        { x: 100, y: 300, w: 80, h: 20 }, { x: 620, y: 280, w: 80, h: 20 },
      ],
      hole: { x: 400, y: 300 },
      tee1: { x: 80, y: 150 }, tee2: { x: 80, y: 450 },
      sand: [ { x: 350, y: 100, w: 100, h: 50 }, { x: 350, y: 450, w: 100, h: 50 } ],
      bushes: [ {x: 50, y: 300}, {x: 720, y: 300} ]
    },
    // Map 3 - Zigzag
    {
      name: 'Зигзаг',
      walls: [
        { x: 0, y: 0, w: 800, h: 20 }, { x: 0, y: 580, w: 800, h: 20 },
        { x: 0, y: 0, w: 20, h: 600 }, { x: 780, y: 0, w: 20, h: 600 },
        { x: 140, y: 120, w: 200, h: 20 }, { x: 140, y: 120, w: 20, h: 140 },
        { x: 460, y: 220, w: 200, h: 20 }, { x: 640, y: 220, w: 20, h: 140 },
        { x: 200, y: 380, w: 220, h: 20 }, { x: 200, y: 380, w: 20, h: 120 },
        { x: 500, y: 80, w: 20, h: 100 }, { x: 100, y: 480, w: 120, h: 20 },
      ],
      hole: { x: 700, y: 480 },
      tee1: { x: 80, y: 80 }, tee2: { x: 80, y: 140 },
      sand: [ { x: 350, y: 300, w: 90, h: 60 }, { x: 550, y: 450, w: 80, h: 55 } ],
      bushes: [ {x: 400, y: 50}, {x: 50, y: 500}, {x: 700, y: 100} ]
    },
    // Map 4 - Open field
    {
      name: 'Открытое поле',
      walls: [
        { x: 0, y: 0, w: 800, h: 20 }, { x: 0, y: 580, w: 800, h: 20 },
        { x: 0, y: 0, w: 20, h: 600 }, { x: 780, y: 0, w: 20, h: 600 },
        { x: 250, y: 200, w: 20, h: 200 }, { x: 530, y: 150, w: 20, h: 180 },
        { x: 350, y: 100, w: 100, h: 20 }, { x: 380, y: 420, w: 120, h: 20 },
      ],
      hole: { x: 680, y: 300 },
      tee1: { x: 100, y: 250 }, tee2: { x: 100, y: 350 },
      sand: [ { x: 300, y: 300, w: 110, h: 80 }, { x: 550, y: 400, w: 90, h: 70 } ],
      bushes: [ {x: 50, y: 50}, {x: 720, y: 50}, {x: 50, y: 520}, {x: 720, y: 520} ]
    }
  ];

  // Power-up types
  const POWERUP_TYPES = [
    { id: 'power',  emoji: '⚡', color: '#ffeb3b', name: 'Мощь',    desc: '+60% к силе следующего удара' },
    { id: 'ice',    emoji: '❄️', color: '#80deea', name: 'Лёд',     desc: 'Меньше трения 8 сек' },
    { id: 'slow',   emoji: '🐌', color: '#ce93d8', name: 'Липкость', desc: 'Больше трения 8 сек' },
    { id: 'boost',  emoji: '🚀', color: '#ff8a65', name: 'Ускорение', desc: 'Мяч летит дальше' },
    { id: 'shield', emoji: '🛡️', color: '#a5d6a7', name: 'Щит',     desc: 'Нельзя сбить 1 удар' },
  ];

  // ========== STATE ==========
  let scale = 1;
  let currentMap = MAPS[0];
  let mapIndex = 0;

  let balls = [
    { x: 0, y: 0, vx: 0, vy: 0, r: BALL_R, color: '#ff5252', strokes: 0, inHole: false, id: 0,
      effects: { power: false, ice: 0, slow: 0, boost: false, shield: false } },
    { x: 0, y: 0, vx: 0, vy: 0, r: BALL_R, color: '#40c4ff', strokes: 0, inHole: false, id: 1,
      effects: { power: false, ice: 0, slow: 0, boost: false, shield: false } }
  ];

  let powerups = []; // {x, y, type, taken, pulse}
  let particles = [];
  let myPlayer = 0;
  let currentTurn = 0;
  let aiming = false;
  let aimStart = null;
  let aimCurrent = null;
  let gameStarted = false;
  let gameOver = false;
  let winner = -1;
  let lastSync = 0;
  let isConnected = false;
  let prevAnyMoving = false;
  let lastTime = 0;
  let animTime = 0;

  // ========== RESIZE ==========
  function resize() {
    const rect = gameEl.getBoundingClientRect();
    const ratio = 800 / 600;
    let cw = rect.width, ch = rect.height;
    if (cw / ch > ratio) cw = ch * ratio;
    else ch = cw / ratio;
    canvas.width = 800;
    canvas.height = 600;
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
    scale = cw / 800;
  }
  window.addEventListener('resize', resize);

  // ========== POWER-UPS ==========
  function spawnPowerups() {
    powerups = [];
    const spots = [
      {x: 250, y: 250}, {x: 450, y: 180}, {x: 600, y: 350},
      {x: 320, y: 480}, {x: 150, y: 200}, {x: 550, y: 500},
      {x: 400, y: 120}, {x: 700, y: 250}
    ];
    // pick 3-4 random non-overlapping
    const shuffled = spots.sort(() => Math.random() - 0.5);
    const count = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i++) {
      const type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
      powerups.push({
        x: shuffled[i].x,
        y: shuffled[i].y,
        type: type.id,
        emoji: type.emoji,
        color: type.color,
        taken: false,
        pulse: Math.random() * Math.PI * 2
      });
    }
  }

  function checkPowerupPickup(b) {
    if (b.inHole) return;
    for (const p of powerups) {
      if (p.taken) continue;
      const dist = Math.hypot(b.x - p.x, b.y - p.y);
      if (dist < BALL_R + 14) {
        p.taken = true;
        applyPowerup(b, p.type);
        // particles
        for (let i = 0; i < 12; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 1 + Math.random() * 3;
          particles.push({
            x: p.x, y: p.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 30 + Math.random() * 20,
            color: p.color,
            size: 3 + Math.random() * 3
          });
        }
        // notify
        if (Network.isHost) {
          Network.send({ type: 'powerup', player: b.id, ptype: p.type, px: p.x, py: p.y });
        }
      }
    }
  }

  function applyPowerup(b, type) {
    if (type === 'power')  b.effects.power = true;
    if (type === 'ice')    b.effects.ice = 480;   // ~8 sec at 60fps
    if (type === 'slow')   b.effects.slow = 480;
    if (type === 'boost')  b.effects.boost = true;
    if (type === 'shield') b.effects.shield = true;
  }

  function updateEffects() {
    for (const b of balls) {
      if (b.effects.ice > 0) b.effects.ice--;
      if (b.effects.slow > 0) b.effects.slow--;
    }
  }

  // ========== PHYSICS ==========
  function isMoving(b) {
    return !b.inHole && Math.hypot(b.vx, b.vy) > MIN_SPEED;
  }
  function anyMoving() {
    return balls.some(isMoving);
  }

  function applyFriction(b) {
    if (b.inHole) return;
    let fr = BASE_FRICTION;
    if (b.effects.ice > 0) fr = 0.994;
    if (b.effects.slow > 0) fr = 0.96;

    // sand
    for (const s of currentMap.sand) {
      if (b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + s.h) {
        fr = Math.min(fr, 0.93);
        break;
      }
    }
    b.vx *= fr;
    b.vy *= fr;
    if (Math.hypot(b.vx, b.vy) < MIN_SPEED) {
      b.vx = 0; b.vy = 0;
    }
  }

  function collideWalls(b) {
    for (const w of currentMap.walls) {
      const nearestX = Math.max(w.x, Math.min(b.x, w.x + w.w));
      const nearestY = Math.max(w.y, Math.min(b.y, w.y + w.h));
      const dx = b.x - nearestX;
      const dy = b.y - nearestY;
      const dist = Math.hypot(dx, dy);
      if (dist < b.r) {
        if (dist === 0) { b.x += (Math.random()-0.5); b.y += (Math.random()-0.5); continue; }
        const nx = dx / dist, ny = dy / dist;
        const overlap = b.r - dist;
        b.x += nx * overlap; b.y += ny * overlap;
        const dot = b.vx * nx + b.vy * ny;
        b.vx = (b.vx - 2 * dot * nx) * BOUNCE;
        b.vy = (b.vy - 2 * dot * ny) * BOUNCE;
      }
    }
  }

  function collideBalls() {
    const a = balls[0], b = balls[1];
    if (a.inHole || b.inHole) return;
    const dx = b.x - a.x, dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minDist = a.r + b.r;
    if (dist < minDist && dist > 0.001) {
      // shield protection
      if (a.effects.shield || b.effects.shield) {
        // still separate but no velocity transfer for shielded
        const nx = dx / dist, ny = dy / dist;
        const overlap = (minDist - dist) * 0.5;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        if (a.effects.shield) a.effects.shield = false;
        if (b.effects.shield) b.effects.shield = false;
        return;
      }
      const nx = dx / dist, ny = dy / dist;
      const overlap = (minDist - dist) * 0.5;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const dvx = a.vx - b.vx, dvy = a.vy - b.vy;
      const velAlong = dvx * nx + dvy * ny;
      if (velAlong > 0) return;
      const impulse = -(1 + 0.88) * velAlong / 2;
      a.vx += impulse * nx; a.vy += impulse * ny;
      b.vx -= impulse * nx; b.vy -= impulse * ny;
    }
  }

  function checkHole(b) {
    if (b.inHole) return false;
    const dx = b.x - currentMap.hole.x;
    const dy = b.y - currentMap.hole.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(b.vx, b.vy);
    if (dist < HOLE_R - 3 && speed < 3.0) {
      b.inHole = true; b.vx = 0; b.vy = 0;
      b.x = currentMap.hole.x; b.y = currentMap.hole.y;
      // celebration particles
      for (let i = 0; i < 20; i++) {
        const ang = Math.random() * Math.PI * 2;
        particles.push({
          x: b.x, y: b.y,
          vx: Math.cos(ang) * (2 + Math.random()*4),
          vy: Math.sin(ang) * (2 + Math.random()*4) - 2,
          life: 40 + Math.random()*30,
          color: b.color,
          size: 2 + Math.random()*4
        });
      }
      return true;
    }
    if (dist < HOLE_R + 9 && speed < 4.2) {
      b.vx += (currentMap.hole.x - b.x) * 0.032;
      b.vy += (currentMap.hole.y - b.y) * 0.032;
    }
    return false;
  }

  function stepPhysics() {
    for (const b of balls) {
      if (b.inHole) continue;
      b.x += b.vx; b.y += b.vy;
      applyFriction(b);
      collideWalls(b);
      checkPowerupPickup(b);
    }
    collideBalls();
    for (const b of balls) checkHole(b);
    updateEffects();

    // particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy;
      p.vy += 0.08;
      p.life--;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  // ========== RENDER ==========
  function shade(c, p) {
    const n = parseInt(c.slice(1), 16);
    const a = Math.round(2.55 * p);
    const R = Math.min(255, Math.max(0, (n >> 16) + a));
    const G = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + a));
    const B = Math.min(255, Math.max(0, (n & 0xff) + a));
    return '#' + (0x1000000 + R*0x10000 + G*0x100 + B).toString(16).slice(1);
  }

  function drawBush(x, y) {
    ctx.fillStyle = '#1b5e20';
    ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath(); ctx.arc(x-8, y-6, 12, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(x+7, y-5, 11, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#43a047';
    ctx.beginPath(); ctx.arc(x, y-10, 10, 0, Math.PI*2); ctx.fill();
  }

  function draw() {
    animTime += 0.016;

    // sky-ish gradient top
    const sky = ctx.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, '#0d2818');
    sky.addColorStop(1, '#1b5e20');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 800, 600);

    // grass base
    ctx.fillStyle = '#1b5e20';
    ctx.fillRect(0, 0, 800, 600);

    // grass pattern
    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    for (let y = 0; y < 600; y += 28) {
      for (let x = 0; x < 800; x += 28) {
        if ((x/28 + y/28) % 2 === 0) ctx.fillRect(x, y, 14, 14);
      }
    }

    // subtle noise lines
    ctx.strokeStyle = 'rgba(0,0,0,0.04)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 30; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random()*800, Math.random()*600);
      ctx.lineTo(Math.random()*800, Math.random()*600);
      ctx.stroke();
    }

    // sand
    for (const s of currentMap.sand) {
      ctx.fillStyle = '#c9a227';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(s.x, s.y, s.w, s.h, 12);
      else ctx.rect(s.x, s.y, s.w, s.h);
      ctx.fill();
      // sand texture
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(s.x + 10 + Math.random()*(s.w-20), s.y + 10 + Math.random()*(s.h-20), 2, 0, Math.PI*2);
        ctx.fill();
      }
    }

    // bushes
    if (currentMap.bushes) {
      for (const b of currentMap.bushes) drawBush(b.x, b.y);
    }

    // walls with 3d-ish look
    for (const w of currentMap.walls) {
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(w.x + 3, w.y + 3, w.w, w.h);
      // body
      const wallGrad = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
      wallGrad.addColorStop(0, '#388e3c');
      wallGrad.addColorStop(1, '#1b5e20');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      // top highlight
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(w.x, w.y, w.w, 3);
      // border
      ctx.strokeStyle = '#0d3b12';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
    }

    // hole
    const hx = currentMap.hole.x, hy = currentMap.hole.y;
    ctx.beginPath();
    ctx.arc(hx, hy, HOLE_R + 4, 0, Math.PI*2);
    ctx.fillStyle = '#0a1f0a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, HOLE_R, 0, Math.PI*2);
    ctx.fillStyle = '#000';
    ctx.fill();
    // inner glow
    ctx.beginPath();
    ctx.arc(hx, hy, HOLE_R - 4, 0, Math.PI*2);
    ctx.fillStyle = 'rgba(30,30,30,0.8)';
    ctx.fill();

    // flag pole
    ctx.strokeStyle = '#f5f5f5';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(hx, hy - HOLE_R);
    ctx.lineTo(hx, hy - HOLE_R - 42);
    ctx.stroke();
    // flag waving
    const wave = Math.sin(animTime * 4) * 3;
    ctx.fillStyle = '#ff1744';
    ctx.beginPath();
    ctx.moveTo(hx, hy - HOLE_R - 42);
    ctx.lineTo(hx + 22 + wave, hy - HOLE_R - 32);
    ctx.lineTo(hx, hy - HOLE_R - 22);
    ctx.closePath();
    ctx.fill();

    // power-ups
    for (const p of powerups) {
      if (p.taken) continue;
      p.pulse += 0.08;
      const sc = 1 + Math.sin(p.pulse) * 0.12;
      // glow
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18 * sc, 0, Math.PI*2);
      ctx.fillStyle = p.color + '44';
      ctx.fill();
      // circle
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13 * sc, 0, Math.PI*2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      // emoji
      ctx.font = `${16 * sc}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.emoji, p.x, p.y + 1);
    }

    // particles
    for (const p of particles) {
      ctx.globalAlpha = Math.min(1, p.life / 20);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI*2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // balls
    for (const b of balls) {
      if (b.inHole) continue;

      // effect aura
      if (b.effects.ice > 0) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 6, 0, Math.PI*2);
        ctx.fillStyle = 'rgba(128,222,234,0.25)';
        ctx.fill();
      }
      if (b.effects.slow > 0) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 6, 0, Math.PI*2);
        ctx.fillStyle = 'rgba(206,147,216,0.25)';
        ctx.fill();
      }
      if (b.effects.shield) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 7, 0, Math.PI*2);
        ctx.strokeStyle = 'rgba(165,214,167,0.7)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      if (b.effects.power || b.effects.boost) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 5 + Math.sin(animTime*8)*2, 0, Math.PI*2);
        ctx.strokeStyle = 'rgba(255,235,59,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // shadow
      ctx.beginPath();
      ctx.arc(b.x + 3, b.y + 4, b.r, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fill();

      // ball body
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI*2);
      const g = ctx.createRadialGradient(b.x - 4, b.y - 4, 1, b.x, b.y, b.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.3, b.color);
      g.addColorStop(1, shade(b.color, -50));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // dimple
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(b.x - 3, b.y - 3, 3, 0, Math.PI*2);
      ctx.fill();
    }

    // aim arrow
    if (aiming && aimStart && aimCurrent && !gameOver) {
      const b = balls[myPlayer];
      if (!b.inHole && !isMoving(b)) {
        const dx = aimStart.x - aimCurrent.x;
        const dy = aimStart.y - aimCurrent.y;
        const rawLen = Math.hypot(dx, dy);
        const len = Math.min(rawLen, 150);
        const ang = Math.atan2(dy, dx);
        let powerMult = 1;
        if (b.effects.power) powerMult = 1.6;
        if (b.effects.boost) powerMult = 1.35;
        const power = (len / 150) * powerMult;

        // trajectory dots
        ctx.fillStyle = `rgba(255,255,255,${0.3 + power*0.4})`;
        for (let t = 10; t < len; t += 12) {
          ctx.beginPath();
          ctx.arc(b.x + Math.cos(ang)*t, b.y + Math.sin(ang)*t, 2.5, 0, Math.PI*2);
          ctx.fill();
        }

        ctx.strokeStyle = `rgba(255,255,255,${0.4 + power*0.5})`;
        ctx.lineWidth = 3 + power * 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + Math.cos(ang)*len, b.y + Math.sin(ang)*len);
        ctx.stroke();

        const hx2 = b.x + Math.cos(ang)*len;
        const hy2 = b.y + Math.sin(ang)*len;
        ctx.fillStyle = '#76ff03';
        ctx.beginPath();
        ctx.moveTo(hx2, hy2);
        ctx.lineTo(hx2 - Math.cos(ang-0.4)*16, hy2 - Math.sin(ang-0.4)*16);
        ctx.lineTo(hx2 - Math.cos(ang+0.4)*16, hy2 - Math.sin(ang+0.4)*16);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px system-ui,sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(Math.round(power * 100) + '%', b.x + 18, b.y - 18);
      }
    }

    // map name
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = '12px system-ui,sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(currentMap.name, 785, 25);
  }

  // ========== INPUT ==========
  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale };
  }

  function canIShoot() {
    if (gameOver || !gameStarted || !isConnected) return false;
    if (anyMoving()) return false;
    const b = balls[myPlayer];
    if (b.inHole) return false;
    return currentTurn === myPlayer;
  }

  function startAim(e) {
    if (!canIShoot()) return;
    const pos = getCanvasPos(e);
    const b = balls[myPlayer];
    if (Math.hypot(pos.x - b.x, pos.y - b.y) < 60) {
      aiming = true;
      aimStart = { x: b.x, y: b.y };
      aimCurrent = pos;
      e.preventDefault();
    }
  }
  function moveAim(e) {
    if (!aiming) return;
    aimCurrent = getCanvasPos(e);
    e.preventDefault();
  }
  function endAim(e) {
    if (!aiming) return;
    aiming = false;
    if (!aimCurrent || !aimStart) return;
    const dx = aimStart.x - aimCurrent.x;
    const dy = aimStart.y - aimCurrent.y;
    const len = Math.hypot(dx, dy);
    if (len < 12) { aimStart = aimCurrent = null; return; }

    let power = Math.min(len / 150, 1) * MAX_POWER;
    const b = balls[myPlayer];
    if (b.effects.power) { power *= 1.6; b.effects.power = false; }
    if (b.effects.boost) { power *= 1.35; b.effects.boost = false; }

    const ang = Math.atan2(dy, dx);
    const vx = Math.cos(ang) * power;
    const vy = Math.sin(ang) * power;

    doShoot(myPlayer, vx, vy);
    Network.send({ type: 'shoot', player: myPlayer, vx, vy });
    aimStart = aimCurrent = null;
    if (e && e.preventDefault) e.preventDefault();
  }

  function doShoot(playerIdx, vx, vy) {
    const b = balls[playerIdx];
    if (b.inHole || isMoving(b)) return;
    b.vx = vx; b.vy = vy;
    b.strokes += 1;
    updateHUD();
  }

  canvas.addEventListener('mousedown', startAim);
  canvas.addEventListener('mousemove', moveAim);
  canvas.addEventListener('mouseup', endAim);
  canvas.addEventListener('mouseleave', () => { if (aiming) endAim({}); });
  canvas.addEventListener('touchstart', startAim, { passive: false });
  canvas.addEventListener('touchmove', moveAim, { passive: false });
  canvas.addEventListener('touchend', endAim, { passive: false });

  // ========== NETWORK ==========
  Network.setHandler('onOpen', (code) => {
    roomDisplay.textContent = code;
    roomDisplay.classList.remove('hidden');
    roomDisplay.title = 'Нажми чтобы скопировать';
    roomDisplay.style.cursor = 'pointer';
    roomDisplay.onclick = async () => {
      try {
        await navigator.clipboard.writeText(code);
        lobbyStatus.textContent = 'Код скопирован! Отправь другу';
      } catch (e) {
        lobbyStatus.textContent = 'Скопируй код вручную и отправь другу';
      }
    };
    lobbyStatus.textContent = 'Нажми на код чтобы скопировать и отправь другу';
    btnCreate.disabled = true;
  });

  Network.setHandler('onStatus', (message) => {
    lobbyStatus.textContent = message;
  });

  Network.setHandler('onIncoming', (peerId) => {
    lobbyStatus.textContent = 'Запрос друга получен (' + peerId + '). Устанавливаем соединение...';
  });

  Network.setHandler('onConnected', (host) => {
    isConnected = true;
    myPlayer = host ? 0 : 1;
    statusText.textContent = host ? 'Ты хост (красный)' : 'Ты гость (синий)';
    if (host) {
      // host picks random map
      mapIndex = Math.floor(Math.random() * MAPS.length);
      currentMap = MAPS[mapIndex];
      spawnPowerups();
      startGame();
      // send map + powerups to guest
      setTimeout(() => {
        Network.send({
          type: 'init',
          mapIndex,
          powerups: powerups.map(p => ({ x: p.x, y: p.y, type: p.type, emoji: p.emoji, color: p.color }))
        });
      }, 200);
    }
  });

  Network.setHandler('onData', (data) => {
    if (!data || !data.type) return;

    if (data.type === 'init' && !Network.isHost) {
      mapIndex = data.mapIndex;
      currentMap = MAPS[mapIndex];
      powerups = (data.powerups || []).map(p => ({
        x: p.x, y: p.y, type: p.type, emoji: p.emoji, color: p.color,
        taken: false, pulse: Math.random() * 6
      }));
      startGame();
    }
    else if (data.type === 'shoot') {
      doShoot(data.player, data.vx, data.vy);
    }
    else if (data.type === 'powerup' && !Network.isHost) {
      // mark taken and apply
      for (const p of powerups) {
        if (Math.abs(p.x - data.px) < 5 && Math.abs(p.y - data.py) < 5) {
          p.taken = true;
          break;
        }
      }
      applyPowerup(balls[data.player], data.ptype);
    }
    else if (data.type === 'state' && !Network.isHost) {
      if (data.balls) {
        for (let i = 0; i < 2; i++) {
          const s = data.balls[i];
          balls[i].x = s.x; balls[i].y = s.y;
          balls[i].vx = s.vx; balls[i].vy = s.vy;
          balls[i].inHole = s.inHole;
          balls[i].strokes = s.strokes;
          if (s.effects) balls[i].effects = s.effects;
        }
        currentTurn = data.turn;
        if (data.powerups) {
          for (let i = 0; i < powerups.length; i++) {
            if (data.powerups[i]) powerups[i].taken = data.powerups[i].taken;
          }
        }
        if (data.gameOver && !gameOver) {
          gameOver = true; winner = data.winner; showWinner();
        }
        updateHUD();
      }
    }
    else if (data.type === 'sync-request' && Network.isHost) {
      sendFullState();
    }
  });

  Network.setHandler('onDisconnected', () => {
    isConnected = false;
    statusText.textContent = 'Соперник отключился 😢';
  });

  function sendFullState() {
    if (!Network.isHost) return;
    Network.send({
      type: 'state',
      balls: balls.map(b => ({
        x: +b.x.toFixed(2), y: +b.y.toFixed(2),
        vx: +b.vx.toFixed(3), vy: +b.vy.toFixed(3),
        inHole: b.inHole, strokes: b.strokes,
        effects: { ...b.effects }
      })),
      powerups: powerups.map(p => ({ taken: p.taken })),
      turn: currentTurn,
      gameOver, winner
    });
  }

  // ========== FLOW ==========
  function resetBalls() {
    balls[0].x = currentMap.tee1.x; balls[0].y = currentMap.tee1.y;
    balls[0].vx = 0; balls[0].vy = 0; balls[0].strokes = 0; balls[0].inHole = false;
    balls[0].effects = { power: false, ice: 0, slow: 0, boost: false, shield: false };

    balls[1].x = currentMap.tee2.x; balls[1].y = currentMap.tee2.y;
    balls[1].vx = 0; balls[1].vy = 0; balls[1].strokes = 0; balls[1].inHole = false;
    balls[1].effects = { power: false, ice: 0, slow: 0, boost: false, shield: false };

    currentTurn = 0;
    gameOver = false; winner = -1;
    prevAnyMoving = false;
    particles = [];
  }

  function startGame() {
    lobbyEl.classList.add('hidden');
    gameEl.classList.remove('hidden');
    resize();
    resetBalls();
    gameStarted = true;
    updateHUD();
    if (!Network.isHost) Network.send({ type: 'sync-request' });
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function updateHUD() {
    p1Strokes.textContent = 'Удары: ' + balls[0].strokes;
    p2Strokes.textContent = 'Удары: ' + balls[1].strokes;

    if (gameOver) {
      turnText.textContent = winner === myPlayer ? 'ПОБЕДА! 🎉' : 'Поражение';
      return;
    }
    if (anyMoving()) turnText.textContent = 'Мяч летит...';
    else if (currentTurn === myPlayer) turnText.textContent = 'Твой ход!';
    else turnText.textContent = 'Ход соперника';
  }

  function showWinner() {
    overlayMsg.innerHTML = '';
    const h2 = document.createElement('h2');
    h2.textContent = winner === myPlayer ? 'ПОБЕДА!' : 'ПОРАЖЕНИЕ';
    const p = document.createElement('p');
    const name = winner === 0 ? 'Красный' : 'Синий';
    p.textContent = `${name} забил за ${balls[winner].strokes} удар(ов)`;
    const btn = document.createElement('button');
    btn.className = 'btn primary';
    btn.textContent = 'Ещё раз (новая карта)';
    btn.onclick = () => {
      overlayMsg.classList.add('hidden');
      if (Network.isHost) {
        mapIndex = Math.floor(Math.random() * MAPS.length);
        currentMap = MAPS[mapIndex];
        spawnPowerups();
        resetBalls();
        updateHUD();
        Network.send({
          type: 'init',
          mapIndex,
          powerups: powerups.map(p => ({ x: p.x, y: p.y, type: p.type, emoji: p.emoji, color: p.color }))
        });
        sendFullState();
      } else {
        // wait for host
        statusText.textContent = 'Ждём новую карту от хоста...';
      }
    };
    overlayMsg.appendChild(h2);
    overlayMsg.appendChild(p);
    overlayMsg.appendChild(btn);
    overlayMsg.classList.remove('hidden');
  }

  function manageTurns() {
    const moving = anyMoving();
    if (prevAnyMoving && !moving && !gameOver) {
      let next = 1 - currentTurn;
      if (balls[next].inHole && !balls[currentTurn].inHole) next = currentTurn;
      currentTurn = next;
    }
    prevAnyMoving = moving;
  }

  function checkWin() {
    if (gameOver) return;
    if (balls[0].inHole || balls[1].inHole) {
      if (balls[0].inHole && balls[1].inHole) {
        gameOver = true;
        winner = balls[0].strokes <= balls[1].strokes ? 0 : 1;
      } else if (balls[0].inHole) {
        gameOver = true; winner = 0;
      } else {
        gameOver = true; winner = 1;
      }
      showWinner();
      if (Network.isHost) sendFullState();
    }
  }

  function loop(ts) {
    if (!gameStarted) return;
    const dt = Math.min(40, ts - lastTime);
    lastTime = ts;
    const steps = Math.max(1, Math.round(dt / 16));
    for (let i = 0; i < steps; i++) stepPhysics();
    manageTurns();
    checkWin();
    if (Network.isHost && isConnected && ts - lastSync > 70) {
      sendFullState();
      lastSync = ts;
    }
    draw();
    updateHUD();
    requestAnimationFrame(loop);
  }

  // ========== LOBBY ==========
  btnCreate.addEventListener('click', async () => {
    lobbyStatus.textContent = 'Создаём комнату...';
    btnCreate.disabled = true; btnJoin.disabled = true;
    try { await Network.host(); }
    catch (err) {
      lobbyStatus.textContent = 'Ошибка: ' + (err.message || err);
      btnCreate.disabled = false; btnJoin.disabled = false;
    }
  });

  btnJoin.addEventListener('click', async () => {
    const code = roomInput.value.trim();
    if (code.length < 5) {
      lobbyStatus.textContent = 'Вставь полный код комнаты от друга';
      return;
    }
    lobbyStatus.textContent = 'Подключаемся...';
    btnCreate.disabled = true; btnJoin.disabled = true;
    try { await Network.join(code); }
    catch (err) {
      lobbyStatus.textContent = 'Ошибка: ' + (err.message || 'не удалось подключиться');
      btnCreate.disabled = false; btnJoin.disabled = false;
    }
  });

  
  // PeerJS availability check
  if (typeof Peer === 'undefined') {
    lobbyStatus.textContent = 'Не загрузился PeerJS. Проверь интернет / отключи блокировщик рекламы';
    btnCreate.disabled = true;
    btnJoin.disabled = true;
  }

  roomInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') btnJoin.click();
  });
})();
