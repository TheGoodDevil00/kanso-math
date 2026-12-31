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

  const state = {
    view: 'start',
    previousView: 'start',
    config: {
      ops: ['+', '-', '*', '/'],
      maxDigits: 2,
      autoSubmit: true,
      showTimer: true,
      sound: true,
      theme: 'light'
    },
    tipsFilter: 'all',
    session: null,
    lastSession: null
  };

  // DOM Cache
  const els = {
    views: {
      start: document.getElementById('view-start'),
      session: document.getElementById('view-session'),
      summary: document.getElementById('view-summary'),
      tips: document.getElementById('view-tips')
    },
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

    // Session
    btnEndSession: document.getElementById('btn-end-session'),
    btnSkipProblem: document.getElementById('btn-skip-problem'),
    statSolved: document.getElementById('stat-solved'),
    statStreak: document.getElementById('stat-streak'),
    statTimer: document.getElementById('stat-timer'),
    statTimerWrap: document.getElementById('stat-timer-wrap'),
    statTimerSep: document.getElementById('stat-timer-sep'),
    streakBadge: document.getElementById('streak-badge'),
    streakBadgeText: document.getElementById('streak-badge-text'),
    problemCard: document.getElementById('problem-card'),
    problemExpression: document.getElementById('problem-expression'),
    answerBox: document.getElementById('answer-box'),
    answerText: document.getElementById('answer-text'),
    sessionFeedback: document.getElementById('session-feedback'),
    keypad: document.getElementById('keypad'),

    // Summary
    summaryHeadline: document.getElementById('summary-headline'),
    summaryMeta: document.getElementById('summary-meta'),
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
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnBackStart: document.getElementById('btn-back-start'),
    btnSummaryTips: document.getElementById('btn-summary-tips'),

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

  // ==================== MATH GENERATOR ====================
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function maxForDigits(digits) {
    return Math.pow(10, digits) - 1;
  }

  function generateProblem(ops, maxDigits, prevKey) {
    const cap = maxForDigits(maxDigits);
    const minAdd = maxDigits === 1 ? 1 : 4;
    let attempt = 0;

    while (attempt < 15) {
      attempt++;
      const op = ops[randInt(0, ops.length - 1)];
      let a = 0;
      let b = 0;
      let answer = 0;

      if (op === '+') {
        a = randInt(minAdd, cap);
        b = randInt(minAdd, cap);
        answer = a + b;
      } else if (op === '-') {
        a = randInt(minAdd + 1, cap);
        b = randInt(maxDigits === 1 ? 1 : 2, a - (maxDigits === 1 ? 0 : 1));
        if (b < 1) b = 1;
        if (a < b) [a, b] = [b, a];
        answer = a - b;
      } else if (op === '*') {
        if (maxDigits === 1) {
          a = randInt(2, 9);
          b = randInt(2, 9);
        } else if (maxDigits === 2) {
          // Mix 2-digit x 1-digit and 2-digit x 2-digit cleanly
          const twoByTwo = Math.random() < 0.45;
          a = randInt(11, 99);
          b = twoByTwo ? randInt(11, 99) : randInt(2, 9);
          if (Math.random() < 0.5) [a, b] = [b, a];
        } else if (maxDigits === 3) {
          const mode = Math.random();
          if (mode < 0.55) {
            a = randInt(12, 999);
            b = randInt(2, 19);
          } else {
            a = randInt(12, 299);
            b = randInt(11, 99);
          }
          if (Math.random() < 0.4) [a, b] = [b, a];
        } else {
          const mode = Math.random();
          if (mode < 0.6) {
            a = randInt(100, 9999);
            b = randInt(2, 19);
          } else {
            a = randInt(25, 999);
            b = randInt(12, 99);
          }
        }
        answer = a * b;
      } else if (op === '/') {
        if (maxDigits === 1) {
          b = randInt(2, 9);
          const maxQ = Math.floor(9 / b);
          answer = randInt(1, Math.max(1, maxQ));
          a = b * answer;
        } else {
          const maxDivisor = maxDigits === 2 ? 19 : maxDigits === 3 ? 49 : 99;
          b = randInt(2, Math.min(cap, maxDivisor));
          const minQ = maxDigits === 2 ? 2 : 3;
          const maxQ = Math.max(minQ, Math.floor(cap / b));
          answer = randInt(minQ, maxQ);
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
    }
  }

  // ==================== START SCREEN ====================
  function renderStartUI() {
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

    // Live deterministic-feeling sample preview
    const samples = state.config.ops.map((op) => generateProblem([op], state.config.maxDigits, '').expression);
    els.examplePreview.textContent = samples.join('  ·  ');

    if (state.lastSession) {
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
        // Never allow 0 selected operations; gentle tap feedback
        haptic(12);
        return;
      }
      state.config.ops.splice(idx, 1);
    } else {
      state.config.ops.push(op);
      // Keep canonical order + - * /
      const order = ['+', '-', '*', '/'];
      state.config.ops.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }
    playTone('tap');
    saveState();
    renderStartUI();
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

  function startSession() {
    ensureAudio();
    clearTimers();

    const now = performance.now();
    state.session = {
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

  function nextProblem(animate = true) {
    const sess = state.session;
    if (!sess) return;

    const prevKey = sess.currentProblem ? sess.currentProblem.key : '';
    sess.currentProblem = generateProblem(sess.ops, sess.maxDigits, prevKey);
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

    els.statSolved.textContent = String(sess.solved);
    els.statStreak.textContent = String(sess.streak);

    if (sess.streak >= 10) {
      els.streakBadge.classList.add('is-hot');
      els.streakBadgeText.textContent = `${sess.streak} in a row · Calm flow`;
    } else if (sess.streak >= 4) {
      els.streakBadge.classList.add('is-hot');
      els.streakBadgeText.textContent = `${sess.streak} streak`;
    } else {
      els.streakBadge.classList.remove('is-hot');
      els.streakBadgeText.textContent = 'Steady focus';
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

    // Clear typed answer cleanly after a tiny visual beat if they didn't already start typing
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
    nextProblem(true);
  }

  function handleKeyInput(key) {
    const sess = state.session;
    if (!sess || state.view !== 'session') return;

    // Never drop a keystroke if a 95ms advance animation is finishing:
    // immediately advance to the next problem and apply the new key!
    if (sess.transitioning) {
      if (advanceTimeout) {
        clearTimeout(advanceTimeout);
        advanceTimeout = null;
      }
      nextProblem(false);
    }

    if (key >= '0' && key <= '9') {
      // Prevent runaway string length beyond reasonable answer + 2 digits
      const maxLen = Math.max(sess.currentProblem.answerStr.length + 2, 6);
      if (sess.currentTyped.length >= maxLen) return;

      // Avoid leading zero unless answer is '0'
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

  function endSession() {
    const sess = state.session;
    if (!sess) return;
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

    // Headline based on session feel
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

    // Per-operation breakdown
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

    // Notable tricky problems (missed/skipped first, then slowest)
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
    els.btnTipsPractice.addEventListener('click', startSession);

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

    // ZERO-LAG CUSTOM KEYPAD (pointerdown triggers immediately on touch/click)
    els.keypad.addEventListener('pointerdown', (e) => {
      const keyBtn = e.target.closest('.key');
      if (!keyBtn) return;
      e.preventDefault();
      keyBtn.classList.add('is-pressed');
      handleKeyInput(keyBtn.dataset.key);
    });

    // Accessibility fallback for keyboard/screen-reader activation on focused keypad buttons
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

    // Physical Keyboard Support (for desktop / tablet keyboards)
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
  }

  // ==================== INIT ====================
  loadState();
  applyTheme();
  applySoundUI();
  bindEvents();
  renderStartUI();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
