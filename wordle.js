(() => {
  'use strict';

  const MATH_STORAGE_KEY = 'kanso_math_v1';
  const DICT_STORAGE_KEY = 'kanso_wordle_dict_v1';
  const STATS_STORAGE_KEY = 'kanso_wordle_stats_v1';
  const DICT_VERSION = 1;

  const PRAISE = ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Great!', 'Phew!'];
  const KEY_PRIORITY = { absent: 1, present: 2, correct: 3 };

  const state = {
    view: 'setup',
    playMode: 'solo', // 'solo' | 'pvp'
    theme: 'light',
    sound: true,
    playerName: '',
    dict: {
      ready: false,
      answers: [],
      validSet: new Set()
    },
    stats: {
      played: 0,
      won: 0,
      streak: 0,
      bestStreak: 0,
      dist: [0, 0, 0, 0, 0, 0]
    },
    game: null,
    pvp: {
      playerId: null,
      code: null,
      room: null,
      stream: null,
      clockOffsetMs: 0,
      countdownInterval: null,
      startedAtToken: null
    }
  };

  const els = {
    views: {
      setup: document.getElementById('view-wordle-setup'),
      lobby: document.getElementById('view-wordle-lobby'),
      game: document.getElementById('view-wordle-game'),
      summary: document.getElementById('view-wordle-summary')
    },
    btnTheme: document.getElementById('w-btn-theme'),
    btnSound: document.getElementById('w-btn-sound'),
    btnGameSound: document.getElementById('w-btn-game-sound'),
    modeTabs: Array.from(document.querySelectorAll('#view-wordle-setup .mode-tab')),
    soloCard: document.getElementById('w-solo-card'),
    pvpCard: document.getElementById('w-pvp-card'),
    statPlayed: document.getElementById('w-stat-played'),
    statWinPct: document.getElementById('w-stat-winpct'),
    statStreak: document.getElementById('w-stat-streak'),
    statBest: document.getElementById('w-stat-best'),
    pvpName: document.getElementById('w-pvp-name'),
    pvpJoinCode: document.getElementById('w-pvp-join-code'),
    btnPvpJoin: document.getElementById('w-btn-pvp-join'),
    pvpError: document.getElementById('w-pvp-error'),
    dictText: document.getElementById('w-dict-text'),
    btnStart: document.getElementById('w-btn-start'),
    btnStartLabel: document.getElementById('w-btn-start-label'),

    // Lobby
    btnLobbyLeave: document.getElementById('w-btn-lobby-leave'),
    lobbyCode: document.getElementById('w-lobby-code'),
    btnCopyCode: document.getElementById('w-btn-copy-code'),
    btnShareLink: document.getElementById('w-btn-share-link'),
    lobbyShareStatus: document.getElementById('w-lobby-share-status'),
    lobbyPlayers: document.getElementById('w-lobby-players'),
    lobbyCountdown: document.getElementById('w-lobby-countdown'),
    lobbyCountdownNum: document.getElementById('w-lobby-countdown-num'),
    btnPvpStart: document.getElementById('w-btn-pvp-start'),
    lobbyGuestNote: document.getElementById('w-lobby-guest-note'),

    // Game
    btnExit: document.getElementById('w-btn-exit'),
    btnGiveUp: document.getElementById('w-btn-giveup'),
    soloHud: document.getElementById('w-solo-hud'),
    hudStreak: document.getElementById('w-hud-streak'),
    duelHud: document.getElementById('w-duel-hud'),
    oppStatus: document.getElementById('w-opp-status'),
    oppMiniGrid: document.getElementById('w-opp-minigrid'),
    toast: document.getElementById('w-toast'),
    board: document.getElementById('wordle-board'),
    keyboard: document.getElementById('wordle-keyboard'),

    // Summary
    sumKicker: document.getElementById('w-sum-kicker'),
    sumHeadline: document.getElementById('w-sum-headline'),
    sumWord: document.getElementById('w-sum-word'),
    sumDuelBoards: document.getElementById('w-sum-duel-boards'),
    sumDistSection: document.getElementById('w-sum-dist-section'),
    sumDist: document.getElementById('w-sum-dist'),
    sumFooterSolo: document.getElementById('w-sum-footer-solo'),
    sumFooterDuel: document.getElementById('w-sum-footer-duel'),
    btnSumSetup: document.getElementById('w-btn-sum-setup'),
    btnNextWord: document.getElementById('w-btn-next-word'),
    btnDuelLeave: document.getElementById('w-btn-duel-leave'),
    btnDuelRematch: document.getElementById('w-btn-duel-rematch')
  };

  // ==================== AUDIO ====================
  let audioCtx = null;

  function ensureAudio() {
    if (!state.sound) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(type) {
    if (!state.sound) return;
    const ctx = ensureAudio();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'tap') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(170, now + 0.022);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      osc.start(now);
      osc.stop(now + 0.028);
    } else if (type === 'win') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.07);
      osc.frequency.setValueAtTime(783.99, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'error') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.linearRampToValueAtTime(160, now + 0.11);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    }
  }

  function haptic(ms = 6) {
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (_) {}
    }
  }

  // ==================== SHARED PREFERENCES & STATS ====================
  function loadPrefs() {
    try {
      const raw = localStorage.getItem(MATH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.config) {
          if (parsed.config.theme === 'dark' || parsed.config.theme === 'light') {
            state.theme = parsed.config.theme;
          }
          if (typeof parsed.config.sound === 'boolean') {
            state.sound = parsed.config.sound;
          }
          if (typeof parsed.config.playerName === 'string') {
            state.playerName = parsed.config.playerName.slice(0, 18);
          }
        }
      } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        state.theme = 'dark';
      }
    } catch (_) {}

    try {
      const rawStats = localStorage.getItem(STATS_STORAGE_KEY);
      if (rawStats) {
        const s = JSON.parse(rawStats);
        if (typeof s.played === 'number') state.stats.played = s.played;
        if (typeof s.won === 'number') state.stats.won = s.won;
        if (typeof s.streak === 'number') state.stats.streak = s.streak;
        if (typeof s.bestStreak === 'number') state.stats.bestStreak = s.bestStreak;
        if (Array.isArray(s.dist) && s.dist.length === 6) state.stats.dist = s.dist;
      }
    } catch (_) {}
  }

  function saveSharedPrefs() {
    try {
      const raw = localStorage.getItem(MATH_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : { config: {} };
      parsed.config = parsed.config || {};
      parsed.config.theme = state.theme;
      parsed.config.sound = state.sound;
      parsed.config.playerName = state.playerName;
      localStorage.setItem(MATH_STORAGE_KEY, JSON.stringify(parsed));
    } catch (_) {}
  }

  function saveStats() {
    try {
      localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(state.stats));
    } catch (_) {}
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    els.btnTheme.setAttribute('aria-pressed', String(state.theme === 'dark'));
  }

  function applySoundUI() {
    const val = String(state.sound);
    els.btnSound.setAttribute('aria-pressed', val);
    els.btnGameSound.setAttribute('aria-pressed', val);
  }

  // ==================== DICTIONARY CACHE (LOCALSTORAGE + FETCH) ====================
  function hydrateDictionary(data, fromCache) {
    const answers = data.answers ? data.answers.split(' ') : [];
    const allowed = data.allowed ? data.allowed.split(' ') : [];
    state.dict.answers = answers;
    state.dict.validSet = new Set([...answers, ...allowed]);
    state.dict.ready = answers.length > 0;
    const total = state.dict.validSet.size.toLocaleString();
    els.dictText.textContent = fromCache
      ? `${total} 5-letter words ready (cached in browser storage)`
      : `${total} 5-letter words loaded & cached`;
  }

  async function initDictionary() {
    try {
      const cachedRaw = localStorage.getItem(DICT_STORAGE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && cached.version === DICT_VERSION && cached.answers) {
          hydrateDictionary(cached, true);
          return;
        }
      }
    } catch (_) {}

    try {
      const res = await fetch('./wordle-dict.json');
      if (!res.ok) throw new Error('Dictionary fetch failed');
      const data = await res.json();
      hydrateDictionary(data, false);
      try {
        localStorage.setItem(DICT_STORAGE_KEY, JSON.stringify(data));
      } catch (_) {}
    } catch (err) {
      els.dictText.textContent = 'Could not load dictionary. Check connection and refresh.';
    }
  }

  // ==================== VIEWS & SETUP ====================
  function showView(name) {
    state.view = name;
    Object.entries(els.views).forEach(([k, node]) => {
      node.hidden = k !== name;
    });
    if (name === 'setup') {
      renderSetup();
    }
  }

  function setPlayMode(mode) {
    state.playMode = mode === 'pvp' ? 'pvp' : 'solo';
    els.modeTabs.forEach((tab) => {
      const active = tab.dataset.mode === state.playMode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    renderSetup();
  }

  function showPvpError(msg) {
    if (!msg) {
      els.pvpError.hidden = true;
      els.pvpError.textContent = '';
      return;
    }
    els.pvpError.hidden = false;
    els.pvpError.textContent = msg;
  }

  function renderSetup() {
    const isPvp = state.playMode === 'pvp';
    els.soloCard.hidden = isPvp;
    els.pvpCard.hidden = !isPvp;
    els.btnStartLabel.textContent = isPvp ? 'Create 4-Digit Room' : 'Play Wordle';
    els.pvpName.value = state.playerName;

    const s = state.stats;
    const winPct = s.played > 0 ? Math.round((s.won / s.played) * 100) : 0;
    els.statPlayed.textContent = String(s.played);
    els.statWinPct.textContent = `${winPct}%`;
    els.statStreak.textContent = String(s.streak);
    els.statBest.textContent = String(s.bestStreak);
  }

  // ==================== BOARD & KEYBOARD RENDERING ====================
  let toastTimeout = null;

  function showToast(msg, sticky = false) {
    if (toastTimeout) {
      clearTimeout(toastTimeout);
      toastTimeout = null;
    }
    if (!msg) {
      els.toast.textContent = '\u00A0';
      els.toast.classList.remove('is-active');
      return;
    }
    els.toast.textContent = msg;
    els.toast.classList.add('is-active');
    if (!sticky) {
      toastTimeout = setTimeout(() => {
        els.toast.textContent = '\u00A0';
        els.toast.classList.remove('is-active');
      }, 1500);
    }
  }

  function buildBoardDom() {
    els.board.innerHTML = '';
    for (let r = 0; r < 6; r++) {
      const rowEl = document.createElement('div');
      rowEl.className = 'w-row';
      rowEl.dataset.row = String(r);
      for (let c = 0; c < 5; c++) {
        const tile = document.createElement('div');
        tile.className = 'w-tile';
        tile.dataset.row = String(r);
        tile.dataset.col = String(c);
        rowEl.appendChild(tile);
      }
      els.board.appendChild(rowEl);
    }

    // Reset keyboard state colors
    els.keyboard.querySelectorAll('.w-key').forEach((k) => {
      k.classList.remove('correct', 'present', 'absent');
    });
  }

  function renderCurrentTypingRow() {
    const g = state.game;
    if (!g) return;
    const rowEl = els.board.querySelector(`.w-row[data-row="${g.row}"]`);
    if (!rowEl) return;
    const tiles = rowEl.querySelectorAll('.w-tile');
    for (let c = 0; c < 5; c++) {
      const ch = g.current[c] || '';
      const tile = tiles[c];
      if (tile.textContent !== ch) {
        tile.textContent = ch;
        tile.classList.toggle('has-letter', Boolean(ch));
      }
    }
  }

  function shakeRow(rowIdx) {
    const rowEl = els.board.querySelector(`.w-row[data-row="${rowIdx}"]`);
    if (!rowEl) return;
    rowEl.classList.remove('is-shake');
    void rowEl.offsetWidth;
    rowEl.classList.add('is-shake');
  }

  function applyRowEvaluations(rowIdx, word, evals, immediate = false) {
    const rowEl = els.board.querySelector(`.w-row[data-row="${rowIdx}"]`);
    if (!rowEl) return;
    const tiles = rowEl.querySelectorAll('.w-tile');

    for (let c = 0; c < 5; c++) {
      const tile = tiles[c];
      const ch = word[c];
      const stateCls = evals[c];
      const applyFn = () => {
        tile.textContent = ch;
        tile.classList.remove('has-letter');
        tile.classList.add('is-revealed', stateCls);
        updateKeyColor(ch, stateCls);
      };
      if (immediate) {
        applyFn();
      } else {
        setTimeout(applyFn, c * 65);
      }
    }
  }

  function updateKeyColor(letter, nextState) {
    const keyEl = els.keyboard.querySelector(`.w-key[data-key="${letter}"]`);
    if (!keyEl) return;
    const prev = keyEl.classList.contains('correct')
      ? 'correct'
      : keyEl.classList.contains('present')
        ? 'present'
        : keyEl.classList.contains('absent')
          ? 'absent'
          : '';
    if (!prev || KEY_PRIORITY[nextState] > KEY_PRIORITY[prev]) {
      keyEl.classList.remove('correct', 'present', 'absent');
      keyEl.classList.add(nextState);
    }
  }

  function evaluateGuessLocal(guess, target) {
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

  // ==================== SOLO GAMEPLAY ====================
  function startSoloGame() {
    if (!state.dict.ready) {
      showToast('Dictionary loading…');
      return;
    }
    ensureAudio();

    const secret = state.dict.answers[Math.floor(Math.random() * state.dict.answers.length)];
    state.game = {
      isDuel: false,
      secret,
      row: 0,
      current: '',
      guesses: [],
      done: false,
      submitting: false,
      keyStates: {}
    };

    els.btnExit.textContent = 'End';
    els.btnGiveUp.hidden = false;
    els.soloHud.hidden = false;
    els.duelHud.hidden = true;
    els.hudStreak.textContent = `${state.stats.streak} streak`;

    buildBoardDom();
    showToast('');
    showView('game');
  }

  function finishSoloRound(won, gaveUp = false) {
    const g = state.game;
    if (!g || g.done) return;
    g.done = true;

    state.stats.played += 1;
    if (won) {
      state.stats.won += 1;
      state.stats.streak += 1;
      if (state.stats.streak > state.stats.bestStreak) {
        state.stats.bestStreak = state.stats.streak;
      }
      state.stats.dist[g.row] = (state.stats.dist[g.row] || 0) + 1;
      playTone('win');
    } else {
      state.stats.streak = 0;
    }
    saveStats();

    els.sumKicker.textContent = 'Solo Wordle';
    if (won) {
      els.sumHeadline.textContent = PRAISE[Math.min(g.row, PRAISE.length - 1)];
    } else if (gaveUp) {
      els.sumHeadline.textContent = 'Word revealed.';
    } else {
      els.sumHeadline.textContent = 'Next round awaits.';
    }
    els.sumWord.textContent = g.secret.toUpperCase();
    els.sumDuelBoards.hidden = true;
    els.sumDistSection.hidden = false;
    els.sumFooterSolo.hidden = false;
    els.sumFooterDuel.hidden = true;

    renderGuessDistribution(won ? g.row : -1);

    setTimeout(() => {
      if (state.view === 'game') {
        showView('summary');
      }
    }, gaveUp ? 120 : 480);
  }

  function renderGuessDistribution(highlightRow) {
    const maxCount = Math.max(1, ...state.stats.dist);
    els.sumDist.innerHTML = state.stats.dist.map((count, idx) => {
      const pct = Math.max(8, Math.round((count / maxCount) * 100));
      const hl = idx === highlightRow ? 'is-highlight' : '';
      return `
        <div class="w-dist-row">
          <span>${idx + 1}</span>
          <div class="w-dist-track">
            <div class="w-dist-bar ${hl}" style="width: ${pct}%">${count}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  // ==================== GUESS SUBMISSION ====================
  async function submitCurrentGuess() {
    const g = state.game;
    if (!g || g.done || g.submitting) return;

    if (g.current.length < 5) {
      playTone('error');
      haptic(15);
      shakeRow(g.row);
      showToast('Not enough letters');
      return;
    }

    if (state.dict.ready && !state.dict.validSet.has(g.current)) {
      playTone('error');
      haptic(15);
      shakeRow(g.row);
      showToast('Not in word list');
      return;
    }

    const guess = g.current;

    if (!g.isDuel) {
      const evals = evaluateGuessLocal(guess, g.secret);
      g.guesses.push({ word: guess, evals });
      applyRowEvaluations(g.row, guess, evals, false);

      if (guess === g.secret) {
        showToast(PRAISE[Math.min(g.row, PRAISE.length - 1)]);
        finishSoloRound(true, false);
        return;
      }

      if (g.row >= 5) {
        showToast(g.secret.toUpperCase(), true);
        finishSoloRound(false, false);
        return;
      }

      g.row += 1;
      g.current = '';
      playTone('tap');
      return;
    }

    // Multiplayer guess validated on server
    g.submitting = true;
    try {
      const data = await apiPost('/api/wordle/guess', {
        code: state.pvp.code,
        playerId: state.pvp.playerId,
        guess
      });
      const evals = data.evals;
      g.guesses.push({ word: guess, evals });
      applyRowEvaluations(g.row, guess, evals, false);

      const solved = evals.every((e) => e === 'correct');
      if (solved) {
        g.done = true;
        playTone('win');
        showToast('Solved! Waiting for finish…');
      } else if (g.row >= 5) {
        g.done = true;
      } else {
        g.row += 1;
        g.current = '';
        playTone('tap');
      }

      if (data.room) {
        handleRoomUpdate(data.room);
      }
    } catch (err) {
      playTone('error');
      haptic(15);
      shakeRow(g.row);
      showToast(err.message || 'Not in word list');
    } finally {
      if (state.game === g) g.submitting = false;
    }
  }

  function handleWordleKey(key) {
    const g = state.game;
    if (!g || state.view !== 'game' || g.done || g.submitting) return;

    if (key === 'enter') {
      submitCurrentGuess();
      return;
    }

    if (key === 'backspace') {
      if (g.current.length > 0) {
        g.current = g.current.slice(0, -1);
        renderCurrentTypingRow();
        playTone('tap');
        haptic(4);
      }
      return;
    }

    if (/^[a-z]$/.test(key) && g.current.length < 5) {
      g.current += key;
      renderCurrentTypingRow();
      playTone('tap');
      haptic(4);
    }
  }

  // ==================== PVP ROOMS & SSE ====================
  async function apiPost(path, payload) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function closeStream() {
    if (state.pvp.stream) {
      state.pvp.stream.close();
      state.pvp.stream = null;
    }
    if (state.pvp.countdownInterval) {
      clearInterval(state.pvp.countdownInterval);
      state.pvp.countdownInterval = null;
    }
  }

  function connectStream(code, playerId) {
    closeStream();
    const url = `/api/wordle/stream?code=${encodeURIComponent(code)}&playerId=${encodeURIComponent(playerId)}`;
    const es = new EventSource(url);
    state.pvp.stream = es;
    es.addEventListener('room', (evt) => {
      try {
        handleRoomUpdate(JSON.parse(evt.data));
      } catch (_) {}
    });
  }

  function getMeAndOpp(room) {
    const me = room.players.find((p) => p.id === state.pvp.playerId) || room.players[0];
    const opp = room.players.find((p) => p.id !== state.pvp.playerId) || null;
    return { me, opp };
  }

  function renderLobby(room) {
    els.lobbyCode.textContent = room.code.split('').join(' ');

    const rowsHtml = room.players.map((p) => {
      const isMe = p.id === state.pvp.playerId;
      const roleTag = p.isHost ? 'Host' : 'Challenger';
      const label = isMe ? `${escapeHtml(p.name)} (You)` : escapeHtml(p.name);
      return `
        <div class="lobby-player-row">
          <div class="lobby-player-left">
            <span class="lobby-dot" aria-hidden="true"></span>
            <span class="lobby-player-name">${label}</span>
          </div>
          <span class="lobby-player-tag">${roleTag}</span>
        </div>
      `;
    });

    if (room.players.length < 2) {
      rowsHtml.push(`
        <div class="lobby-player-row lobby-player-row--empty">
          <div class="lobby-player-left">
            <span class="lobby-dot lobby-dot--waiting" aria-hidden="true"></span>
            <span class="lobby-player-name">Waiting for friend to enter ${room.code}…</span>
          </div>
        </div>
      `);
    }
    els.lobbyPlayers.innerHTML = rowsHtml.join('');

    const { me } = getMeAndOpp(room);
    const isHost = Boolean(me && me.isHost);
    const ready = room.players.length >= 2 && room.status === 'waiting';

    if (room.status === 'countdown') {
      els.lobbyCountdown.hidden = false;
      els.btnPvpStart.hidden = true;
      els.lobbyGuestNote.hidden = true;
    } else {
      els.lobbyCountdown.hidden = true;
      els.btnPvpStart.hidden = !isHost;
      els.btnPvpStart.disabled = !ready;
      els.btnPvpStart.textContent = ready ? 'Start Duel' : 'Waiting for friend…';
      els.lobbyGuestNote.hidden = isHost;
    }
  }

  function startCountdownTick(room) {
    if (state.pvp.countdownInterval) clearInterval(state.pvp.countdownInterval);
    const tick = () => {
      const serverNow = Date.now() + state.pvp.clockOffsetMs;
      const rem = Math.max(0, (room.countdownEndsAt || serverNow) - serverNow);
      els.lobbyCountdownNum.textContent = String(Math.max(1, Math.ceil(rem / 1000)));
    };
    tick();
    state.pvp.countdownInterval = setInterval(tick, 100);
  }

  function renderOpponentMiniGrid(room) {
    const { opp } = getMeAndOpp(room);
    if (!opp) return;

    if (opp.solved) {
      els.oppStatus.textContent = `${opp.name}: ${opp.guessCount}/6!`;
    } else {
      els.oppStatus.textContent = `${opp.name}: ${opp.guessCount}/6`;
    }

    const rows = [];
    for (let r = 0; r < 6; r++) {
      const evalRow = opp.evalGrid[r] || [];
      const dots = [];
      for (let c = 0; c < 5; c++) {
        const cls = evalRow[c] ? ` ${evalRow[c]}` : '';
        dots.push(`<span class="w-mini-dot${cls}"></span>`);
      }
      rows.push(`<div class="w-mini-row">${dots.join('')}</div>`);
    }
    els.oppMiniGrid.innerHTML = rows.join('');
  }

  function startDuelWordle(room) {
    ensureAudio();
    state.game = {
      isDuel: true,
      secret: null,
      row: 0,
      current: '',
      guesses: [],
      done: false,
      submitting: false,
      keyStates: {}
    };

    els.btnExit.textContent = 'Leave';
    els.btnGiveUp.hidden = true;
    els.soloHud.hidden = true;
    els.duelHud.hidden = false;

    buildBoardDom();
    renderOpponentMiniGrid(room);
    showToast('');
    showView('game');
  }

  function renderMiniWordBoardHtml(player) {
    const guesses = player.guesses || [];
    const rows = [];
    for (let r = 0; r < 6; r++) {
      const g = guesses[r];
      if (!g && r >= guesses.length && guesses.length > 0 && r >= 4) {
        // Keep compact if short win
        if (r > Math.max(2, guesses.length - 1)) continue;
      }
      const tiles = [];
      for (let c = 0; c < 5; c++) {
        const ch = g ? escapeHtml(g.word[c]) : '';
        const cls = g && g.evals[c] ? ` ${g.evals[c]}` : '';
        tiles.push(`<span class="w-mini-word-tile${cls}">${ch}</span>`);
      }
      rows.push(`<div class="w-mini-word-row">${tiles.join('')}</div>`);
    }
    return `<div class="w-mini-board-words">${rows.join('')}</div>`;
  }

  function updateDuelRematchButton(room) {
    if (!room) return;
    const { me, opp } = getMeAndOpp(room);
    if (!opp) {
      els.btnDuelRematch.disabled = true;
      els.btnDuelRematch.textContent = 'Friend left room';
      return;
    }
    if (me && me.rematchReady) {
      els.btnDuelRematch.disabled = true;
      els.btnDuelRematch.textContent = 'Waiting for friend…';
    } else if (opp.rematchReady) {
      els.btnDuelRematch.disabled = false;
      els.btnDuelRematch.textContent = 'Accept Rematch';
    } else {
      els.btnDuelRematch.disabled = false;
      els.btnDuelRematch.textContent = 'Rematch';
    }
  }

  function finishDuelWordle(room) {
    if (state.game) state.game.done = true;
    const { me, opp } = getMeAndOpp(room);
    const myId = state.pvp.playerId;
    const iWon = room.winnerId && room.winnerId === myId;
    const isTie = !room.winnerId;

    els.sumKicker.textContent = `1v1 Wordle · Room ${room.code}`;
    if (room.winReason === 'opponent_left') {
      els.sumHeadline.textContent = iWon ? 'Friend left — You win!' : 'Duel ended.';
    } else if (room.winReason === 'both_missed') {
      els.sumHeadline.textContent = 'Stumped both players.';
    } else if (isTie) {
      els.sumHeadline.textContent = 'Dead even tie!';
    } else if (iWon) {
      playTone('win');
      els.sumHeadline.textContent = 'You won the Wordle duel!';
    } else {
      els.sumHeadline.textContent = `${opp ? opp.name : 'Friend'} solved it first.`;
    }

    els.sumWord.textContent = (room.secretWord || '?????').toUpperCase();

    const cards = [me, opp].filter(Boolean).map((p) => {
      const isMe = p.id === myId;
      const isWinner = room.winnerId && room.winnerId === p.id;
      const scoreText = p.solved ? `${p.guessCount}/6` : `X/6`;
      const timeText = p.elapsedMs > 0 ? `${(p.elapsedMs / 1000).toFixed(1)}s` : '—';
      return `
        <article class="w-duel-board-card ${isWinner ? 'is-winner' : ''}">
          <span class="duel-card-tag">${isMe ? 'You' : 'Friend'}</span>
          <strong class="duel-card-name">${escapeHtml(p.name)}</strong>
          <span class="w-duel-card-meta">${scoreText} · ${timeText}</span>
          ${renderMiniWordBoardHtml(p)}
        </article>
      `;
    });

    els.sumDuelBoards.innerHTML = cards.join('');
    els.sumDuelBoards.hidden = false;
    els.sumDistSection.hidden = true;
    els.sumFooterSolo.hidden = true;
    els.sumFooterDuel.hidden = false;
    updateDuelRematchButton(room);

    setTimeout(() => {
      showView('summary');
    }, 450);
  }

  function handleRoomUpdate(room) {
    if (typeof room.serverNow === 'number') {
      state.pvp.clockOffsetMs = room.serverNow - Date.now();
    }
    state.pvp.room = room;

    if (room.status === 'waiting') {
      state.pvp.startedAtToken = null;
      if (state.view !== 'lobby') showView('lobby');
      renderLobby(room);
    } else if (room.status === 'countdown') {
      if (state.view !== 'lobby') showView('lobby');
      renderLobby(room);
      startCountdownTick(room);
    } else if (room.status === 'playing') {
      if (state.pvp.countdownInterval) {
        clearInterval(state.pvp.countdownInterval);
        state.pvp.countdownInterval = null;
      }
      if (state.pvp.startedAtToken !== room.startedAt) {
        state.pvp.startedAtToken = room.startedAt;
        startDuelWordle(room);
      } else if (state.view === 'game') {
        renderOpponentMiniGrid(room);
      }
    } else if (room.status === 'finished') {
      if (state.pvp.countdownInterval) {
        clearInterval(state.pvp.countdownInterval);
        state.pvp.countdownInterval = null;
      }
      if (state.view === 'game' || state.view === 'lobby') {
        finishDuelWordle(room);
      } else if (state.view === 'summary') {
        updateDuelRematchButton(room);
      }
    }
  }

  async function createPvpRoom() {
    ensureAudio();
    showPvpError('');
    state.playerName = els.pvpName.value.trim().slice(0, 18);
    saveSharedPrefs();

    els.btnStart.disabled = true;
    try {
      const data = await apiPost('/api/wordle/create', {
        name: state.playerName || 'Host'
      });
      state.pvp.playerId = data.playerId;
      state.pvp.code = data.room.code;
      state.pvp.room = data.room;
      els.lobbyShareStatus.textContent = '\u00A0';
      connectStream(data.room.code, data.playerId);
      handleRoomUpdate(data.room);
    } catch (err) {
      showPvpError(err.message || 'Could not create room.');
    } finally {
      els.btnStart.disabled = false;
    }
  }

  async function joinPvpRoom() {
    ensureAudio();
    showPvpError('');
    const code = els.pvpJoinCode.value.replace(/\D/g, '').slice(0, 4);
    if (code.length !== 4) {
      showPvpError('Enter a valid 4-digit room code.');
      return;
    }
    state.playerName = els.pvpName.value.trim().slice(0, 18);
    saveSharedPrefs();

    els.btnPvpJoin.disabled = true;
    try {
      const data = await apiPost('/api/wordle/join', {
        code,
        name: state.playerName || 'Friend'
      });
      state.pvp.playerId = data.playerId;
      state.pvp.code = data.room.code;
      state.pvp.room = data.room;
      els.lobbyShareStatus.textContent = '\u00A0';
      connectStream(data.room.code, data.playerId);
      handleRoomUpdate(data.room);
    } catch (err) {
      showPvpError(err.message || 'Could not join room.');
    } finally {
      els.btnPvpJoin.disabled = false;
    }
  }

  function leavePvpRoom(goToSetup = true) {
    const code = state.pvp.code;
    const playerId = state.pvp.playerId;
    closeStream();
    state.game = null;
    state.pvp.code = null;
    state.pvp.playerId = null;
    state.pvp.room = null;
    state.pvp.startedAtToken = null;

    if (code && playerId) {
      fetch('/api/wordle/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, playerId })
      }).catch(() => {});
    }
    if (goToSetup) showView('setup');
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    function toggleTheme() {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      playTone('tap');
      applyTheme();
      saveSharedPrefs();
    }

    function toggleSound() {
      state.sound = !state.sound;
      applySoundUI();
      if (state.sound) {
        ensureAudio();
        playTone('tap');
      }
      saveSharedPrefs();
    }

    els.btnTheme.addEventListener('click', toggleTheme);
    els.btnSound.addEventListener('click', toggleSound);
    els.btnGameSound.addEventListener('click', toggleSound);

    els.modeTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        playTone('tap');
        showPvpError('');
        setPlayMode(tab.dataset.mode);
      });
    });

    els.pvpName.addEventListener('input', () => {
      state.playerName = els.pvpName.value.slice(0, 18);
      saveSharedPrefs();
    });

    els.pvpJoinCode.addEventListener('input', () => {
      els.pvpJoinCode.value = els.pvpJoinCode.value.replace(/\D/g, '').slice(0, 4);
      showPvpError('');
    });

    els.pvpJoinCode.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        joinPvpRoom();
      }
    });

    els.btnPvpJoin.addEventListener('click', joinPvpRoom);

    els.btnStart.addEventListener('click', () => {
      if (state.playMode === 'pvp') {
        createPvpRoom();
      } else {
        startSoloGame();
      }
    });

    // Lobby buttons
    els.btnLobbyLeave.addEventListener('click', () => leavePvpRoom(true));

    els.btnCopyCode.addEventListener('click', async () => {
      if (!state.pvp.code) return;
      try {
        await navigator.clipboard.writeText(state.pvp.code);
        els.lobbyShareStatus.textContent = `Copied room code ${state.pvp.code}`;
      } catch (_) {
        els.lobbyShareStatus.textContent = `Room code: ${state.pvp.code}`;
      }
    });

    els.btnShareLink.addEventListener('click', async () => {
      if (!state.pvp.code) return;
      const inviteUrl = `${window.location.origin}/wordle?room=${state.pvp.code}`;
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Kanso 1v1 Wordle Duel',
            text: `Join my 1v1 Wordle duel! Room code: ${state.pvp.code}`,
            url: inviteUrl
          });
          els.lobbyShareStatus.textContent = 'Invite shared';
          return;
        } catch (_) {}
      }
      try {
        await navigator.clipboard.writeText(inviteUrl);
        els.lobbyShareStatus.textContent = 'Invite link copied to clipboard';
      } catch (_) {
        els.lobbyShareStatus.textContent = inviteUrl;
      }
    });

    els.btnPvpStart.addEventListener('click', async () => {
      if (!state.pvp.code || !state.pvp.playerId) return;
      els.btnPvpStart.disabled = true;
      try {
        await apiPost('/api/wordle/start', {
          code: state.pvp.code,
          playerId: state.pvp.playerId
        });
      } catch (_) {
        els.btnPvpStart.disabled = false;
      }
    });

    // Game HUD
    els.btnExit.addEventListener('click', () => {
      if (state.game && state.game.isDuel) {
        leavePvpRoom(true);
      } else {
        state.game = null;
        showView('setup');
      }
    });

    els.btnGiveUp.addEventListener('click', () => {
      if (state.game && !state.game.isDuel) {
        finishSoloRound(false, true);
      }
    });

    // Summary buttons
    els.btnSumSetup.addEventListener('click', () => showView('setup'));
    els.btnNextWord.addEventListener('click', startSoloGame);
    els.btnDuelLeave.addEventListener('click', () => leavePvpRoom(true));
    els.btnDuelRematch.addEventListener('click', async () => {
      if (!state.pvp.code || !state.pvp.playerId) return;
      els.btnDuelRematch.disabled = true;
      els.btnDuelRematch.textContent = 'Waiting for friend…';
      try {
        const data = await apiPost('/api/wordle/rematch', {
          code: state.pvp.code,
          playerId: state.pvp.playerId
        });
        handleRoomUpdate(data.room);
      } catch (_) {
        els.btnDuelRematch.disabled = false;
        els.btnDuelRematch.textContent = 'Rematch';
      }
    });

    // Zero-lag built-in QWERTY keyboard
    els.keyboard.addEventListener('pointerdown', (e) => {
      const keyBtn = e.target.closest('.w-key');
      if (!keyBtn) return;
      e.preventDefault();
      keyBtn.classList.add('is-pressed');
      handleWordleKey(keyBtn.dataset.key);
    });

    els.keyboard.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      const keyBtn = e.target.closest('.w-key');
      if (!keyBtn) return;
      handleWordleKey(keyBtn.dataset.key);
    });

    const releaseKeys = () => {
      els.keyboard.querySelectorAll('.w-key.is-pressed').forEach((el) => {
        el.classList.remove('is-pressed');
      });
    };

    window.addEventListener('pointerup', releaseKeys);
    window.addEventListener('pointercancel', releaseKeys);
    els.keyboard.addEventListener('pointerleave', releaseKeys);

    // Physical keyboard support
    window.addEventListener('keydown', (e) => {
      if (state.view !== 'game') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k === 'enter') {
        e.preventDefault();
        handleWordleKey('enter');
      } else if (k === 'backspace') {
        e.preventDefault();
        handleWordleKey('backspace');
      } else if (/^[a-z]$/.test(k)) {
        e.preventDefault();
        const btn = els.keyboard.querySelector(`.w-key[data-key="${k}"]`);
        if (btn) {
          btn.classList.add('is-pressed');
          setTimeout(() => btn.classList.remove('is-pressed'), 70);
        }
        handleWordleKey(k);
      }
    });

    window.addEventListener('pagehide', () => {
      if (state.pvp.code && state.pvp.playerId && navigator.sendBeacon) {
        const blob = new Blob(
          [JSON.stringify({ code: state.pvp.code, playerId: state.pvp.playerId })],
          { type: 'application/json' }
        );
        navigator.sendBeacon('/api/wordle/leave', blob);
      }
    });
  }

  // ==================== INIT ====================
  loadPrefs();
  applyTheme();
  applySoundUI();
  bindEvents();
  initDictionary();

  const urlRoom = new URLSearchParams(window.location.search).get('room');
  if (urlRoom && /^\d{4}$/.test(urlRoom.trim())) {
    els.pvpJoinCode.value = urlRoom.trim();
    setPlayMode('pvp');
  } else {
    renderSetup();
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
