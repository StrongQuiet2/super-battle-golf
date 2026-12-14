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
  const overlayMsg = document.getElementById('overlay-msg');
  const joystickEl = document.getElementById('joystick');
  const joyKnob = document.getElementById('joy-knob');

  // ========== CONSTANTS ==========
  const R = 16;                 // player radius
  const REST_LEN = 160;         // rope rest length
  const SPRING_K = 0.14;        // spring stiffness
  const DAMPING = 0.012;        // spring damping
  const MOVE_FORCE = 0.55;      // movement acceleration
  const FRICTION = 0.965;       // ground friction
  const MAX_SPEED = 9;

  // Arena
  const ARENA = {
    x: 100, y: 80, w: 600, h: 440,
    holes: [
      { x: 280, y: 220, r: 38 },
      { x: 520, y: 340, r: 32 },
      { x: 400, y: 150, r: 28 },
      { x: 200, y: 380, r: 30 },
      { x: 600, y: 200, r: 26 },
    ]
  };

  // ========== STATE ==========
  let scale = 1;
  let players = [
    { x: 250, y: 300, vx: 0, vy: 0, color: '#ff5252', alive: true, id: 0 },
    { x: 550, y: 300, vx: 0, vy: 0, color: '#40c4ff', alive: true, id: 1 }
  ];
  let myPlayer = 0;
  let input = { x: 0, y: 0 };          // local desired direction
  let remoteInput = { x: 0, y: 0 };
  let gameStarted = false;
  let gameOver = false;
  let winner = -1;
  let isConnected = false;
  let lastSync = 0;
  let lastTime = 0;
  let animTime = 0;
  let particles = [];
  let isMobile = false;

  // Joystick state
  let joyActive = false;
  let joyCenter = { x: 0, y: 0 };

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

  // ========== PHYSICS ==========
  function stepPhysics(dt) {
    // Spring force
    const a = players[0], b = players[1];
    if (a.alive && b.alive) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const stretch = dist - REST_LEN;
      const force = stretch * SPRING_K;
      const nx = dx / dist, ny = dy / dist;

      // damping along rope
      const relVx = b.vx - a.vx;
      const relVy = b.vy - a.vy;
      const damp = (relVx * nx + relVy * ny) * DAMPING;

      const fx = (force + damp) * nx;
      const fy = (force + damp) * ny;

      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }

    // Apply input forces
    const inputs = [ 
      myPlayer === 0 ? input : remoteInput,
      myPlayer === 1 ? input : remoteInput
    ];
    // Host is authoritative: use local input for host player, remote for other
    // Actually both sides simulate, but host overwrites.
    // For simplicity both apply known inputs.

    for (let i = 0; i < 2; i++) {
      const p = players[i];
      if (!p.alive) continue;

      let ix = 0, iy = 0;
      if (Network.isHost) {
        // host knows his own input and the remote one
        if (i === myPlayer) { ix = input.x; iy = input.y; }
        else { ix = remoteInput.x; iy = remoteInput.y; }
      } else {
        // client predicts own and uses last remote for host
        if (i === myPlayer) { ix = input.x; iy = input.y; }
        else { ix = remoteInput.x; iy = remoteInput.y; }
      }

      p.vx += ix * MOVE_FORCE;
      p.vy += iy * MOVE_FORCE;

      // friction
      p.vx *= FRICTION;
      p.vy *= FRICTION;

      // clamp speed
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > MAX_SPEED) {
        p.vx = (p.vx / spd) * MAX_SPEED;
        p.vy = (p.vy / spd) * MAX_SPEED;
      }

      p.x += p.vx;
      p.y += p.vy;

      // soft boundary of arena (bounce a bit)
      const margin = R + 4;
      if (p.x < ARENA.x + margin) { p.x = ARENA.x + margin; p.vx *= -0.4; }
      if (p.x > ARENA.x + ARENA.w - margin) { p.x = ARENA.x + ARENA.w - margin; p.vx *= -0.4; }
      if (p.y < ARENA.y + margin) { p.y = ARENA.y + margin; p.vy *= -0.4; }
      if (p.y > ARENA.y + ARENA.h - margin) { p.y = ARENA.y + ARENA.h - margin; p.vy *= -0.4; }
    }

    // Check holes
    for (const p of players) {
      if (!p.alive) continue;
      for (const h of ARENA.holes) {
        if (Math.hypot(p.x - h.x, p.y - h.y) < h.r - 4) {
          killPlayer(p.id);
          break;
        }
      }
    }
  }

  function killPlayer(id) {
    if (!players[id].alive) return;
    players[id].alive = false;
    players[id].vx = 0;
    players[id].vy = 0;

    // particles
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      particles.push({
        x: players[id].x, y: players[id].y,
        vx: Math.cos(ang) * (2 + Math.random() * 5),
        vy: Math.sin(ang) * (2 + Math.random() * 5),
        life: 35 + Math.random() * 25,
        color: players[id].color,
        size: 2 + Math.random() * 4
      });
    }

    gameOver = true;
    winner = 1 - id;
    showWinner();
    if (Network.isHost) sendFullState();
  }

  // ========== RENDER ==========
  function draw() {
    animTime += 0.016;

    // background
    ctx.fillStyle = '#07070f';
    ctx.fillRect(0, 0, 800, 600);

    // subtle grid
    ctx.strokeStyle = 'rgba(124,77,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 800; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 600); ctx.stroke();
    }
    for (let y = 0; y < 600; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(800, y); ctx.stroke();
    }

    // Arena platform
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h, 24);
    else ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    ctx.fill();

    // Arena border glow
    ctx.strokeStyle = 'rgba(124,77,255,0.4)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Holes
    for (const h of ARENA.holes) {
      // outer
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r + 4, 0, Math.PI * 2);
      ctx.fillStyle = '#0a0a12';
      ctx.fill();
      // inner
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      ctx.fillStyle = '#000';
      ctx.fill();
      // rim
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(224,64,251,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Rope
    const a = players[0], b = players[1];
    if (a.alive && b.alive) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const stretch = Math.max(0, dist - REST_LEN);
      const tension = Math.min(1, stretch / 120);

      // rope glow
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = `rgba(224, 64, 251, ${0.25 + tension * 0.5})`;
      ctx.lineWidth = 6 + tension * 4;
      ctx.stroke();

      // main rope
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = tension > 0.6 ? '#e040fb' : '#7c4dff';
      ctx.lineWidth = 3 + tension * 2;
      ctx.stroke();

      // tension particles along rope when stretched
      if (tension > 0.4 && Math.random() < 0.3) {
        const t = Math.random();
        particles.push({
          x: a.x + dx * t, y: a.y + dy * t,
          vx: (Math.random() - 0.5) * 2,
          vy: (Math.random() - 0.5) * 2,
          life: 15,
          color: '#e040fb',
          size: 2
        });
      }
    }

    // Players
    for (const p of players) {
      if (!p.alive) continue;

      // shadow
      ctx.beginPath();
      ctx.arc(p.x + 3, p.y + 4, R, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fill();

      // body
      ctx.beginPath();
      ctx.arc(p.x, p.y, R, 0, Math.PI * 2);
      const g = ctx.createRadialGradient(p.x - 5, p.y - 5, 2, p.x, p.y, R);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.35, p.color);
      g.addColorStop(1, shade(p.color, -45));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // direction indicator if moving
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 0.5) {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(ang) * (R - 2), p.y + Math.sin(ang) * (R - 2));
        ctx.lineTo(p.x + Math.cos(ang) * (R + 8), p.y + Math.sin(ang) * (R + 8));
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy;
      p.life--;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life / 20);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function shade(c, p) {
    const n = parseInt(c.slice(1), 16);
    const a = Math.round(2.55 * p);
    const R = Math.min(255, Math.max(0, (n >> 16) + a));
    const G = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + a));
    const B = Math.min(255, Math.max(0, (n & 0xff) + a));
    return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
  }

  // ========== INPUT ==========
  const keys = {};
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  function updateKeyboardInput() {
    let x = 0, y = 0;
    if (keys['KeyA'] || keys['ArrowLeft'])  x -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) x += 1;
    if (keys['KeyW'] || keys['ArrowUp'])    y -= 1;
    if (keys['KeyS'] || keys['ArrowDown'])  y += 1;
    if (x || y) {
      const len = Math.hypot(x, y);
      input.x = x / len;
      input.y = y / len;
    } else if (!joyActive) {
      input.x = 0;
      input.y = 0;
    }
  }

  // Joystick (mobile)
  function setupJoystick() {
    isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (!isMobile) return;
    joystickEl.classList.remove('hidden');

    const base = document.getElementById('joy-base');
    const rect = () => joystickEl.getBoundingClientRect();

    function handleStart(e) {
      joyActive = true;
      const r = rect();
      joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      handleMove(e);
      e.preventDefault();
    }
    function handleMove(e) {
      if (!joyActive) return;
      const t = e.touches ? e.touches[0] : e;
      let dx = t.clientX - joyCenter.x;
      let dy = t.clientY - joyCenter.y;
      const max = 35;
      const dist = Math.hypot(dx, dy);
      if (dist > max) {
        dx = (dx / dist) * max;
        dy = (dy / dist) * max;
      }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      if (dist > 8) {
        input.x = dx / max;
        input.y = dy / max;
      } else {
        input.x = 0; input.y = 0;
      }
      e.preventDefault();
    }
    function handleEnd() {
      joyActive = false;
      joyKnob.style.transform = 'translate(0,0)';
      input.x = 0; input.y = 0;
    }

    joystickEl.addEventListener('touchstart', handleStart, { passive: false });
    joystickEl.addEventListener('touchmove', handleMove, { passive: false });
    joystickEl.addEventListener('touchend', handleEnd);
    joystickEl.addEventListener('touchcancel', handleEnd);
  }

  // ========== NETWORK ==========
  // Override prefix for tether rooms
  // We reuse the same Network object, but change prefix conceptually by using different codes.
  // For simplicity we keep same PREFIX, just different game.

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
    statusText.textContent = host ? 'Ты красный' : 'Ты синий';
    startGame();
  });

  Network.setHandler('onData', (data) => {
    if (!data || !data.type) return;

    if (data.type === 'input') {
      remoteInput.x = data.x;
      remoteInput.y = data.y;
    }
    else if (data.type === 'state' && !Network.isHost) {
      if (data.players) {
        for (let i = 0; i < 2; i++) {
          players[i].x = data.players[i].x;
          players[i].y = data.players[i].y;
          players[i].vx = data.players[i].vx;
          players[i].vy = data.players[i].vy;
          players[i].alive = data.players[i].alive;
        }
        if (data.gameOver && !gameOver) {
          gameOver = true;
          winner = data.winner;
          showWinner();
        }
      }
    }
    else if (data.type === 'sync-request' && Network.isHost) {
      sendFullState();
    }
  });

  Network.setHandler('onDisconnected', () => {
    isConnected = false;
    statusText.textContent = 'Соперник отключился';
  });

  function sendFullState() {
    if (!Network.isHost) return;
    Network.send({
      type: 'state',
      players: players.map(p => ({
        x: +p.x.toFixed(2), y: +p.y.toFixed(2),
        vx: +p.vx.toFixed(3), vy: +p.vy.toFixed(3),
        alive: p.alive
      })),
      gameOver, winner
    });
  }

  function sendInput() {
    Network.send({ type: 'input', x: input.x, y: input.y });
  }

  // ========== FLOW ==========
  function resetPlayers() {
    players[0].x = 280; players[0].y = 300;
    players[0].vx = 0; players[0].vy = 0; players[0].alive = true;
    players[1].x = 520; players[1].y = 300;
    players[1].vx = 0; players[1].vy = 0; players[1].alive = true;
    gameOver = false; winner = -1;
    particles = [];
    input = { x: 0, y: 0 };
    remoteInput = { x: 0, y: 0 };
  }

  function startGame() {
    lobbyEl.classList.add('hidden');
    gameEl.classList.remove('hidden');
    resize();
    setupJoystick();
    resetPlayers();
    gameStarted = true;
    if (!Network.isHost) Network.send({ type: 'sync-request' });
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function showWinner() {
    overlayMsg.innerHTML = '';
    const h2 = document.createElement('h2');
    h2.textContent = winner === myPlayer ? 'ПОБЕДА!' : 'ПОРАЖЕНИЕ';
    const p = document.createElement('p');
    p.textContent = winner === 0 ? 'Красный выжил' : 'Синий выжил';
    const btn = document.createElement('button');
    btn.className = 'btn primary';
    btn.textContent = 'Ещё раз';
    btn.onclick = () => {
      overlayMsg.classList.add('hidden');
      resetPlayers();
      if (Network.isHost) sendFullState();
      else Network.send({ type: 'sync-request' });
    };
    overlayMsg.appendChild(h2);
    overlayMsg.appendChild(p);
    overlayMsg.appendChild(btn);
    overlayMsg.classList.remove('hidden');
  }

  let inputSendAcc = 0;
  function loop(ts) {
    if (!gameStarted) return;
    const dt = Math.min(40, ts - lastTime);
    lastTime = ts;

    updateKeyboardInput();

    // send input ~20 times/sec
    inputSendAcc += dt;
    if (inputSendAcc > 50) {
      sendInput();
      inputSendAcc = 0;
    }

    const steps = Math.max(1, Math.round(dt / 16));
    for (let i = 0; i < steps; i++) stepPhysics(16);

    if (Network.isHost && isConnected && ts - lastSync > 50) {
      sendFullState();
      lastSync = ts;
    }

    draw();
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

  roomInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') btnJoin.click();
  });
})();
