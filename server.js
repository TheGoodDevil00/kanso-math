'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const PUBLIC_FILES = new Set([
  '/index.html',
  '/styles.css',
  '/app.js',
  '/tips.js',
  '/wordle.html',
  '/wordle.css',
  '/wordle.js',
  '/wordle-dict.json',
  '/icon.svg',
  '/manifest.webmanifest',
  '/sw.js'
]);

// ==================== WORDLE DICTIONARY ====================
let WORDLE_ANSWERS = [];
let WORDLE_VALID = new Set();

try {
  const rawDict = fs.readFileSync(path.join(ROOT, 'wordle-dict.json'), 'utf8');
  const parsedDict = JSON.parse(rawDict);
  WORDLE_ANSWERS = parsedDict.answers ? parsedDict.answers.split(' ') : [];
  const allowed = parsedDict.allowed ? parsedDict.allowed.split(' ') : [];
  WORDLE_VALID = new Set([...WORDLE_ANSWERS, ...allowed]);
} catch (err) {
  console.error('Failed to load wordle-dict.json:', err.message);
}

function evaluateWordleGuess(guess, target) {
  const evals = Array(5).fill('absent');
  const remaining = {};

  for (let i = 0; i < 5; i++) {
    if (guess[i] === target[i]) {
      evals[i] = 'correct';
    } else {
      remaining[target[i]] = (remaining[target[i]] || 0) + 1;
    }
  }

  for (let i = 0; i < 5; i++) {
    if (evals[i] === 'correct') continue;
    const ch = guess[i];
    if (remaining[ch] > 0) {
      evals[i] = 'present';
      remaining[ch] -= 1;
    }
  }
  return evals;
}

// ==================== SHARED ROOM HELPERS ====================
const rooms = new Map();
const wordleRooms = new Map();
const VALID_OPS = new Set(['+', '-', '*', '/']);
const ROOM_TTL_MS = 30 * 60 * 1000;
const COUNTDOWN_MS = 2600;

function generateRoomCode(mapRef) {
  for (let i = 0; i < 100; i++) {
    const code = String(crypto.randomInt(1000, 10000));
    if (!mapRef.has(code)) return code;
  }
  return null;
}

function sanitizeName(name, fallback) {
  const cleaned = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned || fallback;
}

function sanitizeOps(ops) {
  if (!Array.isArray(ops)) return ['+', '-', '*', '/'];
  const filtered = [...new Set(ops.filter((op) => VALID_OPS.has(op)))];
  return filtered.length ? filtered : ['+'];
}

function sanitizeFormat(format) {
  if (format === 'sprint15' || format === 'blitz30' || format === 'blitz60') {
    return format;
  }
  return 'sprint15';
}

function sanitizeDigits(digits) {
  const n = Number(digits);
  return [1, 2, 3, 4].includes(n) ? n : 2;
}

function formatDurationMs(format) {
  if (format === 'blitz30') return 30000;
  if (format === 'blitz60') return 60000;
  return 0;
}

function clearRoomTimers(room) {
  if (room.countdownTimer) {
    clearTimeout(room.countdownTimer);
    room.countdownTimer = null;
  }
  if (room.endTimer) {
    clearTimeout(room.endTimer);
    room.endTimer = null;
  }
}

// ==================== ARITHMETIC PVP ROOMS ====================
function createEmptyPlayer(id, name, isHost) {
  return {
    id,
    name,
    isHost,
    connected: true,
    solved: 0,
    firstTrySolved: 0,
    attempted: 0,
    streak: 0,
    bestStreak: 0,
    avgMs: 0,
    finished: false,
    rematchReady: false
  };
}

function publicRoomState(room) {
  return {
    code: room.code,
    status: room.status,
    config: room.config,
    seed: room.seed,
    countdownEndsAt: room.countdownEndsAt,
    startedAt: room.startedAt,
    endsAt: room.endsAt,
    winnerId: room.winnerId,
    winReason: room.winReason,
    serverNow: Date.now(),
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      connected: p.connected,
      solved: p.solved,
      firstTrySolved: p.firstTrySolved,
      attempted: p.attempted,
      streak: p.streak,
      bestStreak: p.bestStreak,
      avgMs: p.avgMs,
      finished: p.finished,
      rematchReady: p.rematchReady
    }))
  };
}

function broadcastRoom(room) {
  const payload = `event: room\ndata: ${JSON.stringify(publicRoomState(room))}\n\n`;
  for (const clientRes of room.clients) {
    try {
      clientRes.write(payload);
    } catch (_) {}
  }
}

function finalizeMatch(room, forcedWinnerId = null, reason = 'completed') {
  if (room.status === 'finished') return;
  clearRoomTimers(room);
  room.status = 'finished';
  room.updatedAt = Date.now();

  if (forcedWinnerId) {
    room.winnerId = forcedWinnerId;
    room.winReason = reason;
    broadcastRoom(room);
    return;
  }

  const [p1, p2] = room.players;
  if (!p1 || !p2) {
    room.winnerId = p1 ? p1.id : null;
    room.winReason = 'opponent_left';
    broadcastRoom(room);
    return;
  }

  if (p1.solved !== p2.solved) {
    room.winnerId = p1.solved > p2.solved ? p1.id : p2.id;
    room.winReason = 'score';
  } else {
    const acc1 = p1.attempted > 0 ? p1.firstTrySolved / p1.attempted : 0;
    const acc2 = p2.attempted > 0 ? p2.firstTrySolved / p2.attempted : 0;
    if (Math.abs(acc1 - acc2) > 0.001) {
      room.winnerId = acc1 > acc2 ? p1.id : p2.id;
      room.winReason = 'accuracy';
    } else if (p1.avgMs !== p2.avgMs && p1.avgMs > 0 && p2.avgMs > 0) {
      room.winnerId = p1.avgMs < p2.avgMs ? p1.id : p2.id;
      room.winReason = 'speed';
    } else {
      room.winnerId = null;
      room.winReason = 'tie';
    }
  }
  broadcastRoom(room);
}

function beginCountdown(room) {
  clearRoomTimers(room);
  room.seed = crypto.randomInt(1, 2147483647);
  room.status = 'countdown';
  room.winnerId = null;
  room.winReason = null;
  room.startedAt = null;
  room.endsAt = null;
  room.updatedAt = Date.now();

  room.players.forEach((p) => {
    p.solved = 0;
    p.firstTrySolved = 0;
    p.attempted = 0;
    p.streak = 0;
    p.bestStreak = 0;
    p.avgMs = 0;
    p.finished = false;
    p.rematchReady = false;
  });

  const now = Date.now();
  room.countdownEndsAt = now + COUNTDOWN_MS;
  broadcastRoom(room);

  room.countdownTimer = setTimeout(() => {
    room.countdownTimer = null;
    if (!rooms.has(room.code) || room.players.length < 2) return;

    const start = Date.now();
    room.status = 'playing';
    room.startedAt = start;
    const durationMs = formatDurationMs(room.config.format);
    room.endsAt = durationMs > 0 ? start + durationMs : null;
    room.updatedAt = start;
    broadcastRoom(room);

    if (durationMs > 0) {
      room.endTimer = setTimeout(() => {
        room.endTimer = null;
        if (rooms.has(room.code) && room.status === 'playing') {
          finalizeMatch(room, null, 'time');
        }
      }, durationMs + 600);
    }
  }, COUNTDOWN_MS);
}

// ==================== WORDLE PVP ROOMS ====================
function createWordlePlayer(id, name, isHost) {
  return {
    id,
    name,
    isHost,
    connected: true,
    guesses: [], // { word, evals }
    solved: false,
    finished: false,
    elapsedMs: 0,
    rematchReady: false
  };
}

function publicWordleRoomState(room, viewerPlayerId = null) {
  const isFinished = room.status === 'finished';
  return {
    code: room.code,
    status: room.status, // 'waiting' | 'countdown' | 'playing' | 'finished'
    countdownEndsAt: room.countdownEndsAt,
    startedAt: room.startedAt,
    winnerId: room.winnerId,
    winReason: room.winReason,
    secretWord: isFinished ? room.secretWord : null,
    serverNow: Date.now(),
    players: room.players.map((p) => {
      const showWords = isFinished || (viewerPlayerId && p.id === viewerPlayerId);
      return {
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        connected: p.connected,
        solved: p.solved,
        finished: p.finished,
        elapsedMs: p.elapsedMs,
        rematchReady: p.rematchReady,
        guessCount: p.guesses.length,
        evalGrid: p.guesses.map((g) => g.evals),
        guesses: showWords ? p.guesses : []
      };
    })
  };
}

function broadcastWordleRoom(room) {
  for (const client of room.clients) {
    try {
      const payload = `event: room\ndata: ${JSON.stringify(publicWordleRoomState(room, client.playerId))}\n\n`;
      client.res.write(payload);
    } catch (_) {}
  }
}

function finalizeWordleMatch(room, forcedWinnerId = null, reason = 'completed') {
  if (room.status === 'finished') return;
  clearRoomTimers(room);
  room.status = 'finished';
  room.updatedAt = Date.now();

  if (forcedWinnerId) {
    room.winnerId = forcedWinnerId;
    room.winReason = reason;
    broadcastWordleRoom(room);
    return;
  }

  const [p1, p2] = room.players;
  if (!p1 || !p2) {
    room.winnerId = p1 ? p1.id : null;
    room.winReason = 'opponent_left';
    broadcastWordleRoom(room);
    return;
  }

  if (p1.solved && !p2.solved) {
    room.winnerId = p1.id;
    room.winReason = 'solved';
  } else if (p2.solved && !p1.solved) {
    room.winnerId = p2.id;
    room.winReason = 'solved';
  } else if (p1.solved && p2.solved) {
    if (p1.guesses.length !== p2.guesses.length) {
      room.winnerId = p1.guesses.length < p2.guesses.length ? p1.id : p2.id;
      room.winReason = 'fewer_guesses';
    } else if (p1.elapsedMs !== p2.elapsedMs) {
      room.winnerId = p1.elapsedMs < p2.elapsedMs ? p1.id : p2.id;
      room.winReason = 'faster_time';
    } else {
      room.winnerId = null;
      room.winReason = 'tie';
    }
  } else {
    room.winnerId = null;
    room.winReason = 'both_missed';
  }
  broadcastWordleRoom(room);
}

function beginWordleCountdown(room) {
  clearRoomTimers(room);
  const idx = WORDLE_ANSWERS.length ? crypto.randomInt(0, WORDLE_ANSWERS.length) : 0;
  room.secretWord = WORDLE_ANSWERS[idx] || 'crane';
  room.status = 'countdown';
  room.winnerId = null;
  room.winReason = null;
  room.startedAt = null;
  room.updatedAt = Date.now();

  room.players.forEach((p) => {
    p.guesses = [];
    p.solved = false;
    p.finished = false;
    p.elapsedMs = 0;
    p.rematchReady = false;
  });

  room.countdownEndsAt = Date.now() + COUNTDOWN_MS;
  broadcastWordleRoom(room);

  room.countdownTimer = setTimeout(() => {
    room.countdownTimer = null;
    if (!wordleRooms.has(room.code) || room.players.length < 2) return;
    room.status = 'playing';
    room.startedAt = Date.now();
    room.updatedAt = room.startedAt;
    broadcastWordleRoom(room);
  }, COUNTDOWN_MS);
}

// Heartbeat & GC for expired rooms
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    for (const res of room.clients) {
      try {
        res.write(': ping\n\n');
      } catch (_) {
        room.clients.delete(res);
      }
    }
    if (room.clients.size === 0 && now - room.updatedAt > ROOM_TTL_MS) {
      clearRoomTimers(room);
      rooms.delete(code);
    }
  }

  for (const [code, room] of wordleRooms.entries()) {
    for (const client of room.clients) {
      try {
        client.res.write(': ping\n\n');
      } catch (_) {
        room.clients.delete(client);
      }
    }
    if (room.clients.size === 0 && now - room.updatedAt > ROOM_TTL_MS) {
      clearRoomTimers(room);
      wordleRooms.delete(code);
    }
  }
}, 15000).unref();

// ==================== HTTP HELPERS ====================
function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 32768) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

async function handleWordleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;

  if (req.method === 'POST' && pathname === '/api/wordle/create') {
    const body = await readJsonBody(req);
    const code = generateRoomCode(wordleRooms);
    if (!code) return sendJson(res, 503, { error: 'Rooms temporarily full. Please try again.' });

    const playerId = crypto.randomUUID();
    const room = {
      code,
      status: 'waiting',
      secretWord: null,
      countdownEndsAt: null,
      startedAt: null,
      winnerId: null,
      winReason: null,
      players: [createWordlePlayer(playerId, sanitizeName(body.name, 'Host'), true)],
      clients: new Set(),
      countdownTimer: null,
      endTimer: null,
      updatedAt: Date.now()
    };
    wordleRooms.set(code, room);
    return sendJson(res, 200, { playerId, room: publicWordleRoomState(room, playerId) });
  }

  if (req.method === 'POST' && pathname === '/api/wordle/join') {
    const body = await readJsonBody(req);
    const code = String(body.code || '').trim();
    const room = wordleRooms.get(code);
    if (!room) return sendJson(res, 404, { error: 'Room not found. Check the 4-digit code.' });
    if (room.players.length >= 2) return sendJson(res, 409, { error: 'This room already has 2 players.' });
    if (room.status !== 'waiting') return sendJson(res, 409, { error: 'This Wordle duel has already started.' });

    const playerId = crypto.randomUUID();
    room.players.push(createWordlePlayer(playerId, sanitizeName(body.name, 'Friend'), false));
    room.updatedAt = Date.now();
    broadcastWordleRoom(room);
    return sendJson(res, 200, { playerId, room: publicWordleRoomState(room, playerId) });
  }

  if (req.method === 'GET' && pathname === '/api/wordle/stream') {
    const code = String(urlObj.searchParams.get('code') || '').trim();
    const playerId = String(urlObj.searchParams.get('playerId') || '').trim();
    const room = wordleRooms.get(code);
    if (!room) return sendJson(res, 404, { error: 'Room not found.' });

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });

    const player = room.players.find((p) => p.id === playerId);
    if (player && !player.connected) {
      player.connected = true;
      broadcastWordleRoom(room);
    }

    const clientEntry = { res, playerId };
    room.clients.add(clientEntry);
    res.write(`event: room\ndata: ${JSON.stringify(publicWordleRoomState(room, playerId))}\n\n`);

    req.on('close', () => {
      room.clients.delete(clientEntry);
      if (player) {
        player.connected = false;
        room.updatedAt = Date.now();
        broadcastWordleRoom(room);
      }
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/wordle/start') {
    const body = await readJsonBody(req);
    const room = wordleRooms.get(String(body.code || '').trim());
    if (!room) return sendJson(res, 404, { error: 'Room not found.' });
    const player = room.players.find((p) => p.id === body.playerId);
    if (!player || !player.isHost) return sendJson(res, 403, { error: 'Only the host can start.' });
    if (room.players.length < 2) return sendJson(res, 400, { error: 'Waiting for your friend to join first.' });
    if (room.status !== 'waiting') return sendJson(res, 409, { error: 'Duel already starting.' });

    beginWordleCountdown(room);
    return sendJson(res, 200, { room: publicWordleRoomState(room, player.id) });
  }

  if (req.method === 'POST' && pathname === '/api/wordle/guess') {
    const body = await readJsonBody(req);
    const room = wordleRooms.get(String(body.code || '').trim());
    if (!room) return sendJson(res, 404, { error: 'Room not found.' });
    if (room.status !== 'playing') return sendJson(res, 409, { error: 'Match is not active.' });

    const player = room.players.find((p) => p.id === body.playerId);
    if (!player) return sendJson(res, 404, { error: 'Player not found.' });
    if (player.finished || player.guesses.length >= 6) {
      return sendJson(res, 409, { error: 'Your board is already complete.' });
    }

    const guess = String(body.guess || '').trim().toLowerCase();
    if (!/^[a-z]{5}$/.test(guess)) {
      return sendJson(res, 400, { error: 'Not enough letters' });
    }
    if (!WORDLE_VALID.has(guess)) {
      return sendJson(res, 400, { error: 'Not in word list' });
    }

    const evals = evaluateWordleGuess(guess, room.secretWord);
    player.guesses.push({ word: guess, evals });
    room.updatedAt = Date.now();

    const now = Date.now();
    if (guess === room.secretWord) {
      player.solved = true;
      player.finished = true;
      player.elapsedMs = Math.max(100, now - (room.startedAt || now));
    } else if (player.guesses.length >= 6) {
      player.solved = false;
      player.finished = true;
      player.elapsedMs = Math.max(100, now - (room.startedAt || now));
    }

    const opp = room.players.find((p) => p.id !== player.id);
    if (opp && opp.solved && !player.finished && player.guesses.length >= opp.guesses.length) {
      // Opponent already solved in fewer guesses than player can now match
      player.finished = true;
      player.elapsedMs = Math.max(100, now - (room.startedAt || now));
    }

    if (room.players.length >= 2 && room.players.every((p) => p.finished)) {
      finalizeWordleMatch(room, null, 'completed');
    } else {
      broadcastWordleRoom(room);
    }

    return sendJson(res, 200, {
      evals,
      room: publicWordleRoomState(room, player.id)
    });
  }

  if (req.method === 'POST' && pathname === '/api/wordle/rematch') {
    const body = await readJsonBody(req);
    const room = wordleRooms.get(String(body.code || '').trim());
    if (!room) return sendJson(res, 404, { error: 'Room not found.' });
    const player = room.players.find((p) => p.id === body.playerId);
    if (!player) return sendJson(res, 404, { error: 'Player not found.' });
    if (room.players.length < 2) return sendJson(res, 400, { error: 'Your friend left the room.' });

    player.rematchReady = true;
    room.updatedAt = Date.now();
    if (room.players.every((p) => p.rematchReady)) {
      beginWordleCountdown(room);
    } else {
      broadcastWordleRoom(room);
    }
    return sendJson(res, 200, { room: publicWordleRoomState(room, player.id) });
  }

  if (req.method === 'POST' && pathname === '/api/wordle/leave') {
    const body = await readJsonBody(req);
    const code = String(body.code || '').trim();
    const room = wordleRooms.get(code);
    if (!room) return sendJson(res, 200, { ok: true });

    const idx = room.players.findIndex((p) => p.id === body.playerId);
    if (idx !== -1) {
      const leaving = room.players[idx];
      room.players.splice(idx, 1);
      if (room.players.length === 0) {
        clearRoomTimers(room);
        wordleRooms.delete(code);
        return sendJson(res, 200, { ok: true });
      }
      if (room.status === 'playing' || room.status === 'countdown') {
        finalizeWordleMatch(room, room.players[0].id, 'opponent_left');
      } else {
        if (leaving.isHost && room.players[0]) {
          room.players[0].isHost = true;
        }
        room.status = 'waiting';
        room.players[0].rematchReady = false;
        broadcastWordleRoom(room);
      }
    }
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'Wordle API endpoint not found' });
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;

  if (pathname.startsWith('/api/wordle/')) {
    return handleWordleApi(req, res, urlObj);
  }

  // POST /api/pvp/create
  if (req.method === 'POST' && pathname === '/api/pvp/create') {
    const body = await readJsonBody(req);
    const code = generateRoomCode(rooms);
    if (!code) {
      return sendJson(res, 503, { error: 'Rooms temporarily full. Please try again.' });
    }
    const playerId = crypto.randomUUID();
    const format = sanitizeFormat(body.format);
    const room = {
      code,
      status: 'waiting',
      config: {
        ops: sanitizeOps(body.ops),
        maxDigits: sanitizeDigits(body.maxDigits),
        format,
        targetSolved: format === 'sprint15' ? 15 : 0
      },
      seed: null,
      countdownEndsAt: null,
      startedAt: null,
      endsAt: null,
      winnerId: null,
      winReason: null,
      players: [createEmptyPlayer(playerId, sanitizeName(body.name, 'Host'), true)],
      clients: new Set(),
      countdownTimer: null,
      endTimer: null,
      updatedAt: Date.now()
    };
    rooms.set(code, room);
    return sendJson(res, 200, { playerId, room: publicRoomState(room) });
  }

  // POST /api/pvp/join
  if (req.method === 'POST' && pathname === '/api/pvp/join') {
    const body = await readJsonBody(req);
    const code = String(body.code || '').trim();
    const room = rooms.get(code);
    if (!room) {
      return sendJson(res, 404, { error: 'Room not found. Check the 4-digit code.' });
    }
    if (room.players.length >= 2) {
      return sendJson(res, 409, { error: 'This room already has 2 players.' });
    }
    if (room.status !== 'waiting') {
      return sendJson(res, 409, { error: 'This duel has already started.' });
    }
    const playerId = crypto.randomUUID();
    room.players.push(createEmptyPlayer(playerId, sanitizeName(body.name, 'Friend'), false));
    room.updatedAt = Date.now();
    broadcastRoom(room);
    return sendJson(res, 200, { playerId, room: publicRoomState(room) });
  }

  // GET /api/pvp/room?code=1234
  if (req.method === 'GET' && pathname === '/api/pvp/room') {
    const code = String(urlObj.searchParams.get('code') || '').trim();
    const room = rooms.get(code);
    if (!room) {
      return sendJson(res, 404, { error: 'Room not found.' });
    }
    return sendJson(res, 200, { room: publicRoomState(room) });
  }

  // GET /api/pvp/stream?code=1234&playerId=...
  if (req.method === 'GET' && pathname === '/api/pvp/stream') {
    const code = String(urlObj.searchParams.get('code') || '').trim();
    const playerId = String(urlObj.searchParams.get('playerId') || '').trim();
    const room = rooms.get(code);
    if (!room) {
      return sendJson(res, 404, { error: 'Room not found.' });
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });

    const player = room.players.find((p) => p.id === playerId);
    if (player && !player.connected) {
      player.connected = true;
      broadcastRoom(room);
    }

    room.clients.add(res);
    res.write(`event: room\ndata: ${JSON.stringify(publicRoomState(room))}\n\n`);

    req.on('close', () => {
      room.clients.delete(res);
      if (player) {
        player.connected = false;
        room.updatedAt = Date.now();
        broadcastRoom(room);
      }
    });
    return;
  }

  // POST /api/pvp/start
  if (req.method === 'POST' && pathname === '/api/pvp/start') {
    const body = await readJsonBody(req);
    const room = rooms.get(String(body.code || '').trim());
    if (!room) return sendJson(res, 404, { error: 'Room not found.' });
    const player = room.players.find((p) => p.id === body.playerId);
    if (!player || !player.isHost) {
      return sendJson(res, 403, { error: 'Only the host can start the duel.' });
    }
    if (room.players.length < 2) {
      return sendJson(res, 400, { error: 'Waiting for your friend to join first.' });
    }
    if (room.status !== 'waiting') {
      return sendJson(res, 409, { error: 'Duel already starting or in progress.' });
    }
    beginCountdown(room);
    return sendJson(res, 200, { room: publicRoomState(room) });
  }

  // POST /api/pvp/progress
  if (req.method === 'POST' && pathname === '/api/pvp/progress') {
    const body = await readJsonBody(req);
    const room = rooms.get(String(body.code || '').trim());
    if (!room) return sendJson(res, 404, { error: 'Room not found.' });
    const player = room.players.find((p) => p.id === body.playerId);
    if (!player) return sendJson(res, 404, { error: 'Player not found.' });

    if (room.status === 'playing' || room.status === 'finished') {
      player.solved = Math.max(player.solved, Math.min(999, Number(body.solved) || 0));
      player.firstTrySolved = Math.max(player.firstTrySolved, Math.min(999, Number(body.firstTrySolved) || 0));
      player.attempted = Math.max(player.attempted, Math.min(999, Number(body.attempted) || 0));
      player.streak = Math.max(0, Math.min(999, Number(body.streak) || 0));
      player.bestStreak = Math.max(player.bestStreak, Math.min(999, Number(body.bestStreak) || 0));
      if (typeof body.avgMs === 'number' && body.avgMs >= 0) {
        player.avgMs = Math.round(body.avgMs);
      }
      if (body.finished) {
        player.finished = true;
      }
      room.updatedAt = Date.now();

      if (
        room.status === 'playing' &&
        room.config.format === 'sprint15' &&
        player.solved >= room.config.targetSolved
      ) {
        player.finished = true;
        finalizeMatch(room, player.id, 'sprint_complete');
      } else if (
        room.status === 'playing' &&
        room.players.length >= 2 &&
        room.players.every((p) => p.finished)
      ) {
        finalizeMatch(room, null, 'time');
      } else {
        broadcastRoom(room);
      }
    }
    return sendJson(res, 200, { room: publicRoomState(room) });
  }

  // POST /api/pvp/rematch
  if (req.method === 'POST' && pathname === '/api/pvp/rematch') {
    const body = await readJsonBody(req);
    const room = rooms.get(String(body.code || '').trim());
    if (!room) return sendJson(res, 404, { error: 'Room not found.' });
    const player = room.players.find((p) => p.id === body.playerId);
    if (!player) return sendJson(res, 404, { error: 'Player not found.' });
    if (room.players.length < 2) {
      return sendJson(res, 400, { error: 'Your friend left the room.' });
    }

    player.rematchReady = true;
    room.updatedAt = Date.now();
    if (room.players.every((p) => p.rematchReady)) {
      beginCountdown(room);
    } else {
      broadcastRoom(room);
    }
    return sendJson(res, 200, { room: publicRoomState(room) });
  }

  // POST /api/pvp/leave
  if (req.method === 'POST' && pathname === '/api/pvp/leave') {
    const body = await readJsonBody(req);
    const code = String(body.code || '').trim();
    const room = rooms.get(code);
    if (!room) return sendJson(res, 200, { ok: true });

    const idx = room.players.findIndex((p) => p.id === body.playerId);
    if (idx !== -1) {
      const leaving = room.players[idx];
      room.players.splice(idx, 1);
      if (room.players.length === 0) {
        clearRoomTimers(room);
        rooms.delete(code);
        return sendJson(res, 200, { ok: true });
      }
      if (room.status === 'playing' || room.status === 'countdown') {
        finalizeMatch(room, room.players[0].id, 'opponent_left');
      } else {
        if (leaving.isHost && room.players[0]) {
          room.players[0].isHost = true;
        }
        room.status = 'waiting';
        room.players[0].rematchReady = false;
        broadcastRoom(room);
      }
    }
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'API endpoint not found' });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  let reqPath = urlObj.pathname;

  if (reqPath === '/') {
    reqPath = '/index.html';
  } else if (reqPath === '/wordle' || reqPath === '/wordle/') {
    reqPath = '/wordle.html';
  }

  if (urlObj.pathname.startsWith('/api/')) {
    try {
      await handleApi(req, res, urlObj);
    } catch (err) {
      sendJson(res, 400, { error: err.message || 'Bad request' });
    }
    return;
  }

  if (!PUBLIC_FILES.has(reqPath)) {
    if (path.extname(reqPath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
  }

  const targetFile = PUBLIC_FILES.has(reqPath) ? reqPath.slice(1) : 'index.html';
  const fullPath = path.join(ROOT, targetFile);
  const ext = path.extname(targetFile);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal server error');
      return;
    }
    let cacheHeader = 'public, max-age=3600';
    if (targetFile === 'sw.js' || targetFile === 'index.html' || targetFile === 'wordle.html') {
      cacheHeader = 'no-cache';
    } else if (targetFile === 'wordle-dict.json') {
      cacheHeader = 'public, max-age=604800, immutable';
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheHeader,
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Kanso listening on http://localhost:${PORT}`);
});
