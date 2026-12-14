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
  const BALL_R = 11;
  const HOLE_R = 16;
  const FRICTION = 0.985;
  const MIN_SPEED = 0.09;
  const MAX_POWER = 17;
  const BOUNCE = 0.78;

  // Level
  const level = {
    walls: [
      { x: 0, y: 0, w: 800, h: 18 },
      { x: 0, y: 582, w: 800, h: 18 },
      { x: 0, y: 0, w: 18, h: 600 },
      { x: 782, y: 0, w: 18, h: 600 },
      { x: 180, y: 140, w: 18, h: 160 },
      { x: 180, y: 140, w: 120, h: 18 },
      { x: 500, y: 300, w: 18, h: 180 },
      { x: 380, y: 300, w: 140, h: 18 },
      { x: 320, y: 80, w: 18, h: 100 },
      { x: 600, y: 80, w: 100, h: 18 },
      { x: 100, y: 420, w: 140, h: 18 },
      { x: 650, y: 420, w: 18, h: 120 },
    ],
    hole: { x: 680, y: 200 },
    tee1: { x: 90, y: 300 },
    tee2: { x: 90, y: 360 },
    sand: [
      { x: 280, y: 400, w: 90, h: 70 },
      { x: 520, y: 120, w: 70, h: 60 },
    ]
  };

  // ========== STATE ==========
  let scale = 1;
  let balls = [
    { x: 0, y: 0, vx: 0, vy: 0, r: BALL_R, color: '#ff5252', strokes: 0, inHole: false, id: 0 },
    { x: 0, y: 0, vx: 0, vy: 0, r: BALL_R, color: '#40c4ff', strokes: 0, inHole: false, id: 1 }
  ];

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

  // ========== RESIZE ==========
  function resize() {
    const rect = gameEl.getBoundingClientRect();
    const ratio = 800 / 600;
    let cw = rect.width;
    let ch = rect.height;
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
  function isMoving(b) {
    return !b.inHole && Math.hypot(b.vx, b.vy) > MIN_SPEED;
  }

  function anyMoving() {
    return balls.some(isMoving);
  }

  function applyFriction(b) {
    if (b.inHole) return;
    let fr = FRICTION;
    for (const s of level.sand) {
      if (b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + s.h) {
        fr = 0.935;
        break;
      }
    }
    b.vx *= fr;
    b.vy *= fr;
    if (Math.hypot(b.vx, b.vy) < MIN_SPEED) {
      b.vx = 0;
      b.vy = 0;
    }
  }

  function collideWalls(b) {
    for (const w of level.walls) {
      const nearestX = Math.max(w.x, Math.min(b.x, w.x + w.w));
      const nearestY = Math.max(w.y, Math.min(b.y, w.y + w.h));
      const dx = b.x - nearestX;
      const dy = b.y - nearestY;
      const dist = Math.hypot(dx, dy);

      if (dist < b.r) {
        if (dist === 0) {
          b.x += (Math.random() - 0.5);
          b.y += (Math.random() - 0.5);
          continue;
        }
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = b.r - dist;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const dot = b.vx * nx + b.vy * ny;
        b.vx = (b.vx - 2 * dot * nx) * BOUNCE;
        b.vy = (b.vy - 2 * dot * ny) * BOUNCE;
      }
    }
  }

  function collideBalls() {
    const a = balls[0], b = balls[1];
    if (a.inHole || b.inHole) return;

    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minDist = a.r + b.r;

    if (dist < minDist && dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) * 0.5;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const dvx = a.vx - b.vx;
      const dvy = a.vy - b.vy;
      const velAlong = dvx * nx + dvy * ny;
      if (velAlong > 0) return;

      const impulse = -(1 + 0.88) * velAlong / 2;
      a.vx += impulse * nx;
      a.vy += impulse * ny;
      b.vx -= impulse * nx;
      b.vy -= impulse * ny;
    }
  }

  function checkHole(b) {
    if (b.inHole) return false;
    const dx = b.x - level.hole.x;
    const dy = b.y - level.hole.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(b.vx, b.vy);

    if (dist < HOLE_R - 3 && speed < 3.2) {
      b.inHole = true;
      b.vx = 0;
      b.vy = 0;
      b.x = level.hole.x;
      b.y = level.hole.y;
      return true;
    }
    if (dist < HOLE_R + 8 && speed < 4.5) {
      b.vx += (level.hole.x - b.x) * 0.035;
      b.vy += (level.hole.y - b.y) * 0.035;
    }
    return false;
  }

  function stepPhysics() {
    for (const b of balls) {
      if (b.inHole) continue;
      b.x += b.vx;
      b.y += b.vy;
      applyFriction(b);
      collideWalls(b);
    }
    collideBalls();
    for (const b of balls) checkHole(b);
  }

  // ========== RENDER ==========
  function shadeColor(color, percent) {
    const num = parseInt(color.slice(1), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.min(255, Math.max(0, (num >> 16) + amt));
    const G = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amt));
    const B = Math.min(255, Math.max(0, (num & 0xff) + amt));
    return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
  }

  function draw() {
    // grass
    ctx.fillStyle = '#1b5e20';
    ctx.fillRect(0, 0, 800, 600);

    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < 600; y += 36) {
      for (let x = 0; x < 800; x += 36) {
        if ((x / 36 + y / 36) % 2 === 0) ctx.fillRect(x, y, 18, 18);
      }
    }

    // sand
    ctx.fillStyle = '#c4a35a';
    for (const s of level.sand) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(s.x, s.y, s.w, s.h, 10);
      else ctx.rect(s.x, s.y, s.w, s.h);
      ctx.fill();
    }

    // walls
    ctx.fillStyle = '#2e7d32';
    for (const w of level.walls) {
      ctx.fillRect(w.x, w.y, w.w, w.h);
    }
    ctx.strokeStyle = '#1b5e20';
    ctx.lineWidth = 2;
    for (const w of level.walls) {
      ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
    }

    // hole
    ctx.beginPath();
    ctx.arc(level.hole.x, level.hole.y, HOLE_R + 2, 0, Math.PI * 2);
    ctx.fillStyle = '#0a1f0a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(level.hole.x, level.hole.y, HOLE_R - 2, 0, Math.PI * 2);
    ctx.fillStyle = '#000';
    ctx.fill();

    // flag
    ctx.strokeStyle = '#f5f5f5';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(level.hole.x, level.hole.y - HOLE_R);
    ctx.lineTo(level.hole.x, level.hole.y - HOLE_R - 38);
    ctx.stroke();
    ctx.fillStyle = '#ff1744';
    ctx.beginPath();
    ctx.moveTo(level.hole.x, level.hole.y - HOLE_R - 38);
    ctx.lineTo(level.hole.x + 20, level.hole.y - HOLE_R - 29);
    ctx.lineTo(level.hole.x, level.hole.y - HOLE_R - 20);
    ctx.closePath();
    ctx.fill();

    // balls
    for (const b of balls) {
      if (b.inHole) continue;
      ctx.beginPath();
      ctx.arc(b.x + 2.5, b.y + 3, b.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      const g = ctx.createRadialGradient(b.x - 4, b.y - 4, 1, b.x, b.y, b.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, b.color);
      g.addColorStop(1, shadeColor(b.color, -45));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // aim arrow
    if (aiming && aimStart && aimCurrent && !gameOver) {
      const b = balls[myPlayer];
      if (!b.inHole && !isMoving(b)) {
        const dx = aimStart.x - aimCurrent.x;
        const dy = aimStart.y - aimCurrent.y;
        const rawLen = Math.hypot(dx, dy);
        const len = Math.min(rawLen, 145);
        const ang = Math.atan2(dy, dx);
        const power = len / 145;

        ctx.strokeStyle = `rgba(255,255,255,${0.35 + power * 0.55})`;
        ctx.lineWidth = 3 + power * 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + Math.cos(ang) * len, b.y + Math.sin(ang) * len);
        ctx.stroke();

        const hx = b.x + Math.cos(ang) * len;
        const hy = b.y + Math.sin(ang) * len;
        ctx.fillStyle = '#76ff03';
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx - Math.cos(ang - 0.42) * 15, hy - Math.sin(ang - 0.42) * 15);
        ctx.lineTo(hx - Math.cos(ang + 0.42) * 15, hy - Math.sin(ang + 0.42) * 15);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px system-ui,sans-serif';
        ctx.fillText(Math.round(power * 100) + '%', b.x + 18, b.y - 18);
      }
    }
  }

  // ========== INPUT ==========
  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) / scale,
      y: (clientY - rect.top) / scale
    };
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
    if (Math.hypot(pos.x - b.x, pos.y - b.y) < 55) {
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
    if (len < 14) {
      aimStart = aimCurrent = null;
      return;
    }

    const power = Math.min(len / 145, 1) * MAX_POWER;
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
    b.vx = vx;
    b.vy = vy;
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
    lobbyStatus.textContent = 'Ждём друга... Отправь ему этот код';
    btnCreate.disabled = true;
  });

  Network.setHandler('onConnected', (host) => {
    isConnected = true;
    myPlayer = host ? 0 : 1;
    statusText.textContent = host ? 'Ты хост (красный)' : 'Ты гость (синий)';
    startGame();
  });

  Network.setHandler('onData', (data) => {
    if (!data || !data.type) return;

    if (data.type === 'shoot') {
      doShoot(data.player, data.vx, data.vy);
    }
    else if (data.type === 'state' && !Network.isHost) {
      if (data.balls) {
        for (let i = 0; i < 2; i++) {
          const src = data.balls[i];
          balls[i].x = src.x;
          balls[i].y = src.y;
          balls[i].vx = src.vx;
          balls[i].vy = src.vy;
          balls[i].inHole = src.inHole;
          balls[i].strokes = src.strokes;
        }
        currentTurn = data.turn;
        if (data.gameOver && !gameOver) {
          gameOver = true;
          winner = data.winner;
          showWinner();
        }
        updateHUD();
      }
    }
    else if (data.type === 'sync-request' && Network.isHost) {
      sendFullState();
    }
    else if (data.type === 'restart' && Network.isHost) {
      // ignore, host controls restart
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
        x: +b.x.toFixed(2),
        y: +b.y.toFixed(2),
        vx: +b.vx.toFixed(3),
        vy: +b.vy.toFixed(3),
        inHole: b.inHole,
        strokes: b.strokes
      })),
      turn: currentTurn,
      gameOver,
      winner
    });
  }

  // ========== FLOW ==========
  function resetBalls() {
    balls[0].x = level.tee1.x;
    balls[0].y = level.tee1.y;
    balls[0].vx = 0; balls[0].vy = 0;
    balls[0].strokes = 0; balls[0].inHole = false;

    balls[1].x = level.tee2.x;
    balls[1].y = level.tee2.y;
    balls[1].vx = 0; balls[1].vy = 0;
    balls[1].strokes = 0; balls[1].inHole = false;

    currentTurn = 0;
    gameOver = false;
    winner = -1;
    prevAnyMoving = false;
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
    if (anyMoving()) {
      turnText.textContent = 'Мяч летит...';
    } else if (currentTurn === myPlayer) {
      turnText.textContent = 'Твой ход!';
    } else {
      turnText.textContent = 'Ход соперника';
    }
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
    btn.textContent = 'Ещё раз';
    btn.onclick = () => {
      overlayMsg.classList.add('hidden');
      resetBalls();
      updateHUD();
      if (Network.isHost) sendFullState();
      else Network.send({ type: 'sync-request' });
    };
    overlayMsg.appendChild(h2);
    overlayMsg.appendChild(p);
    overlayMsg.appendChild(btn);
    overlayMsg.classList.remove('hidden');
  }

  function manageTurns() {
    const moving = anyMoving();
    if (prevAnyMoving && !moving && !gameOver) {
      // ball(s) just stopped → pass turn to the other player if possible
      let next = 1 - currentTurn;
      if (balls[next].inHole) {
        // other already finished, keep or give to whoever is left
        if (!balls[currentTurn].inHole) next = currentTurn;
      }
      currentTurn = next;
    }
    prevAnyMoving = moving;
  }

  function checkWin() {
    if (gameOver) return;
    if (balls[0].inHole && balls[1].inHole) {
      gameOver = true;
      winner = balls[0].strokes <= balls[1].strokes ? 0 : 1;
      showWinner();
      if (Network.isHost) sendFullState();
    } else if (balls[0].inHole) {
      // red finished first
      gameOver = true;
      winner = 0;
      showWinner();
      if (Network.isHost) sendFullState();
    } else if (balls[1].inHole) {
      gameOver = true;
      winner = 1;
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

  // ========== LOBBY BUTTONS ==========
  btnCreate.addEventListener('click', async () => {
    lobbyStatus.textContent = 'Создаём комнату...';
    btnCreate.disabled = true;
    btnJoin.disabled = true;
    try {
      await Network.host();
    } catch (err) {
      lobbyStatus.textContent = 'Ошибка: ' + (err.message || err);
      btnCreate.disabled = false;
      btnJoin.disabled = false;
    }
  });

  btnJoin.addEventListener('click', async () => {
    const code = roomInput.value.trim().toUpperCase();
    if (code.length < 4) {
      lobbyStatus.textContent = 'Введи код комнаты (5 символов)';
      return;
    }
    lobbyStatus.textContent = 'Подключаемся...';
    btnCreate.disabled = true;
    btnJoin.disabled = true;
    try {
      await Network.join(code);
    } catch (err) {
      lobbyStatus.textContent = 'Не удалось подключиться. Проверь код.';
      btnCreate.disabled = false;
      btnJoin.disabled = false;
    }
  });

  roomInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') btnJoin.click();
  });

  // allow local testing without network (solo mode for debug)
  // not exposed in UI
})();
