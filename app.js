(() => {
  'use strict';

  const STORAGE_KEY = 'kanso_math_v1';

  const OP_META = {
    '+': { symbol: '+', name: 'Addition' },
    '-': { symbol: '−', name: 'Subtraction' },
    '*': { symbol: '×', name: 'Multiplication' },
    '/': { symbol: '÷', name: 'Division' }
  };

  const DIGIT_LABELS = {
    1: 'Up to 1 digit (2–9)',
    2: 'Up to 2 digits (1–99)',
    3: 'Up to 3 digits (1–999)',
    4: 'Up to 4 digits (1–9999)'
  };

  const FORMAT_LABELS = {
    sprint15: 'First to 15',
    blitz30: '30s Blitz',
    blitz60: '60s Blitz'
  };

  const state = {
    view: 'start',
    previousView: 'start',
    playMode: 'solo', // 'solo' | 'pvp'
    config: {
      ops: ['+', '-', '*', '/'],
      maxDigits: 2,
      autoSubmit: true,
      showTimer: true,
      sound: true,
      theme: 'light',
      playerName: '',
      pvpFormat: 'sprint15'
    },
    tipsFilter: 'all',
    session: null,
    lastSession: null,
    pvp: {
      playerId: null,
      code: null,
      room: null,
      stream: null,
      clockOffsetMs: 0,
      countdownInterval: null,
      matchStartedSeed: null
    }
  };

  // DOM Cache
  const els = {
    views: {
      start: document.getElementById('view-start'),
      lobby: document.getElementById('view-pvp-lobby'),
      session: document.getElementById('view-session'),
      summary: document.getElementById('view-summary'),
      tips: document.getElementById('view-tips')
    },
    modeTabs: Array.from(document.querySelectorAll('.mode-tab')),
    pvpEntryCard: document.getElementById('pvp-entry-card'),
    pvpNameInput: document.getElementById('pvp-name'),
    pvpJoinCodeInput: document.getElementById('pvp-join-code'),
    btnPvpJoin: document.getElementById('btn-pvp-join'),
    pvpEntryError: document.getElementById('pvp-entry-error'),
    formatPills: Array.from(document.querySelectorAll('.format-pill')),
    rowShowTimer: document.getElementById('row-show-timer'),
    btnStartLabel: document.getElementById('btn-start-label'),

    opCards: Array.from(document.querySelectorAll('.op-card')),
    btnOpsAll: document.getElementById('btn-ops-all'),
    digitPills: Array.from(document.querySelectorAll('.digit-pill')),
    digitRangeLabel: document.getElementById('digit-range-label'),
    examplePreview: document.getElementById('example-preview'),
    toggleAutoSubmit: document.getElementById('toggle-auto-submit'),
    toggleShowTimer: document.getElementById('toggle-show-timer'),
    lastSessionBanner: document.getElementById('last-session-banner'),
    lastSessionText: document.getElementById('last-session-text'),
    btnStartSession: document.getElementById('btn-start-session'),
    btnOpenTips: document.getElementById('btn-open-tips'),
    btnOpenTipsTop: document.getElementById('btn-open-tips-top'),
    btnTheme: document.getElementById('btn-theme'),
    btnTipsTheme: document.getElementById('btn-tips-theme'),
    btnSound: document.getElementById('btn-sound'),
    btnSessionSound: document.getElementById('btn-session-sound'),

    // PvP Lobby
    btnPvpLeave: document.getElementById('btn-pvp-leave'),
    lobbyCode: document.getElementById('lobby-code'),
    lobbyRules: document.getElementById('lobby-rules'),
    btnCopyCode: document.getElementById('btn-copy-code'),
    btnShareLink: document.getElementById('btn-share-link'),
    lobbyShareStatus: document.getElementById('lobby-share-status'),
    lobbyPlayers: document.getElementById('lobby-players'),
    lobbyCountdown: document.getElementById('lobby-countdown'),
    lobbyCountdownNum: document.getElementById('lobby-countdown-num'),
    btnPvpStart: document.getElementById('btn-pvp-start'),
    lobbyGuestNote: document.getElementById('lobby-guest-note'),

    // Session
    btnEndSession: document.getElementById('btn-end-session'),
    btnSkipProblem: document.getElementById('btn-skip-problem'),
    soloHudStats: document.getElementById('solo-hud-stats'),
    statSolved: document.getElementById('stat-solved'),
    statStreak: document.getElementById('stat-streak'),
    statTimer: document.getElementById('stat-timer'),
    statTimerWrap: document.getElementById('stat-timer-wrap'),
    statTimerSep: document.getElementById('stat-timer-sep'),
    duelHudCenter: document.getElementById('duel-hud-center'),
    duelTimer: document.getElementById('duel-timer'),
    duelScoreboard: document.getElementById('duel-scoreboard'),
    duelMeName: document.getElementById('duel-me-name'),
    duelMeScore: document.getElementById('duel-me-score'),
    duelMeFill: document.getElementById('duel-me-fill'),
    duelOppName: document.getElementById('duel-opp-name'),
    duelOppScore: document.getElementById('duel-opp-score'),
    duelOppFill: document.getElementById('duel-opp-fill'),

    streakBadge: document.getElementById('streak-badge'),
    streakBadgeText: document.getElementById('streak-badge-text'),
    problemCard: document.getElementById('problem-card'),
    problemExpression: document.getElementById('problem-expression'),
    answerBox: document.getElementById('answer-box'),
    answerText: document.getElementById('answer-text'),
    sessionFeedback: document.getElementById('session-feedback'),
    keypad: document.getElementById('keypad'),

    // Summary
    summaryKicker: document.getElementById('summary-kicker'),
    summaryHeadline: document.getElementById('summary-headline'),
    summaryMeta: document.getElementById('summary-meta'),
    sumDuelSection: document.getElementById('sum-duel-section'),
    duelCardMe: document.getElementById('duel-card-me'),
    duelCardOpp: document.getElementById('duel-card-opp'),
    duelResMeName: document.getElementById('duel-res-me-name'),
    duelResMeSolved: document.getElementById('duel-res-me-solved'),
    duelResMeAcc: document.getElementById('duel-res-me-acc'),
    duelResMeAvg: document.getElementById('duel-res-me-avg'),
    duelResOppName: document.getElementById('duel-res-opp-name'),
    duelResOppSolved: document.getElementById('duel-res-opp-solved'),
    duelResOppAcc: document.getElementById('duel-res-opp-acc'),
    duelResOppAvg: document.getElementById('duel-res-opp-avg'),

    sumSolved: document.getElementById('sum-solved'),
    sumAccuracy: document.getElementById('sum-accuracy'),
    sumAvgTime: document.getElementById('sum-avg-time'),
    sumBestStreak: document.getElementById('sum-best-streak'),
    sumPaceBar: document.getElementById('sum-pace-bar'),
    sumPace: document.getElementById('sum-pace'),
    sumBreakdownSection: document.getElementById('sum-breakdown-section'),
    sumBreakdown: document.getElementById('sum-breakdown'),
    sumReviewSection: document.getElementById('sum-review-section'),
    sumReview: document.getElementById('sum-review'),
    summaryFooterSolo: document.getElementById('summary-footer-solo'),
    summaryFooterDuel: document.getElementById('summary-footer-duel'),
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnBackStart: document.getElementById('btn-back-start'),
    btnSummaryTips: document.getElementById('btn-summary-tips'),
    btnDuelExit: document.getElementById('btn-duel-exit'),
    btnDuelTips: document.getElementById('btn-duel-tips'),
    btnDuelRematch: document.getElementById('btn-duel-rematch'),

    // Tips
    btnTipsBack: document.getElementById('btn-tips-back'),
    btnTipsPractice: document.getElementById('btn-tips-practice'),
    tipsFilters: document.getElementById('tips-filters'),
    tipsList: document.getElementById('tips-list')
  };

  // ==================== AUDIO ENGINE (ZERO LATENCY WEB AUDIO) ====================
  let audioCtx = null;

  function ensureAudio() {
    if (!state.config.sound) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(type) {
    if (!state.config.sound) return;
    const ctx = ensureAudio();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'tap') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.025);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      osc.start(now);
      osc.stop(now + 0.03);
    } else if (type === 'correct') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.045);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === 'wrong') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(165, now + 0.11);
      gain.gain.setValueAtTime(0.075, now);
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

  // ==================== STORAGE ====================
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.config) {
          const ops = Array.isArray(parsed.config.ops) && parsed.config.ops.length
            ? parsed.config.ops.filter((op) => OP_META[op])
            : ['+', '-', '*', '/'];
          state.config.ops = ops.length ? ops : ['+'];
          if ([1, 2, 3, 4].includes(parsed.config.maxDigits)) {
            state.config.maxDigits = parsed.config.maxDigits;
          }
          if (typeof parsed.config.autoSubmit === 'boolean') {
            state.config.autoSubmit = parsed.config.autoSubmit;
          }
          if (typeof parsed.config.showTimer === 'boolean') {
            state.config.showTimer = parsed.config.showTimer;
          }
          if (typeof parsed.config.sound === 'boolean') {
            state.config.sound = parsed.config.sound;
          }
          if (parsed.config.theme === 'dark' || parsed.config.theme === 'light') {
            state.config.theme = parsed.config.theme;
          }
          if (typeof parsed.config.playerName === 'string') {
            state.config.playerName = parsed.config.playerName.slice(0, 18);
          }
          if (FORMAT_LABELS[parsed.config.pvpFormat]) {
            state.config.pvpFormat = parsed.config.pvpFormat;
          }
        }
        if (parsed.lastSession) {
          state.lastSession = parsed.lastSession;
        }
      } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        state.config.theme = 'dark';
      }
    } catch (_) {}
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        config: state.config,
        lastSession: state.lastSession
      }));
    } catch (_) {}
  }

  // ==================== SEEDED & RANDOM MATH GENERATOR ====================
  function createRng(seed) {
    if (typeof seed !== 'number' || !Number.isFinite(seed)) {
      return Math.random;
    }
    let t = seed >>> 0;
    return () => {
      t += 0x6D2B79F5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randInt(min, max, rng = Math.random) {
    return Math.floor(rng() * (max - min + 1)) + min;
  }

  function maxForDigits(digits) {
    return Math.pow(10, digits) - 1;
  }

  function generateProblem(ops, maxDigits, prevKey, rng = Math.random) {
    const cap = maxForDigits(maxDigits);
    const minAdd = maxDigits === 1 ? 1 : 4;
    let attempt = 0;

    while (attempt < 15) {
      attempt++;
      const op = ops[randInt(0, ops.length - 1, rng)];
      let a = 0;
      let b = 0;
      let answer = 0;

      if (op === '+') {
        a = randInt(minAdd, cap, rng);
        b = randInt(minAdd, cap, rng);
        answer = a + b;
      } else if (op === '-') {
        a = randInt(minAdd + 1, cap, rng);
        b = randInt(maxDigits === 1 ? 1 : 2, a - (maxDigits === 1 ? 0 : 1), rng);
        if (b < 1) b = 1;
        if (a < b) [a, b] = [b, a];
        answer = a - b;
      } else if (op === '*') {
        if (maxDigits === 1) {
          a = randInt(2, 9, rng);
          b = randInt(2, 9, rng);
        } else if (maxDigits === 2) {
          const twoByTwo = rng() < 0.45;
          a = randInt(11, 99, rng);
          b = twoByTwo ? randInt(11, 99, rng) : randInt(2, 9, rng);
          if (rng() < 0.5) [a, b] = [b, a];
        } else if (maxDigits === 3) {
          const mode = rng();
          if (mode < 0.55) {
            a = randInt(12, 999, rng);
            b = randInt(2, 19, rng);
          } else {
            a = randInt(12, 299, rng);
            b = randInt(11, 99, rng);
          }
          if (rng() < 0.4) [a, b] = [b, a];
        } else {
          const mode = rng();
          if (mode < 0.6) {
            a = randInt(100, 9999, rng);
            b = randInt(2, 19, rng);
          } else {
            a = randInt(25, 999, rng);
            b = randInt(12, 99, rng);
          }
        }
        answer = a * b;
      } else if (op === '/') {
        if (maxDigits === 1) {
          b = randInt(2, 9, rng);
          const maxQ = Math.floor(9 / b);
          answer = randInt(1, Math.max(1, maxQ), rng);
          a = b * answer;
        } else {
          const maxDivisor = maxDigits === 2 ? 19 : maxDigits === 3 ? 49 : 99;
          b = randInt(2, Math.min(cap, maxDivisor), rng);
          const minQ = maxDigits === 2 ? 2 : 3;
          const maxQ = Math.max(minQ, Math.floor(cap / b));
          answer = randInt(minQ, maxQ, rng);
          a = b * answer;
        }
      }

      const key = `${a}${op}${b}`;
      if (key !== prevKey || attempt >= 14) {
        return {
          a,
          b,
          op,
          answer,
          answerStr: String(answer),
          expression: `${a} ${OP_META[op].symbol} ${b}`,
          key
        };
      }
    }
  }

  // ==================== VIEW & THEME MANAGEMENT ====================
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.config.theme);
    const isDark = state.config.theme === 'dark';
    els.btnTheme.setAttribute('aria-pressed', String(isDark));
    els.btnTipsTheme.setAttribute('aria-pressed', String(isDark));
  }

  function applySoundUI() {
    const on = String(state.config.sound);
    els.btnSound.setAttribute('aria-pressed', on);
    els.btnSessionSound.setAttribute('aria-pressed', on);
  }

  function showView(name) {
    state.previousView = state.view;
    state.view = name;
    Object.entries(els.views).forEach(([key, node]) => {
      node.hidden = key !== name;
    });
    if (name === 'start') {
      renderStartUI();
    } else if (name === 'tips') {
      renderTips();
    } else if (name === 'summary' && state.pvp.room && state.pvp.room.status === 'finished') {
      updateRematchButton(state.pvp.room);
    }
  }

  // ==================== START SCREEN ====================
  function setPlayMode(mode) {
    state.playMode = mode === 'pvp' ? 'pvp' : 'solo';
    els.modeTabs.forEach((tab) => {
      const active = tab.dataset.mode === state.playMode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    renderStartUI();
  }

  function showPvpError(msg) {
    if (!msg) {
      els.pvpEntryError.hidden = true;
      els.pvpEntryError.textContent = '';
      return;
    }
    els.pvpEntryError.hidden = false;
    els.pvpEntryError.textContent = msg;
  }

  function renderStartUI() {
    const isPvp = state.playMode === 'pvp';
    els.pvpEntryCard.hidden = !isPvp;
    els.rowShowTimer.hidden = isPvp;
    els.btnStartLabel.textContent = isPvp ? 'Create 4-Digit Room' : 'Start Session';
    els.pvpNameInput.value = state.config.playerName;

    els.formatPills.forEach((pill) => {
      const selected = pill.dataset.format === state.config.pvpFormat;
      pill.classList.toggle('is-selected', selected);
      pill.setAttribute('aria-checked', String(selected));
    });

    els.opCards.forEach((card) => {
      const selected = state.config.ops.includes(card.dataset.op);
      card.classList.toggle('is-selected', selected);
      card.setAttribute('aria-pressed', String(selected));
    });

    const allSelected = state.config.ops.length === 4;
    els.btnOpsAll.textContent = allSelected ? 'All active' : 'Select all';

    els.digitPills.forEach((pill) => {
      const val = Number(pill.dataset.digits);
      const selected = state.config.maxDigits === val;
      pill.classList.toggle('is-selected', selected);
      pill.setAttribute('aria-checked', String(selected));
    });

    els.digitRangeLabel.textContent = DIGIT_LABELS[state.config.maxDigits];
    els.toggleAutoSubmit.checked = state.config.autoSubmit;
    els.toggleShowTimer.checked = state.config.showTimer;

    const samples = state.config.ops.map((op) => generateProblem([op], state.config.maxDigits, '').expression);
    els.examplePreview.textContent = samples.join('  ·  ');

    if (state.lastSession && !isPvp) {
      const s = state.lastSession;
      els.lastSessionBanner.hidden = false;
      els.lastSessionText.textContent =
        `Last session: ${s.solved} solved · ${s.accuracy}% accuracy · ${s.avgSeconds}s avg`;
    } else {
      els.lastSessionBanner.hidden = true;
    }
  }

  function toggleOperation(op) {
    const idx = state.config.ops.indexOf(op);
    if (idx !== -1) {
      if (state.config.ops.length === 1) {
        haptic(12);
        return;
      }
      state.config.ops.splice(idx, 1);
    } else {
      state.config.ops.push(op);
      const order = ['+', '-', '*', '/'];
      state.config.ops.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }
    playTone('tap');
    saveState();
    renderStartUI();
  }

  // ==================== PVP API & LIVE SYNC ====================
  async function apiPost(path, payload) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Request failed');
    }
    return data;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function closePvpStream() {
    if (state.pvp.stream) {
      state.pvp.stream.close();
      state.pvp.stream = null;
    }
    if (state.pvp.countdownInterval) {
      clearInterval(state.pvp.countdownInterval);
      state.pvp.countdownInterval = null;
    }
  }

  function connectRoomStream(code, playerId) {
    closePvpStream();
    const url = `/api/pvp/stream?code=${encodeURIComponent(code)}&playerId=${encodeURIComponent(playerId)}`;
    const es = new EventSource(url);
    state.pvp.stream = es;

    es.addEventListener('room', (evt) => {
      try {
        const room = JSON.parse(evt.data);
        handleRoomUpdate(room);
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
    const opSymbols = room.config.ops.map((op) => OP_META[op].symbol).join(' ');
    els.lobbyRules.textContent = `${FORMAT_LABELS[room.config.format]} · ${room.config.maxDigits}-digit · ${opSymbols}`;

    const slots = [...room.players];
    const rowsHtml = slots.map((p) => {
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

    if (slots.length < 2) {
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
    const readyToStart = room.players.length >= 2 && room.status === 'waiting';

    if (room.status === 'countdown') {
      els.lobbyCountdown.hidden = false;
      els.btnPvpStart.hidden = true;
      els.lobbyGuestNote.hidden = true;
    } else {
      els.lobbyCountdown.hidden = true;
      els.btnPvpStart.hidden = !isHost;
      els.btnPvpStart.disabled = !readyToStart;
      els.btnPvpStart.textContent = readyToStart ? 'Start Duel' : 'Waiting for friend…';
      els.lobbyGuestNote.hidden = isHost;
    }
  }

  function startCountdownTick(room) {
    if (state.pvp.countdownInterval) {
      clearInterval(state.pvp.countdownInterval);
    }
    const updateNum = () => {
      const serverNow = Date.now() + state.pvp.clockOffsetMs;
      const remainingMs = Math.max(0, (room.countdownEndsAt || serverNow) - serverNow);
      const sec = Math.max(1, Math.ceil(remainingMs / 1000));
      els.lobbyCountdownNum.textContent = String(sec);
    };
    updateNum();
    state.pvp.countdownInterval = setInterval(updateNum, 100);
  }

  function updateDuelScoreboard(room) {
    if (!room) return;
    const { me, opp } = getMeAndOpp(room);
    const myScore = state.session ? state.session.solved : (me ? me.solved : 0);
    const oppScore = opp ? opp.solved : 0;

    els.duelMeName.textContent = me ? me.name : 'You';
    els.duelOppName.textContent = opp ? opp.name : 'Friend';
    els.duelMeScore.textContent = String(myScore);
    els.duelOppScore.textContent = String(oppScore);

    if (room.config.format === 'sprint15') {
      const target = room.config.targetSolved || 15;
      els.duelMeFill.style.width = `${Math.min(100, Math.round((myScore / target) * 100))}%`;
      els.duelOppFill.style.width = `${Math.min(100, Math.round((oppScore / target) * 100))}%`;
    } else {
      const maxScore = Math.max(1, myScore, oppScore);
      els.duelMeFill.style.width = `${Math.round((myScore / maxScore) * 100)}%`;
      els.duelOppFill.style.width = `${Math.round((oppScore / maxScore) * 100)}%`;
    }
  }

  function handleRoomUpdate(room) {
    if (typeof room.serverNow === 'number') {
      state.pvp.clockOffsetMs = room.serverNow - Date.now();
    }
    state.pvp.room = room;

    if (room.status === 'waiting') {
      state.pvp.matchStartedSeed = null;
      if (state.view !== 'lobby') {
        showView('lobby');
      }
      renderLobby(room);
    } else if (room.status === 'countdown') {
      if (state.view !== 'lobby') {
        showView('lobby');
      }
      renderLobby(room);
      startCountdownTick(room);
    } else if (room.status === 'playing') {
      if (state.pvp.countdownInterval) {
        clearInterval(state.pvp.countdownInterval);
        state.pvp.countdownInterval = null;
      }
      if (state.pvp.matchStartedSeed !== room.seed) {
        state.pvp.matchStartedSeed = room.seed;
        startDuelSession(room);
      } else if (state.view === 'session') {
        updateDuelScoreboard(room);
      }
    } else if (room.status === 'finished') {
      if (state.pvp.countdownInterval) {
        clearInterval(state.pvp.countdownInterval);
        state.pvp.countdownInterval = null;
      }
      if (state.view === 'session' || state.view === 'lobby') {
        finishDuelSession(room);
      } else if (state.view === 'summary') {
        updateRematchButton(room);
      }
    }
  }

  async function createPvpRoom() {
    ensureAudio();
    showPvpError('');
    state.config.playerName = els.pvpNameInput.value.trim().slice(0, 18);
    saveState();

    els.btnStartSession.disabled = true;
    try {
      const data = await apiPost('/api/pvp/create', {
        name: state.config.playerName || 'Host',
        ops: state.config.ops,
        maxDigits: state.config.maxDigits,
        format: state.config.pvpFormat
      });
      state.pvp.playerId = data.playerId;
      state.pvp.code = data.room.code;
      state.pvp.room = data.room;
      els.lobbyShareStatus.textContent = '\u00A0';
      connectRoomStream(data.room.code, data.playerId);
      handleRoomUpdate(data.room);
    } catch (err) {
      showPvpError(err.message || 'Could not create room.');
    } finally {
      els.btnStartSession.disabled = false;
    }
  }

  async function joinPvpRoom() {
    ensureAudio();
    showPvpError('');
    const code = els.pvpJoinCodeInput.value.replace(/\D/g, '').slice(0, 4);
    if (code.length !== 4) {
      showPvpError('Enter a valid 4-digit room code.');
      return;
    }
    state.config.playerName = els.pvpNameInput.value.trim().slice(0, 18);
    saveState();

    els.btnPvpJoin.disabled = true;
    try {
      const data = await apiPost('/api/pvp/join', {
        code,
        name: state.config.playerName || 'Friend'
      });
      state.pvp.playerId = data.playerId;
      state.pvp.code = data.room.code;
      state.pvp.room = data.room;
      els.lobbyShareStatus.textContent = '\u00A0';
      connectRoomStream(data.room.code, data.playerId);
      handleRoomUpdate(data.room);
    } catch (err) {
      showPvpError(err.message || 'Could not join room.');
    } finally {
      els.btnPvpJoin.disabled = false;
    }
  }

  async function leavePvpRoom(goToStart = true) {
    const code = state.pvp.code;
    const playerId = state.pvp.playerId;
    clearTimers();
    closePvpStream();
    state.session = null;
    state.pvp.code = null;
    state.pvp.playerId = null;
    state.pvp.room = null;
    state.pvp.matchStartedSeed = null;

    if (code && playerId) {
      fetch('/api/pvp/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, playerId })
      }).catch(() => {});
    }
    if (goToStart) {
      showView('start');
    }
  }

  function pushDuelProgress(finished = false) {
    const sess = state.session;
    if (!sess || !sess.isDuel || !state.pvp.code || !state.pvp.playerId) return;

    const solvedRecords = sess.records.filter((r) => !r.skipped);
    const avgMs = solvedRecords.length > 0
      ? solvedRecords.reduce((acc, r) => acc + r.elapsedMs, 0) / solvedRecords.length
      : 0;

    fetch('/api/pvp/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: state.pvp.code,
        playerId: state.pvp.playerId,
        solved: sess.solved,
        firstTrySolved: sess.firstTrySolved,
        attempted: sess.solved + sess.skipped,
        streak: sess.streak,
        bestStreak: sess.bestStreak,
        avgMs,
        finished
      })
    }).catch(() => {});
  }

  // ==================== SESSION ENGINE ====================
  let timerInterval = null;
  let advanceTimeout = null;
  let feedbackTimeout = null;

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${String(sec).padStart(2, '0')}`;
  }

  function clearTimers() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    if (advanceTimeout) {
      clearTimeout(advanceTimeout);
      advanceTimeout = null;
    }
    if (feedbackTimeout) {
      clearTimeout(feedbackTimeout);
      feedbackTimeout = null;
    }
  }

  function startSession() {
    if (state.playMode === 'pvp') {
      createPvpRoom();
      return;
    }

    ensureAudio();
    clearTimers();

    const now = performance.now();
    state.session = {
      isDuel: false,
      rng: Math.random,
      ops: [...state.config.ops],
      maxDigits: state.config.maxDigits,
      autoSubmit: state.config.autoSubmit,
      startTime: now,
      problemStartTime: now,
      solved: 0,
      firstTrySolved: 0,
      skipped: 0,
      streak: 0,
      bestStreak: 0,
      records: [],
      currentProblem: null,
      currentTyped: '',
      currentMistakes: 0,
      transitioning: false
    };

    els.btnEndSession.textContent = 'End';
    els.soloHudStats.hidden = false;
    els.duelHudCenter.hidden = true;
    els.duelScoreboard.hidden = true;
    els.statTimerWrap.hidden = !state.config.showTimer;
    els.statTimerSep.hidden = !state.config.showTimer;
    els.statTimer.textContent = '0:00';

    showView('session');
    nextProblem(false);
    updateSessionHUD();

    timerInterval = setInterval(() => {
      if (!state.session || state.view !== 'session') return;
      els.statTimer.textContent = formatDuration(performance.now() - state.session.startTime);
    }, 250);
  }

  function startDuelSession(room) {
    ensureAudio();
    clearTimers();

    const now = performance.now();
    state.session = {
      isDuel: true,
      duelFormat: room.config.format,
      targetSolved: room.config.targetSolved || 0,
      endsAt: room.endsAt,
      rng: createRng(room.seed),
      ops: [...room.config.ops],
      maxDigits: room.config.maxDigits,
      autoSubmit: state.config.autoSubmit,
      startTime: now,
      problemStartTime: now,
      solved: 0,
      firstTrySolved: 0,
      skipped: 0,
      streak: 0,
      bestStreak: 0,
      records: [],
      currentProblem: null,
      currentTyped: '',
      currentMistakes: 0,
      transitioning: false,
      sentFinal: false
    };

    els.btnEndSession.textContent = 'Leave';
    els.soloHudStats.hidden = true;
    els.duelHudCenter.hidden = false;
    els.duelScoreboard.hidden = false;
    els.duelTimer.classList.remove('is-low');

    showView('session');
    nextProblem(false);
    updateSessionHUD();
    updateDuelScoreboard(room);

    const tickDuelTimer = () => {
      const sess = state.session;
      if (!sess || !sess.isDuel || state.view !== 'session') return;
      if (sess.endsAt) {
        const serverNow = Date.now() + state.pvp.clockOffsetMs;
        const remainingMs = Math.max(0, sess.endsAt - serverNow);
        const secLeft = Math.ceil(remainingMs / 1000);
        const min = Math.floor(secLeft / 60);
        const sec = secLeft % 60;
        els.duelTimer.textContent = `${min}:${String(sec).padStart(2, '0')}`;
        els.duelTimer.classList.toggle('is-low', secLeft <= 10);
        if (remainingMs <= 0 && !sess.sentFinal) {
          sess.sentFinal = true;
          pushDuelProgress(true);
        }
      } else {
        els.duelTimer.textContent = formatDuration(performance.now() - sess.startTime);
      }
    };

    tickDuelTimer();
    timerInterval = setInterval(tickDuelTimer, 200);
  }

  function nextProblem(animate = true) {
    const sess = state.session;
    if (!sess) return;

    const prevKey = sess.currentProblem ? sess.currentProblem.key : '';
    sess.currentProblem = generateProblem(sess.ops, sess.maxDigits, prevKey, sess.rng);
    sess.currentTyped = '';
    sess.currentMistakes = 0;
    sess.problemStartTime = performance.now();
    sess.transitioning = false;

    els.problemExpression.textContent = sess.currentProblem.expression;
    els.answerText.textContent = '';
    els.answerBox.classList.remove('has-value', 'is-correct', 'is-wrong');

    if (animate) {
      els.problemCard.classList.remove('is-entering');
      void els.problemCard.offsetWidth;
      els.problemCard.classList.add('is-entering');
    }
  }

  function updateSessionHUD() {
    const sess = state.session;
    if (!sess) return;

    if (sess.isDuel) {
      updateDuelScoreboard(state.pvp.room);
    } else {
      els.statSolved.textContent = String(sess.solved);
      els.statStreak.textContent = String(sess.streak);
    }

    if (sess.streak >= 10) {
      els.streakBadge.classList.add('is-hot');
      els.streakBadgeText.textContent = `${sess.streak} in a row · Calm flow`;
    } else if (sess.streak >= 4) {
      els.streakBadge.classList.add('is-hot');
      els.streakBadgeText.textContent = `${sess.streak} streak`;
    } else {
      els.streakBadge.classList.remove('is-hot');
      els.streakBadgeText.textContent = sess.isDuel
        ? (sess.duelFormat === 'sprint15' ? `Race to ${sess.targetSolved}` : FORMAT_LABELS[sess.duelFormat])
        : 'Steady focus';
    }
  }

  function setFeedback(msg, kind = '') {
    if (feedbackTimeout) {
      clearTimeout(feedbackTimeout);
      feedbackTimeout = null;
    }
    els.sessionFeedback.textContent = msg || '\u00A0';
    els.sessionFeedback.className = 'session-feedback' + (kind ? ` is-${kind}` : '');
    if (msg) {
      feedbackTimeout = setTimeout(() => {
        els.sessionFeedback.textContent = '\u00A0';
        els.sessionFeedback.className = 'session-feedback';
      }, 1500);
    }
  }

  function completeCurrentProblem() {
    const sess = state.session;
    if (!sess || sess.transitioning) return;

    const elapsedMs = Math.max(80, Math.round(performance.now() - sess.problemStartTime));
    const firstTry = sess.currentMistakes === 0;

    sess.solved += 1;
    if (firstTry) {
      sess.firstTrySolved += 1;
      sess.streak += 1;
      if (sess.streak > sess.bestStreak) {
        sess.bestStreak = sess.streak;
      }
    } else {
      sess.streak = 0;
    }

    sess.records.push({
      expression: sess.currentProblem.expression,
      answer: sess.currentProblem.answer,
      op: sess.currentProblem.op,
      elapsedMs,
      mistakes: sess.currentMistakes,
      skipped: false
    });

    sess.transitioning = true;
    els.answerBox.classList.remove('is-wrong');
    els.answerBox.classList.add('is-correct');
    playTone('correct');
    haptic(8);
    updateSessionHUD();

    if (sess.isDuel) {
      const reachedSprint = sess.duelFormat === 'sprint15' && sess.solved >= sess.targetSolved;
      pushDuelProgress(reachedSprint);
      if (reachedSprint) {
        return;
      }
    }

    advanceTimeout = setTimeout(() => {
      advanceTimeout = null;
      if (state.session && state.view === 'session') {
        nextProblem(true);
      }
    }, 95);
  }

  function handleWrongAttempt() {
    const sess = state.session;
    if (!sess || !sess.currentTyped) return;

    sess.currentMistakes += 1;
    sess.streak = 0;
    updateSessionHUD();

    els.answerBox.classList.remove('is-wrong');
    void els.answerBox.offsetWidth;
    els.answerBox.classList.add('is-wrong');
    playTone('wrong');
    haptic(18);
    setFeedback('Not quite — adjust or tap skip', 'error');

    sess.currentTyped = '';
    els.answerText.textContent = '';
    els.answerBox.classList.remove('has-value');
  }

  function skipCurrentProblem() {
    const sess = state.session;
    if (!sess) return;

    if (advanceTimeout) {
      clearTimeout(advanceTimeout);
      advanceTimeout = null;
      nextProblem(true);
      return;
    }

    const elapsedMs = Math.max(100, Math.round(performance.now() - sess.problemStartTime));
    sess.skipped += 1;
    sess.streak = 0;
    sess.records.push({
      expression: sess.currentProblem.expression,
      answer: sess.currentProblem.answer,
      op: sess.currentProblem.op,
      elapsedMs,
      mistakes: sess.currentMistakes + 1,
      skipped: true
    });

    setFeedback(`${sess.currentProblem.expression} = ${sess.currentProblem.answer}`, 'skip');
    updateSessionHUD();
    if (sess.isDuel) {
      pushDuelProgress(false);
    }
    nextProblem(true);
  }

  function handleKeyInput(key) {
    const sess = state.session;
    if (!sess || state.view !== 'session') return;

    if (sess.transitioning) {
      if (sess.isDuel && sess.duelFormat === 'sprint15' && sess.solved >= sess.targetSolved) {
        return;
      }
      if (advanceTimeout) {
        clearTimeout(advanceTimeout);
        advanceTimeout = null;
      }
      nextProblem(false);
    }

    if (key >= '0' && key <= '9') {
      const maxLen = Math.max(sess.currentProblem.answerStr.length + 2, 6);
      if (sess.currentTyped.length >= maxLen) return;

      if (sess.currentTyped === '0') {
        sess.currentTyped = key;
      } else {
        sess.currentTyped += key;
      }

      els.answerText.textContent = sess.currentTyped;
      els.answerBox.classList.add('has-value');
      els.answerBox.classList.remove('is-wrong');

      if (sess.autoSubmit && sess.currentTyped === sess.currentProblem.answerStr) {
        completeCurrentProblem();
      } else {
        playTone('tap');
        haptic(4);
      }
      return;
    }

    if (key === 'backspace') {
      if (sess.currentTyped.length > 0) {
        sess.currentTyped = sess.currentTyped.slice(0, -1);
        els.answerText.textContent = sess.currentTyped;
        els.answerBox.classList.toggle('has-value', sess.currentTyped.length > 0);
        els.answerBox.classList.remove('is-wrong');
        playTone('tap');
        haptic(4);
      }
      return;
    }

    if (key === 'submit') {
      if (!sess.currentTyped) return;
      if (sess.currentTyped === sess.currentProblem.answerStr) {
        completeCurrentProblem();
      } else {
        handleWrongAttempt();
      }
    }
  }

  // ==================== SESSION SUMMARY ====================
  function hintForOp(op) {
    const map = {
      '+': 'Try adding left-to-right (tens first, then ones) or rounding to the nearest 10.',
      '-': 'Count up from the smaller number to a clean milestone, or shift both numbers.',
      '*': 'Split into place-value chunks, or try doubling one side and halving the other.',
      '/': 'Pull out a clean ×10 or ×5 chunk of the divisor, then divide what remains.'
    };
    return map[op] || '';
  }

  function renderBreakdownAndReview(sess, avgMs) {
    const opGroups = {};
    sess.records.forEach((r) => {
      if (!opGroups[r.op]) {
        opGroups[r.op] = { total: 0, solved: 0, clean: 0, ms: 0 };
      }
      const g = opGroups[r.op];
      g.total += 1;
      if (!r.skipped) {
        g.solved += 1;
        g.ms += r.elapsedMs;
        if (r.mistakes === 0) g.clean += 1;
      }
    });

    const activeOpKeys = Object.keys(opGroups);
    if (activeOpKeys.length > 0) {
      els.sumBreakdownSection.hidden = false;
      els.sumBreakdown.innerHTML = activeOpKeys.map((op) => {
        const g = opGroups[op];
        const acc = Math.round((g.clean / g.total) * 100);
        const avg = g.solved > 0 ? `${(g.ms / g.solved / 1000).toFixed(1)}s` : '—';
        return `
          <div class="breakdown-item">
            <div class="breakdown-left">
              <span class="breakdown-op">${OP_META[op].symbol}</span>
              <span class="breakdown-name">${OP_META[op].name}</span>
            </div>
            <div class="breakdown-stats">
              <span>${g.solved} solved</span>
              <span>${acc}%</span>
              <span>${avg}</span>
            </div>
          </div>
        `;
      }).join('');
    } else {
      els.sumBreakdownSection.hidden = true;
    }

    const notable = [...sess.records]
      .filter((r) => r.skipped || r.mistakes > 0 || (avgMs !== null && r.elapsedMs > avgMs * 1.45))
      .sort((a, b) => {
        const scoreA = (a.skipped ? 100000 : 0) + a.mistakes * 20000 + a.elapsedMs;
        const scoreB = (b.skipped ? 100000 : 0) + b.mistakes * 20000 + b.elapsedMs;
        return scoreB - scoreA;
      })
      .slice(0, 4);

    if (notable.length > 0) {
      els.sumReviewSection.hidden = false;
      els.sumReview.innerHTML = notable.map((r) => {
        const tagClass = r.skipped || r.mistakes > 0 ? 'review-tag--missed' : 'review-tag--slow';
        const tagText = r.skipped
          ? 'Skipped'
          : r.mistakes > 0
            ? `${r.mistakes} miss · ${(r.elapsedMs / 1000).toFixed(1)}s`
            : `${(r.elapsedMs / 1000).toFixed(1)}s`;
        return `
          <article class="review-item">
            <div class="review-top">
              <span class="review-expr">${r.expression} = ${r.answer}</span>
              <span class="review-tag ${tagClass}">${tagText}</span>
            </div>
            <span class="review-hint">${hintForOp(r.op)}</span>
          </article>
        `;
      }).join('');
    } else {
      els.sumReviewSection.hidden = true;
    }
  }

  function updateRematchButton(room) {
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
    } else if (opp && opp.rematchReady) {
      els.btnDuelRematch.disabled = false;
      els.btnDuelRematch.textContent = 'Accept Rematch';
    } else {
      els.btnDuelRematch.disabled = false;
      els.btnDuelRematch.textContent = 'Rematch';
    }
  }

  function finishDuelSession(room) {
    clearTimers();
    const sess = state.session || {
      isDuel: true,
      ops: room.config.ops,
      maxDigits: room.config.maxDigits,
      startTime: performance.now(),
      solved: 0,
      firstTrySolved: 0,
      skipped: 0,
      bestStreak: 0,
      records: []
    };

    const totalElapsedMs = Math.max(1000, performance.now() - sess.startTime);
    const solvedRecords = sess.records.filter((r) => !r.skipped);
    const solved = sess.solved;
    const totalAttempted = solved + sess.skipped;
    const accuracy = totalAttempted > 0 ? Math.round((sess.firstTrySolved / totalAttempted) * 100) : null;
    const avgMs = solvedRecords.length > 0
      ? solvedRecords.reduce((acc, r) => acc + r.elapsedMs, 0) / solvedRecords.length
      : null;
    const avgSeconds = avgMs !== null ? (avgMs / 1000).toFixed(2) : null;
    const pacePerMin = solved > 0 ? Math.round((solved / (totalElapsedMs / 60000)) * 10) / 10 : 0;

    const { me, opp } = getMeAndOpp(room);
    const myId = state.pvp.playerId;
    const iWon = room.winnerId && room.winnerId === myId;
    const isTie = !room.winnerId;

    els.summaryKicker.textContent = `1v1 Duel · Room ${room.code}`;
    if (room.winReason === 'opponent_left') {
      els.summaryHeadline.textContent = iWon ? 'Friend left — You win!' : 'Duel ended.';
    } else if (isTie) {
      els.summaryHeadline.textContent = 'Dead even tie.';
    } else if (iWon) {
      els.summaryHeadline.textContent = 'You won the duel!';
    } else {
      els.summaryHeadline.textContent = `${opp ? opp.name : 'Friend'} took this round.`;
    }

    const opSymbols = room.config.ops.map((op) => OP_META[op].symbol).join(' ');
    els.summaryMeta.textContent = `${FORMAT_LABELS[room.config.format]} · ${room.config.maxDigits}-digit · ${opSymbols}`;

    els.sumDuelSection.hidden = false;
    els.duelCardMe.classList.toggle('is-winner', Boolean(iWon));
    els.duelCardOpp.classList.toggle('is-winner', Boolean(!iWon && !isTie && opp));

    const myAcc = accuracy !== null ? `${accuracy}%` : '—';
    const myAvg = avgSeconds !== null ? `${avgSeconds}s` : '—';
    els.duelResMeName.textContent = me ? me.name : 'You';
    els.duelResMeSolved.textContent = String(solved);
    els.duelResMeAcc.textContent = myAcc;
    els.duelResMeAvg.textContent = myAvg;

    if (opp) {
      const oppAcc = opp.attempted > 0 ? `${Math.round((opp.firstTrySolved / opp.attempted) * 100)}%` : '—';
      const oppAvg = opp.avgMs > 0 ? `${(opp.avgMs / 1000).toFixed(2)}s` : '—';
      els.duelResOppName.textContent = opp.name;
      els.duelResOppSolved.textContent = String(opp.solved);
      els.duelResOppAcc.textContent = oppAcc;
      els.duelResOppAvg.textContent = oppAvg;
    } else {
      els.duelResOppName.textContent = 'Left room';
      els.duelResOppSolved.textContent = '—';
      els.duelResOppAcc.textContent = '—';
      els.duelResOppAvg.textContent = '—';
    }

    els.sumSolved.textContent = String(solved);
    els.sumAccuracy.textContent = myAcc;
    els.sumAvgTime.textContent = myAvg;
    els.sumBestStreak.textContent = String(sess.bestStreak);

    if (solved >= 2) {
      els.sumPaceBar.hidden = false;
      els.sumPace.textContent = `${pacePerMin} problems / min`;
    } else {
      els.sumPaceBar.hidden = true;
    }

    renderBreakdownAndReview(sess, avgMs);
    els.summaryFooterSolo.hidden = true;
    els.summaryFooterDuel.hidden = false;
    updateRematchButton(room);
    showView('summary');
  }

  function endSession() {
    const sess = state.session;
    if (!sess) return;

    if (sess.isDuel) {
      leavePvpRoom(true);
      return;
    }

    clearTimers();

    const totalElapsedMs = Math.max(1000, performance.now() - sess.startTime);
    const solvedRecords = sess.records.filter((r) => !r.skipped);
    const solved = sess.solved;
    const totalAttempted = solved + sess.skipped;

    const accuracy = totalAttempted > 0
      ? Math.round((sess.firstTrySolved / totalAttempted) * 100)
      : null;

    const avgMs = solvedRecords.length > 0
      ? solvedRecords.reduce((acc, r) => acc + r.elapsedMs, 0) / solvedRecords.length
      : null;
    const avgSeconds = avgMs !== null ? (avgMs / 1000).toFixed(2) : null;
    const pacePerMin = solved > 0
      ? Math.round((solved / (totalElapsedMs / 60000)) * 10) / 10
      : 0;

    els.summaryKicker.textContent = 'Session Overview';
    els.sumDuelSection.hidden = true;
    els.summaryFooterSolo.hidden = false;
    els.summaryFooterDuel.hidden = true;

    if (solved === 0) {
      els.summaryHeadline.textContent = 'Warm-up paused.';
    } else if (accuracy >= 95 && solved >= 15) {
      els.summaryHeadline.textContent = 'Effortless precision.';
    } else if (accuracy >= 85) {
      els.summaryHeadline.textContent = 'Calm, steady flow.';
    } else {
      els.summaryHeadline.textContent = 'Good mental workout.';
    }

    const opSymbols = sess.ops.map((op) => OP_META[op].symbol).join(' ');
    els.summaryMeta.textContent =
      `${sess.maxDigits}-digit · ${opSymbols} · ${formatDuration(totalElapsedMs)}`;

    els.sumSolved.textContent = String(solved);
    els.sumAccuracy.textContent = accuracy !== null ? `${accuracy}%` : '—';
    els.sumAvgTime.textContent = avgSeconds !== null ? `${avgSeconds}s` : '—';
    els.sumBestStreak.textContent = String(sess.bestStreak);

    if (solved >= 2) {
      els.sumPaceBar.hidden = false;
      els.sumPace.textContent = `${pacePerMin} problems / min`;
    } else {
      els.sumPaceBar.hidden = true;
    }

    renderBreakdownAndReview(sess, avgMs);

    if (solved > 0 && accuracy !== null && avgSeconds !== null) {
      state.lastSession = {
        solved,
        accuracy,
        avgSeconds
      };
      saveState();
    }

    showView('summary');
  }

  // ==================== TIPS PAGE ====================
  function renderTips() {
    const list = window.MENTAL_TIPS || [];
    const filtered = state.tipsFilter === 'all'
      ? list
      : list.filter((item) => item.category === state.tipsFilter);

    els.tipsList.innerHTML = filtered.map((tip) => `
      <article class="tip-card">
        <div class="tip-card-head">
          <h3 class="tip-title">${tip.title}</h3>
          <span class="tip-badge">${tip.badge}</span>
        </div>
        <p class="tip-summary">${tip.summary}</p>
        <div class="tip-example">
          <span class="tip-example-problem">${tip.exampleProblem}</span>
          <span class="tip-example-steps">${tip.exampleSteps}</span>
        </div>
        <p class="tip-cue">${tip.cue}</p>
      </article>
    `).join('');
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Mode Switch
    els.modeTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        playTone('tap');
        showPvpError('');
        setPlayMode(tab.dataset.mode);
      });
    });

    // PvP Setup Inputs
    els.pvpNameInput.addEventListener('input', () => {
      state.config.playerName = els.pvpNameInput.value.slice(0, 18);
      saveState();
    });

    els.pvpJoinCodeInput.addEventListener('input', () => {
      els.pvpJoinCodeInput.value = els.pvpJoinCodeInput.value.replace(/\D/g, '').slice(0, 4);
      showPvpError('');
    });

    els.pvpJoinCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        joinPvpRoom();
      }
    });

    els.btnPvpJoin.addEventListener('click', joinPvpRoom);

    els.formatPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        state.config.pvpFormat = pill.dataset.format;
        playTone('tap');
        saveState();
        renderStartUI();
      });
    });

    // PvP Lobby Actions
    els.btnPvpLeave.addEventListener('click', () => leavePvpRoom(true));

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
      const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${state.pvp.code}`;
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Kanso 1v1 Arithmetic Duel',
            text: `Join my mental math duel! Room code: ${state.pvp.code}`,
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
        await apiPost('/api/pvp/start', {
          code: state.pvp.code,
          playerId: state.pvp.playerId
        });
      } catch (_) {
        els.btnPvpStart.disabled = false;
      }
    });

    // Duel Summary Actions
    els.btnDuelExit.addEventListener('click', () => leavePvpRoom(true));
    els.btnDuelTips.addEventListener('click', () => showView('tips'));
    els.btnDuelRematch.addEventListener('click', async () => {
      if (!state.pvp.code || !state.pvp.playerId) return;
      els.btnDuelRematch.disabled = true;
      els.btnDuelRematch.textContent = 'Waiting for friend…';
      try {
        const data = await apiPost('/api/pvp/rematch', {
          code: state.pvp.code,
          playerId: state.pvp.playerId
        });
        handleRoomUpdate(data.room);
      } catch (_) {
        els.btnDuelRematch.disabled = false;
        els.btnDuelRematch.textContent = 'Rematch';
      }
    });

    // Start Screen: Operations
    els.opCards.forEach((card) => {
      card.addEventListener('click', () => toggleOperation(card.dataset.op));
    });

    els.btnOpsAll.addEventListener('click', () => {
      state.config.ops = ['+', '-', '*', '/'];
      playTone('tap');
      saveState();
      renderStartUI();
    });

    // Start Screen: Digits
    els.digitPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        state.config.maxDigits = Number(pill.dataset.digits);
        playTone('tap');
        saveState();
        renderStartUI();
      });
    });

    // Toggles
    els.toggleAutoSubmit.addEventListener('change', (e) => {
      state.config.autoSubmit = e.target.checked;
      playTone('tap');
      saveState();
    });

    els.toggleShowTimer.addEventListener('change', (e) => {
      state.config.showTimer = e.target.checked;
      playTone('tap');
      saveState();
    });

    // Theme & Sound
    function toggleTheme() {
      state.config.theme = state.config.theme === 'dark' ? 'light' : 'dark';
      playTone('tap');
      applyTheme();
      saveState();
    }

    function toggleSound() {
      state.config.sound = !state.config.sound;
      applySoundUI();
      if (state.config.sound) {
        ensureAudio();
        playTone('tap');
      }
      saveState();
    }

    els.btnTheme.addEventListener('click', toggleTheme);
    els.btnTipsTheme.addEventListener('click', toggleTheme);
    els.btnSound.addEventListener('click', toggleSound);
    els.btnSessionSound.addEventListener('click', toggleSound);

    // Navigation
    els.btnStartSession.addEventListener('click', startSession);
    els.btnPlayAgain.addEventListener('click', startSession);
    els.btnBackStart.addEventListener('click', () => showView('start'));

    const openTips = () => showView('tips');
    els.btnOpenTips.addEventListener('click', openTips);
    els.btnOpenTipsTop.addEventListener('click', openTips);
    els.btnSummaryTips.addEventListener('click', openTips);

    els.btnTipsBack.addEventListener('click', () => {
      showView(state.previousView === 'summary' ? 'summary' : 'start');
    });
    els.btnTipsPractice.addEventListener('click', () => {
      if (state.pvp.room) {
        leavePvpRoom(false);
      }
      setPlayMode('solo');
      startSession();
    });

    // Tips Filters
    els.tipsFilters.addEventListener('click', (e) => {
      const chip = e.target.closest('.filter-chip');
      if (!chip) return;
      state.tipsFilter = chip.dataset.filter;
      els.tipsFilters.querySelectorAll('.filter-chip').forEach((c) => {
        c.classList.toggle('is-active', c === chip);
      });
      playTone('tap');
      renderTips();
    });

    // Session HUD
    els.btnEndSession.addEventListener('click', endSession);
    els.btnSkipProblem.addEventListener('click', skipCurrentProblem);

    // ZERO-LAG CUSTOM KEYPAD
    els.keypad.addEventListener('pointerdown', (e) => {
      const keyBtn = e.target.closest('.key');
      if (!keyBtn) return;
      e.preventDefault();
      keyBtn.classList.add('is-pressed');
      handleKeyInput(keyBtn.dataset.key);
    });

    els.keypad.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      const keyBtn = e.target.closest('.key');
      if (!keyBtn) return;
      handleKeyInput(keyBtn.dataset.key);
    });

    const releaseKeys = () => {
      els.keypad.querySelectorAll('.key.is-pressed').forEach((el) => {
        el.classList.remove('is-pressed');
      });
    };

    window.addEventListener('pointerup', releaseKeys);
    window.addEventListener('pointercancel', releaseKeys);
    els.keypad.addEventListener('pointerleave', releaseKeys);

    // Physical Keyboard Support
    window.addEventListener('keydown', (e) => {
      if (state.view !== 'session') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        const keyBtn = document.getElementById(`key-${e.key}`);
        if (keyBtn) {
          keyBtn.classList.add('is-pressed');
          setTimeout(() => keyBtn.classList.remove('is-pressed'), 75);
        }
        handleKeyInput(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        const keyBtn = document.getElementById('key-backspace');
        if (keyBtn) {
          keyBtn.classList.add('is-pressed');
          setTimeout(() => keyBtn.classList.remove('is-pressed'), 75);
        }
        handleKeyInput('backspace');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const keyBtn = document.getElementById('key-submit');
        if (keyBtn) {
          keyBtn.classList.add('is-pressed');
          setTimeout(() => keyBtn.classList.remove('is-pressed'), 75);
        }
        handleKeyInput('submit');
      } else if (e.key === 'Escape') {
        e.preventDefault();
        endSession();
      }
    });

    window.addEventListener('pagehide', () => {
      if (state.pvp.code && state.pvp.playerId && navigator.sendBeacon) {
        const blob = new Blob(
          [JSON.stringify({ code: state.pvp.code, playerId: state.pvp.playerId })],
          { type: 'application/json' }
        );
        navigator.sendBeacon('/api/pvp/leave', blob);
      }
    });
  }

  // ==================== INIT ====================
  loadState();
  applyTheme();
  applySoundUI();
  bindEvents();

  const urlRoom = new URLSearchParams(window.location.search).get('room');
  if (urlRoom && /^\d{4}$/.test(urlRoom.trim())) {
    els.pvpJoinCodeInput.value = urlRoom.trim();
    setPlayMode('pvp');
  } else {
    renderStartUI();
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
