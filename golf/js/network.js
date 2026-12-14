// Socket.IO relay network. The server relays packets; the host still simulates the game.
const Network = (() => {
  const GAME = window.GAME_ID || 'golf';
  let socket = null;
  let isHost = false;
  let roomCode = null;
  let connectedToPlayer = false;
  let intentionalClose = false;

  const handlers = {
    onOpen: null,
    onConnected: null,
    onData: null,
    onDisconnected: null,
    onError: null
  };

  function serverUrl() {
    const url = String(window.GAME_SERVER_URL || '').trim().replace(/\/$/, '');
    if (!url || url.includes('YOUR-CLOUDFLARE-URL')) {
      throw new Error('Не указан адрес игрового сервера. Заполни SERVER_URL в server-config.js и опубликуй сайт заново.');
    }
    return url;
  }

  function ensureSocket() {
    if (typeof window.io !== 'function') {
      throw new Error('Не загрузился Socket.IO. Проверь интернет или блокировщик скриптов.');
    }
    if (socket) return socket;

    intentionalClose = false;
    socket = window.io(serverUrl(), {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 8,
      reconnectionDelay: 1000,
      timeout: 12000
    });

    socket.on('game-data', (data) => {
      if (handlers.onData) handlers.onData(data);
    });

    socket.on('player-joined', () => {
      if (isHost && !connectedToPlayer) {
        connectedToPlayer = true;
        if (handlers.onConnected) handlers.onConnected(true);
      }
    });

    socket.on('player-left', () => {
      connectedToPlayer = false;
      if (handlers.onDisconnected) handlers.onDisconnected();
    });

    socket.on('room-ended', () => {
      connectedToPlayer = false;
      roomCode = null;
      if (handlers.onDisconnected) handlers.onDisconnected();
    });

    socket.on('connect_error', (err) => {
      console.error('[Network] Socket.IO connect_error:', err);
      if (handlers.onError) handlers.onError(err);
    });

    socket.on('disconnect', (reason) => {
      if (!intentionalClose && connectedToPlayer) {
        connectedToPlayer = false;
        if (handlers.onDisconnected) handlers.onDisconnected();
      }
      console.warn('[Network] disconnected:', reason);
    });

    return socket;
  }

  function waitForConnect(s, timeoutMs = 15000) {
    if (s.connected) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        s.off('connect', onConnect);
        s.off('connect_error', onError);
        fn(value);
      };
      const onConnect = () => finish(resolve);
      const onError = (err) => finish(reject, new Error('Не удалось связаться с игровым сервером: ' + (err.message || 'ошибка подключения')));
      const timer = setTimeout(() => finish(reject, new Error('Таймаут подключения к серверу. Проверь, запущен ли Node.js и Cloudflare Tunnel.')), timeoutMs);
      s.once('connect', onConnect);
      s.once('connect_error', onError);
    });
  }

  function request(s, event, payload) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Сервер не ответил. Попробуй ещё раз.')), 10000);
      s.emit(event, payload, (result) => {
        clearTimeout(timer);
        if (!result || !result.ok) reject(new Error((result && result.error) || 'Ошибка игрового сервера.'));
        else resolve(result);
      });
    });
  }

  async function host() {
    isHost = true;
    connectedToPlayer = false;
    const s = ensureSocket();
    await waitForConnect(s);
    const result = await request(s, 'create-room', { game: GAME });
    roomCode = result.code;
    if (handlers.onOpen) handlers.onOpen(roomCode);
    return roomCode;
  }

  async function join(code) {
    isHost = false;
    connectedToPlayer = false;
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(cleanCode)) {
      throw new Error('Введи шестизначный код комнаты.');
    }
    const s = ensureSocket();
    await waitForConnect(s);
    const result = await request(s, 'join-room', { game: GAME, code: cleanCode });
    roomCode = result.code;
    connectedToPlayer = true;
    if (handlers.onConnected) handlers.onConnected(false);
  }

  function send(data) {
    if (socket && socket.connected && roomCode) socket.emit('game-data', data);
  }

  function destroy() {
    intentionalClose = true;
    if (socket) {
      try { socket.emit('leave-room'); } catch (e) {}
      try { socket.disconnect(); } catch (e) {}
      socket = null;
    }
    isHost = false;
    roomCode = null;
    connectedToPlayer = false;
  }

  return {
    host, join, send, destroy,
    get isHost() { return isHost; },
    get roomCode() { return roomCode; },
    setHandler(name, fn) { if (Object.prototype.hasOwnProperty.call(handlers, name)) handlers[name] = fn; }
  };
})();
