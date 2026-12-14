// PeerJS network layer with visible connection diagnostics.
const Network = (() => {
  let peer = null;
  let conn = null;
  let isHost = false;
  let myId = null;
  let roomCode = null;
  let connectedAnnounced = false;

  const handlers = {
    onOpen: null,
    onIncoming: null,
    onStatus: null,
    onConnected: null,
    onData: null,
    onDisconnected: null,
    onError: null
  };

  function status(message) {
    console.info('[Network]', message);
    if (handlers.onStatus) handlers.onStatus(message);
  }

  function describeError(err) {
    const type = err && err.type ? err.type : 'unknown';
    const message = err && err.message ? err.message : String(err || 'Неизвестная ошибка');
    const hints = {
      'peer-unavailable': 'Сервер не нашёл комнату хоста. Проверьте, что хост остаётся на странице комнаты.',
      'network': 'Не удалось связаться с сервером PeerJS. Возможна блокировка сети или соединения.',
      'server-error': 'Ошибка сервера PeerJS.',
      'socket-error': 'Ошибка WebSocket-соединения с PeerJS.',
      'socket-closed': 'Сервер PeerJS закрыл соединение.',
      'webrtc': 'Сигнал дошёл, но WebRTC не смог установить P2P-соединение.',
      'browser-incompatible': 'Браузер не поддерживает необходимые функции WebRTC.',
      'unavailable-id': 'ID комнаты уже занят.'
    };
    return '[' + type + '] ' + message + (hints[type] ? '. ' + hints[type] : '');
  }

  function peerOptions() {
    return {
      host: '0.peerjs.com', port: 443, path: '/', secure: true, debug: 1,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          {
            urls: [
              'turn:eu-0.turn.peerjs.com:3478',
              'turn:us-0.turn.peerjs.com:3478'
            ],
            username: 'peerjs',
            credential: 'peerjsp'
          }
        ],
        sdpSemantics: 'unified-plan'
      }
    };
  }

  function createPeer(role) {
    return new Promise((resolve, reject) => {
      status(role + ': подключаемся к серверу PeerJS...');
      const p = new Peer(peerOptions());
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try { p.destroy(); } catch (e) {}
        reject(new Error('Таймаут: сервер PeerJS не подтвердил регистрацию за 20 секунд.'));
      }, 20000);

      p.on('open', (id) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        myId = id;
        status(role + ': сервер PeerJS подключён. ID: ' + id);
        resolve(p);
      });

      p.on('error', (err) => {
        console.error('[PeerJS error]', err);
        const detail = describeError(err);
        status(role + ': ' + detail);
        if (handlers.onError) handlers.onError(err);
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(detail));
        }
      });

      p.on('disconnected', () => {
        status(role + ': потеряно соединение с сервером PeerJS; пробуем восстановить...');
        setTimeout(() => {
          try { if (p && !p.destroyed) p.reconnect(); } catch (e) {}
        }, 800);
      });
    });
  }

  async function host() {
    isHost = true;
    connectedAnnounced = false;
    peer = await createPeer('Хост');
    roomCode = myId;

    peer.on('connection', (c) => {
      status('Хост: запрос друга ДОШЁЛ до этой страницы. Проверяем WebRTC...');
      if (handlers.onIncoming) handlers.onIncoming(c.peer);
      if (conn && conn.open) {
        c.close();
        return;
      }
      setupConnection(c);
    });

    status('Хост: комната зарегистрирована, ожидаем запрос друга.');
    if (handlers.onOpen) handlers.onOpen(roomCode);
    return roomCode;
  }

  async function join(code) {
    isHost = false;
    connectedAnnounced = false;
    roomCode = String(code || '').trim();
    if (!roomCode || roomCode.length < 5) throw new Error('Вставь полный код комнаты.');

    peer = await createPeer('Гость');
    status('Гость: отправляем запрос хосту...');

    return new Promise((resolve, reject) => {
      let done = false;
      const finishError = (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(new Error(describeError(err)));
      };

      // Attach before peer.connect so early PeerServer errors cannot be missed.
      peer.on('error', finishError);
      const c = peer.connect(roomCode, { reliable: true });
      status('Гость: запрос отправлен. Ждём ответ хоста и WebRTC...');
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        const detail = 'Таймаут: за 18 секунд канал не открылся. Хост должен сообщить, увидел ли он входящий запрос.';
        status('Гость: ' + detail);
        reject(new Error(detail));
      }, 18000);

      c.on('open', () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        status('Гость: P2P-соединение установлено.');
        setupConnection(c);
        resolve();
      });

      c.on('error', (err) => {
        console.error('[DataConnection error]', err);
        status('Гость: ошибка канала: ' + describeError(err));
        finishError(err);
      });
      c.on('close', () => {
        if (!done) finishError(new Error('Канал закрылся до открытия'));
      });
    });
  }

  function setupConnection(c) {
    conn = c;
    conn.on('data', (data) => { if (handlers.onData) handlers.onData(data); });
    conn.on('close', () => {
      conn = null;
      status('Соединение с соперником закрыто.');
      if (handlers.onDisconnected) handlers.onDisconnected();
    });
    conn.on('error', (err) => {
      console.error('[DataConnection error]', err);
      status('Ошибка канала: ' + describeError(err));
    });
    const announce = () => {
      if (connectedAnnounced) return;
      connectedAnnounced = true;
      status('Игроки соединены. Запускаем игру...');
      if (handlers.onConnected) handlers.onConnected(isHost);
    };
    conn.on('open', announce);
    if (conn.open) announce();
  }

  function send(data) {
    if (conn && conn.open) {
      try { conn.send(data); } catch (e) { console.warn('send failed', e); }
    }
  }

  function destroy() {
    if (conn) { try { conn.close(); } catch (e) {} conn = null; }
    if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
    isHost = false; roomCode = null; connectedAnnounced = false;
  }

  return {
    host, join, send, destroy,
    get isHost() { return isHost; },
    get roomCode() { return roomCode; },
    setHandler(name, fn) { handlers[name] = fn; }
  };
})();
