// More reliable PeerJS: no custom IDs (custom IDs often fail on free cloud)
const Network = (() => {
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

  function createPeer() {
    return new Promise((resolve, reject) => {
      const p = new Peer(peerOptions());
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try { p.destroy(); } catch (e) {}
        reject(new Error('Таймаут сервера. Обнови страницу и попробуй снова.'));
      }, 20000);

      p.on('open', (id) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        myId = id;
        resolve(p);
      });

      p.on('error', (err) => {
        console.error('Peer error', err);
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new Error('Ошибка PeerJS: ' + (err.type || err.message || 'unknown')));
      });

      p.on('disconnected', () => {
        console.warn('disconnected, reconnecting...');
        setTimeout(() => {
          try { if (p && !p.destroyed) p.reconnect(); } catch (e) {}
        }, 800);
      });
    });
  }

  async function host() {
    isHost = true;
    peer = await createPeer();
    roomCode = myId; // full peer id — more reliable than short custom ids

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

  async function join(code) {
    isHost = false;
    roomCode = String(code || '').trim();
    if (!roomCode || roomCode.length < 5) {
      throw new Error('Вставь полный код комнаты (скопируй у друга)');
    }

    peer = await createPeer();

    return new Promise((resolve, reject) => {
      const c = peer.connect(roomCode, { reliable: true });
      let done = false;

      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        reject(new Error('Не удалось подключиться. Убедись, что друг не закрыл вкладку и код скопирован полностью.'));
      }, 18000);

      c.on('open', () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        setupConnection(c);
        resolve();
      });

      c.on('error', (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(new Error('Ошибка подключения. Попроси друга создать комнату заново.'));
      });

      peer.on('error', (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function setupConnection(c) {
    // The host's "connection" event can fire before the data channel is ready.
    // Start the game only after the connection is actually open on both peers.
    conn = c;
    let announced = false;

    const announceConnected = () => {
      if (announced || !c.open) return;
      announced = true;
      if (handlers.onConnected) handlers.onConnected(isHost);
    };

    c.on('open', announceConnected);
    c.on('data', (data) => {
      if (handlers.onData) handlers.onData(data);
    });
    c.on('close', () => {
      if (conn === c) conn = null;
      if (handlers.onDisconnected) handlers.onDisconnected();
    });
    c.on('error', (err) => console.error('Conn error', err));

    // On the joining side, the connection may already be open here.
    announceConnected();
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
