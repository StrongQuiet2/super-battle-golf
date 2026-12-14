// PeerJS networking for 1v1 — stable + retry
const Network = (() => {
  const PREFIX = 'tether-';
  let peer = null;
  let conn = null;
  let isHost = false;
  let myId = null;
  let roomCode = null;

  const handlers = {
    onOpen: null,
    onConnected: null,
    onData: null,
    onDisconnected: null,
    onError: null
  };

  function generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  function peerOptions() {
    return {
      host: '0.peerjs.com',
      port: 443,
      path: '/',
      secure: true,
      debug: 1,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' },
          { urls: 'stun:global.stun.twilio.com:3478' }
        ]
      }
    };
  }

  function createPeer(id) {
    return new Promise((resolve, reject) => {
      const p = id ? new Peer(id, peerOptions()) : new Peer(peerOptions());
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try { p.destroy(); } catch (e) {}
        reject(new Error('Таймаут сервера PeerJS. Попробуй ещё раз через 10 секунд.'));
      }, 18000);

      p.on('open', (openId) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        myId = openId;
        resolve(p);
      });

      p.on('error', (err) => {
        console.error('Peer error', err);
        if (settled) return;
        if (err.type === 'unavailable-id') {
          settled = true;
          clearTimeout(timer);
          reject(new Error('unavailable-id'));
        } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
          settled = true;
          clearTimeout(timer);
          reject(new Error('Нет связи с сервером PeerJS. Обнови страницу и попробуй снова.'));
        }
      });

      p.on('disconnected', () => {
        console.warn('Signaling disconnected, reconnecting...');
        setTimeout(() => {
          try { if (p && !p.destroyed) p.reconnect(); } catch (e) {}
        }, 1000);
      });
    });
  }

  async function host() {
    isHost = true;
    let attempts = 0;
    while (attempts < 8) {
      roomCode = generateCode();
      try {
        peer = await createPeer(PREFIX + roomCode);
        break;
      } catch (e) {
        if (e.message === 'unavailable-id') { attempts++; continue; }
        throw e;
      }
    }
    if (!peer) throw new Error('Не удалось создать комнату');

    peer.on('connection', (c) => {
      if (conn && conn.open) {
        c.close();
        return;
      }
      setupConnection(c);
    });

    if (handlers.onOpen) handlers.onOpen(roomCode);
    return roomCode;
  }

  function tryConnect(targetId, attempt) {
    return new Promise((resolve, reject) => {
      const c = peer.connect(targetId, { reliable: true });
      let done = false;

      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        try { c.close(); } catch (e) {}
        reject(new Error('timeout'));
      }, 8000);

      c.on('open', () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(c);
      });

      c.on('error', (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  async function join(code) {
    isHost = false;
    roomCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (roomCode.length < 4) throw new Error('Слишком короткий код');

    peer = await createPeer(); // guest random id
    const targetId = PREFIX + roomCode;

    // несколько попыток подключения
    let lastErr = null;
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        const c = await tryConnect(targetId, attempt);
        setupConnection(c);
        return;
      } catch (err) {
        lastErr = err;
        console.warn('Join attempt', attempt, 'failed', err);
        await new Promise(r => setTimeout(r, 1200 * attempt));
      }
    }
    throw new Error('Не удалось подключиться. Попроси друга создать новую комнату и сразу вводи код.');
  }

  function setupConnection(c) {
    conn = c;
    conn.on('data', (data) => {
      if (handlers.onData) handlers.onData(data);
    });
    conn.on('close', () => {
      conn = null;
      if (handlers.onDisconnected) handlers.onDisconnected();
    });
    conn.on('error', (err) => console.error('Conn error', err));

    if (handlers.onConnected) handlers.onConnected(isHost);
  }

  function send(data) {
    if (conn && conn.open) {
      try { conn.send(data); } catch (e) { console.warn('send failed', e); }
    }
  }

  function destroy() {
    if (conn) { try { conn.close(); } catch (e) {} conn = null; }
    if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
    isHost = false;
    roomCode = null;
  }

  return {
    host,
    join,
    send,
    destroy,
    get isHost() { return isHost; },
    get roomCode() { return roomCode; },
    setHandler(name, fn) { handlers[name] = fn; }
  };
})();
