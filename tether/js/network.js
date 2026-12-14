// Simple PeerJS networking for 1v1
const Network = (() => {
  const PREFIX = 'tether-';
  let peer = null;
  let conn = null;
  let isHost = false;
  let myId = null;
  let roomCode = null;

  const handlers = {
    onOpen: null,
    onConnected: null,   // when peer connection is ready
    onData: null,
    onDisconnected: null,
    onError: null
  };

  function generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }

  function createPeer(id) {
    return new Promise((resolve, reject) => {
      const p = new Peer(id, {
        debug: 1,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:global.stun.twilio.com:3478' }
          ]
        }
      });

      p.on('open', (id) => {
        myId = id;
        resolve(p);
      });

      p.on('error', (err) => {
        console.error('Peer error', err);
        if (err.type === 'unavailable-id') {
          reject(new Error('unavailable-id'));
        } else {
          reject(err);
        }
      });
    });
  }

  async function host() {
    isHost = true;
    let attempts = 0;
    while (attempts < 6) {
      roomCode = generateCode();
      try {
        peer = await createPeer(PREFIX + roomCode);
        break;
      } catch (e) {
        if (e.message === 'unavailable-id') {
          attempts++;
          continue;
        }
        throw e;
      }
    }
    if (!peer) throw new Error('Не удалось создать комнату');

    peer.on('connection', (c) => {
      if (conn) {
        c.close();
        return;
      }
      setupConnection(c);
    });

    peer.on('disconnected', () => {
      if (handlers.onDisconnected) handlers.onDisconnected();
    });

    if (handlers.onOpen) handlers.onOpen(roomCode);
    return roomCode;
  }

  async function join(code) {
    isHost = false;
    roomCode = code.toUpperCase().trim();
    peer = await createPeer(); // random id

    return new Promise((resolve, reject) => {
      const c = peer.connect(PREFIX + roomCode, { reliable: true });
      
      const timeout = setTimeout(() => {
        reject(new Error('Таймаут подключения. Проверь код.'));
      }, 12000);

      c.on('open', () => {
        clearTimeout(timeout);
        setupConnection(c);
        resolve();
      });

      c.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });

      peer.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });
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
    conn.on('error', (err) => {
      console.error('Conn error', err);
    });

    if (handlers.onConnected) handlers.onConnected(isHost);
  }

  function send(data) {
    if (conn && conn.open) {
      conn.send(data);
    }
  }

  function destroy() {
    if (conn) {
      try { conn.close(); } catch(e) {}
      conn = null;
    }
    if (peer) {
      try { peer.destroy(); } catch(e) {}
      peer = null;
    }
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
