/* ═══════════════════════════════════════════════════════════════
   THE MOMENTUM ENGINE — APP.JS
   Full state management, timer engine, economy, shop, goals
   ═══════════════════════════════════════════════════════════════ */

// ═══════════════════════════════════════════
// 0. SOUND ENGINE (Web Audio API — no external files needed)
// ═══════════════════════════════════════════

const SoundEngine = (() => {
  const STORAGE_KEY_SOUND = 'momentum_sound_enabled';
  const STORAGE_KEY_VOL   = 'momentum_sound_volume';

  let _ctx = null;
  let _enabled = true;
  let _volume = 0.55; // 0..1

  // Lazy-init AudioContext on first user interaction
  function ctx() {
    if (!_ctx) {
      _ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (_ctx.state === 'suspended') _ctx.resume();
    return _ctx;
  }

  function loadPrefs() {
    const stored = localStorage.getItem(STORAGE_KEY_SOUND);
    _enabled = stored === null ? true : stored === 'true';
    const vol = parseFloat(localStorage.getItem(STORAGE_KEY_VOL));
    if (!isNaN(vol)) _volume = Math.max(0, Math.min(1, vol));
  }

  function setEnabled(v) {
    _enabled = !!v;
    localStorage.setItem(STORAGE_KEY_SOUND, _enabled);
    updateSoundUI();
  }

  function setVolume(v) {
    _volume = Math.max(0, Math.min(1, v));
    localStorage.setItem(STORAGE_KEY_VOL, _volume);
  }

  function isEnabled() { return _enabled; }
  function getVolume() { return _volume; }

  function updateSoundUI() {
    const btn = document.getElementById('sound-toggle-btn');
    const lbl = document.getElementById('sound-toggle-label');
    if (btn) btn.textContent = _enabled ? 'Bật' : 'Tắt';
    if (lbl) lbl.textContent = _enabled ? 'Bật' : 'Tắt';
    const slider = document.getElementById('sound-volume-slider');
    if (slider) slider.disabled = !_enabled;
  }

  // ── Core synthesis helpers ──────────────────────────────────────

  function masterGain(c, vol) {
    const g = c.createGain();
    g.gain.value = vol !== undefined ? vol : _volume;
    g.connect(c.destination);
    return g;
  }

  function osc(c, type, freq, startT, duration, gainStart, gainEnd, dest) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, startT);
    g.gain.setValueAtTime(gainStart, startT);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainEnd), startT + duration);
    o.connect(g);
    g.connect(dest);
    o.start(startT);
    o.stop(startT + duration + 0.05);
    return o;
  }

  // ── Individual Sound Designs ─────────────────────────────────────

  // 1. UI click — subtle tick
  function click() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.3 * _volume);
    osc(c, 'square', 1200, t, 0.04, 0.4, 0.001, g);
  }

  // 2. Warmup start — rising whoosh + ignite
  function warmupStart() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, _volume);

    // Noise sweep
    const bufSize = c.sampleRate * 0.6;
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * 0.3;
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(200, t);
    filter.frequency.exponentialRampToValueAtTime(4000, t + 0.5);
    filter.Q.value = 2;
    const wg = c.createGain();
    wg.gain.setValueAtTime(0.001, t);
    wg.gain.linearRampToValueAtTime(_volume * 0.6, t + 0.3);
    wg.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    src.connect(filter); filter.connect(wg); wg.connect(c.destination);
    src.start(t); src.stop(t + 0.65);

    // Ignite notes
    [330, 440, 550, 660].forEach((f, i) => {
      osc(c, 'triangle', f, t + 0.35 + i * 0.06, 0.15, 0.4 * _volume, 0.001, g);
    });
  }

  // 3. Session start — energetic fanfare
  function sessionStart() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, _volume);

    [[220, 'sawtooth', 0], [330, 'sawtooth', 0.02], [440, 'sawtooth', 0.04],
     [660, 'triangle', 0.1], [880, 'triangle', 0.15], [1100, 'sine', 0.22]].forEach(([f, type, d]) => {
      osc(c, type, f, t + d, 0.5, 0.35 * _volume, 0.001, g);
    });
    osc(c, 'square', 1760, t + 0.3, 0.12, 0.25 * _volume, 0.001, g);
    osc(c, 'square', 2200, t + 0.35, 0.1, 0.2 * _volume, 0.001, g);
  }

  // 4. Chunk complete — bell ding dong
  function chunkComplete() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;

    [523, 659, 784, 1047].forEach((f, i) => {
      const o = c.createOscillator();
      const og = c.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      og.gain.setValueAtTime(0.5 * _volume, t + i * 0.12);
      og.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.8);
      o.connect(og); og.connect(c.destination);
      o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.9);

      const o2 = c.createOscillator();
      const og2 = c.createGain();
      o2.type = 'sine';
      o2.frequency.value = f * 2.76;
      og2.gain.setValueAtTime(0.15 * _volume, t + i * 0.12);
      og2.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.4);
      o2.connect(og2); og2.connect(c.destination);
      o2.start(t + i * 0.12); o2.stop(t + i * 0.12 + 0.5);
    });
  }

  // 5. Victory — triumphant fanfare
  function victory() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.8 * _volume);

    [[523, 0, 0.15, 'triangle'], [659, 0.15, 0.15, 'triangle'],
     [784, 0.30, 0.15, 'triangle'], [1047, 0.45, 0.30, 'triangle'],
     [784, 0.75, 0.1, 'triangle'], [1047, 0.85, 0.1, 'triangle'],
     [1319, 0.95, 0.55, 'sine']].forEach(([f, d, dur, type]) => {
      osc(c, type, f, t + d, dur, 0.5 * _volume, 0.001, g);
    });
    [261, 329, 392].forEach(f => osc(c, 'sine', f, t + 0.4, 1.1, 0.2 * _volume, 0.001, g));
    [2093, 2637, 3136].forEach((f, i) => {
      osc(c, 'sine', f, t + 0.95 + i * 0.07, 0.25, 0.12 * _volume, 0.001, g);
    });
  }

  // 6. Break start — soft chime
  function breakStart() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;

    [[880, 0], [698, 0.2], [523, 0.4], [440, 0.65]].forEach(([f, d]) => {
      const o = c.createOscillator();
      const og = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      og.gain.setValueAtTime(0.35 * _volume, t + d);
      og.gain.exponentialRampToValueAtTime(0.001, t + d + 0.9);
      o.connect(og); og.connect(c.destination);
      o.start(t + d); o.stop(t + d + 1.0);
    });
  }

  // 7. Break done — alert pings
  function breakDone() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, _volume);
    [[523, 0], [784, 0.12], [1047, 0.24], [1319, 0.36]].forEach(([f, d]) => {
      osc(c, 'triangle', f, t + d, 0.2, 0.4 * _volume, 0.001, g);
    });
  }

  // 8. Pause
  function pause() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.4 * _volume);
    osc(c, 'triangle', 440, t, 0.08, 0.5, 0.001, g);
    osc(c, 'triangle', 330, t + 0.06, 0.1, 0.4, 0.001, g);
  }

  // 9. Resume
  function resume() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.4 * _volume);
    osc(c, 'triangle', 330, t, 0.08, 0.5, 0.001, g);
    osc(c, 'triangle', 440, t + 0.07, 0.1, 0.4, 0.001, g);
  }

  // 10. Timer tick (last 10s)
  function tick() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.35 * _volume);
    osc(c, 'square', 880, t, 0.025, 0.6, 0.001, g);
  }

  // 11. Coin earned — sparkle
  function coinEarned() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    [1047, 1319, 1568, 2093, 2637].forEach((f, i) => {
      const o = c.createOscillator();
      const og = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      og.gain.setValueAtTime(0.3 * _volume, t + i * 0.05);
      og.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.25);
      o.connect(og); og.connect(c.destination);
      o.start(t + i * 0.05); o.stop(t + i * 0.05 + 0.3);
    });
  }

  // 12. Level up — epic jingle
  function levelUp() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.9 * _volume);

    [[261,'sawtooth',0,0.18],[329,'sawtooth',0.08,0.18],[392,'sawtooth',0.16,0.18],
     [523,'sawtooth',0.24,0.2],[659,'triangle',0.36,0.2],[784,'triangle',0.48,0.2],
     [1047,'sine',0.60,0.3],[1319,'sine',0.72,0.35],[1568,'sine',0.84,0.7]].forEach(([f, type, d, dur]) => {
      osc(c, type, f, t + d, dur, 0.45 * _volume, 0.001, g);
    });
    [2093, 2637, 3136, 4186].forEach((f, i) => {
      osc(c, 'sine', f, t + 1.1 + i * 0.06, 0.2, 0.15 * _volume, 0.001, g);
    });

    // Bass boom
    const boom = c.createOscillator();
    const boomG = c.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(80, t);
    boom.frequency.exponentialRampToValueAtTime(30, t + 0.4);
    boomG.gain.setValueAtTime(0.6 * _volume, t);
    boomG.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    boom.connect(boomG); boomG.connect(c.destination);
    boom.start(t); boom.stop(t + 0.45);
  }

  // 13. Bet win — jackpot coins cascade
  function betWin() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;

    [1047,1319,1568,1760,2093,1760,2093,2637,2093,2637,3136].forEach((f, i) => {
      const o = c.createOscillator();
      const og = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const delay = i * 0.07 + Math.random() * 0.03;
      og.gain.setValueAtTime(0.35 * _volume, t + delay);
      og.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.3);
      o.connect(og); og.connect(c.destination);
      o.start(t + delay); o.stop(t + delay + 0.35);
    });

    setTimeout(() => {
      const c2 = ctx();
      const t2 = c2.currentTime;
      const g2 = masterGain(c2, 0.7 * _volume);
      [[784,0],[1047,0.15],[1319,0.3]].forEach(([f, d]) => {
        osc(c2, 'triangle', f, t2 + d, 0.25, 0.4 * _volume, 0.001, g2);
      });
    }, 600);
  }

  // 14. Bet lose — sad slide
  function betLose() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.75 * _volume);

    const o = c.createOscillator();
    const og = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(440, t);
    o.frequency.exponentialRampToValueAtTime(110, t + 0.7);
    og.gain.setValueAtTime(0.4 * _volume, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    o.connect(og); og.connect(c.destination);
    o.start(t); o.stop(t + 0.8);

    osc(c, 'triangle', 220, t + 0.2, 0.4, 0.2 * _volume, 0.001, g);
    osc(c, 'triangle', 174, t + 0.5, 0.5, 0.25 * _volume, 0.001, g);
  }

  // 15. Bankruptcy / demotion — dramatic fail
  function bankrupt() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.85 * _volume);

    [[110,0,0.5,'sawtooth'],[98,0.3,0.5,'sawtooth'],[87,0.6,0.7,'sawtooth'],[73,0.9,1.0,'sine']].forEach(([f,d,dur,type]) => {
      osc(c, type, f, t + d, dur, 0.5 * _volume, 0.001, g);
    });
    [0, 0.2, 0.4].forEach((d, i) => {
      osc(c, 'square', 130 - i * 14, t + d, 0.15, 0.3 * _volume, 0.001, g);
    });
  }

  // 16. Purchase — shop chime
  function purchase() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;

    [[1047,0],[1319,0.1],[1568,0.2],[2093,0.3]].forEach(([f, d]) => {
      const o = c.createOscillator();
      const og = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      og.gain.setValueAtTime(0.4 * _volume, t + d);
      og.gain.exponentialRampToValueAtTime(0.001, t + d + 0.5);
      o.connect(og); og.connect(c.destination);
      o.start(t + d); o.stop(t + d + 0.6);
    });
  }

  // 17. Warning — urgent beep pattern
  function warning() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.5 * _volume);
    [0, 0.15, 0.3].forEach(d => {
      osc(c, 'square', 880, t + d, 0.1, 0.5 * _volume, 0.001, g);
    });
  }

  // 18. Task created — creation ping
  function taskCreated() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.6 * _volume);
    osc(c, 'triangle', 659, t, 0.1, 0.5 * _volume, 0.001, g);
    osc(c, 'triangle', 880, t + 0.08, 0.15, 0.4 * _volume, 0.001, g);
    osc(c, 'sine', 1047, t + 0.18, 0.25, 0.35 * _volume, 0.001, g);
  }

  // 19. Task complete — success ding
  function taskComplete() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;

    [[523,0],[659,0.1],[784,0.2],[1047,0.3],[1319,0.42]].forEach(([f, d]) => {
      const o = c.createOscillator();
      const og = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      og.gain.setValueAtTime(0.4 * _volume, t + d);
      og.gain.exponentialRampToValueAtTime(0.001, t + d + 0.6);
      o.connect(og); og.connect(c.destination);
      o.start(t + d); o.stop(t + d + 0.7);
    });
  }

  // 20. Task failed — buzzer
  function taskFailed() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.5 * _volume);
    osc(c, 'square', 220, t, 0.2, 0.5 * _volume, 0.001, g);
    osc(c, 'square', 196, t + 0.25, 0.2, 0.4 * _volume, 0.001, g);
    osc(c, 'square', 165, t + 0.5, 0.35, 0.45 * _volume, 0.001, g);
  }

  // 21. Achievement — award fanfare
  function achievement() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.85 * _volume);

    [[659,0,0.12,'triangle'],[784,0.12,0.12,'triangle'],[880,0.24,0.12,'triangle'],
     [1047,0.36,0.35,'sine'],[880,0.72,0.1,'sine'],[1047,0.82,0.1,'sine'],[1319,0.92,0.6,'sine']].forEach(([f,d,dur,type]) => {
      osc(c, type, f, t + d, dur, 0.4 * _volume, 0.001, g);
    });
    [2093,2637,3136].forEach((f,i) => {
      osc(c, 'sine', f, t + 0.9 + i * 0.08, 0.3, 0.12 * _volume, 0.001, g);
    });
  }

  // 22. Goal created — commitment sound
  function goalCreated() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.6 * _volume);

    [[261,0,0.2,'triangle'],[329,0.15,0.2,'triangle'],[392,0.3,0.3,'triangle'],[523,0.45,0.5,'sine']].forEach(([f,d,dur,type]) => {
      osc(c, type, f, t + d, dur, 0.4 * _volume, 0.001, g);
    });
  }

  // 23. Check-in — positive confirm
  function checkIn() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.55 * _volume);
    osc(c, 'triangle', 523, t, 0.12, 0.4 * _volume, 0.001, g);
    osc(c, 'triangle', 659, t + 0.1, 0.12, 0.35 * _volume, 0.001, g);
    osc(c, 'sine', 784, t + 0.2, 0.3, 0.3 * _volume, 0.001, g);
  }

  // 24. Penalty created — ominous low beep
  function penaltyCreated() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.55 * _volume);
    osc(c, 'sawtooth', 165, t, 0.15, 0.4 * _volume, 0.001, g);
    osc(c, 'sawtooth', 147, t + 0.2, 0.15, 0.35 * _volume, 0.001, g);
    osc(c, 'square', 130, t + 0.4, 0.3, 0.3 * _volume, 0.001, g);
  }

  // 25. Penalty paid — relief chime
  function penaltyPaid() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.6 * _volume);
    [[330,0],[440,0.1],[550,0.2],[660,0.3]].forEach(([f, d]) => {
      osc(c, 'triangle', f, t + d, 0.3, 0.35 * _volume, 0.001, g);
    });
  }

  // 26. Quit session — sad short melody
  function quitSound() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.55 * _volume);
    [[440,0],[370,0.15],[311,0.3],[262,0.5]].forEach(([f, d]) => {
      osc(c, 'triangle', f, t + d, 0.2, 0.35 * _volume, 0.001, g);
    });
  }

  // 27. Notify — soft info ping
  function notify() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.35 * _volume);
    osc(c, 'sine', 880, t, 0.06, 0.4 * _volume, 0.001, g);
    osc(c, 'sine', 1046, t + 0.08, 0.1, 0.3 * _volume, 0.001, g);
  }

  // 28. Countdown urgent — rapid beeps
  function countdownUrgent() {
    if (!_enabled) return;
    const c = ctx();
    const t = c.currentTime;
    const g = masterGain(c, 0.4 * _volume);
    [660, 784, 880, 1047].forEach((f, i) => {
      osc(c, 'square', f, t + i * 0.06, 0.05, 0.4 * _volume, 0.001, g);
    });
  }

  // ── Init ─────────────────────────────────────────────────────────
  function init() {
    loadPrefs();
    document.addEventListener('click', () => {
      if (!_ctx) _ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (_ctx.state === 'suspended') _ctx.resume();
    }, { once: true });
  }

  return {
    init, loadPrefs, setEnabled, setVolume, isEnabled, getVolume, updateSoundUI,
    click, warmupStart, sessionStart, chunkComplete, victory,
    breakStart, breakDone, pause, resume, tick,
    coinEarned, levelUp, betWin, betLose, bankrupt,
    purchase, warning, taskCreated, taskComplete, taskFailed,
    achievement, goalCreated, checkIn,
    penaltyCreated, penaltyPaid, quitSound, notify, countdownUrgent,
  };
})();

// ═══════════════════════════════════════════
// THEME MANAGER (SÁNG SANG TRỌNG / TỐI NGUYÊN BẢN)
// ═══════════════════════════════════════════

const ThemeManager = {
  KEY: 'momentum_theme',

  getTheme() {
    try {
      return localStorage.getItem(this.KEY) || 'light';
    } catch (e) {
      return 'light';
    }
  },

  applyTheme(theme, save = true) {
    if (theme !== 'light' && theme !== 'dark') theme = 'light';
    document.documentElement.setAttribute('data-theme', theme);
    if (save) {
      try { localStorage.setItem(this.KEY, theme); } catch (e) {}
    }

    const btn = document.getElementById('theme-toggle-btn');
    const text = document.getElementById('theme-toggle-text');
    if (text) {
      if (theme === 'light') {
        text.textContent = 'Sáng';
        if (btn) btn.title = 'Đang dùng giao diện Sáng (Warm Amber) — bấm để chuyển Cam tối';
      } else {
        text.textContent = 'Cam tối';
        if (btn) btn.title = 'Đang dùng giao diện Cam tối (Dark Amber) — bấm để chuyển Sáng';
      }
    }

    const optLight = document.getElementById('theme-opt-light');
    const optDark = document.getElementById('theme-opt-dark');
    const badgeLight = document.getElementById('theme-badge-light');
    const badgeDark = document.getElementById('theme-badge-dark');
    if (optLight && optDark) {
      if (theme === 'light') {
        optLight.classList.add('active');
        optDark.classList.remove('active');
        if (badgeLight) badgeLight.textContent = 'Đang dùng';
        if (badgeDark) badgeDark.textContent = 'Chọn';
      } else {
        optDark.classList.add('active');
        optLight.classList.remove('active');
        if (badgeDark) badgeDark.textContent = 'Đang dùng';
        if (badgeLight) badgeLight.textContent = 'Chọn';
      }
    }

    if (typeof renderStats === 'function') {
      try { renderStats(); } catch (e) {}
    }
  },

  toggle() {
    const cur = this.getTheme();
    const next = cur === 'light' ? 'dark' : 'light';
    this.applyTheme(next);
    if (typeof showToast === 'function') {
      showToast(
        next === 'light'
          ? 'Đã chuyển sang giao diện Sáng (Warm Amber)'
          : 'Đã chuyển sang giao diện Cam tối (Dark Amber)',
        'info'
      );
    }
    if (typeof SoundEngine !== 'undefined' && SoundEngine.click) {
      SoundEngine.click();
    }
  },

  init() {
    const theme = this.getTheme();
    this.applyTheme(theme, false);

    const btn = document.getElementById('theme-toggle-btn');
    if (btn) {
      btn.addEventListener('click', () => this.toggle());
    }

    const optLight = document.getElementById('theme-opt-light');
    const optDark = document.getElementById('theme-opt-dark');
    if (optLight) {
      optLight.addEventListener('click', () => {
        if (this.getTheme() !== 'light') {
          this.applyTheme('light');
          if (typeof showToast === 'function') {
            showToast('Đã chuyển sang giao diện Sáng (Warm Amber)', 'info');
          }
          if (typeof SoundEngine !== 'undefined' && SoundEngine.click) SoundEngine.click();
        }
      });
    }
    if (optDark) {
      optDark.addEventListener('click', () => {
        if (this.getTheme() !== 'dark') {
          this.applyTheme('dark');
          if (typeof showToast === 'function') {
            showToast('Đã chuyển sang giao diện Cam tối (Dark Amber)', 'info');
          }
          if (typeof SoundEngine !== 'undefined' && SoundEngine.click) SoundEngine.click();
        }
      });
    }
  }
};

// ═══════════════════════════════════════════
// 1. STATE MANAGEMENT
// ═══════════════════════════════════════════

const STORAGE_KEY = 'momentum_engine_state';

const DEFAULT_STATE = {
  // Player
  level: 1,
  exp: 0,
  totalExp: 0,
  coins: 0,

  // Passive upgrades
  passiveCoinUpgrades: 0, // 0..20

  // Rest passes inventory: [{type:'45min'|'3hr', id:string}]
  restPasses: [],
  // Active rest pass: {id, type, activatedAt, expiresAt} | null
  activeRestPass: null,

  // Session history: [{id,date,durationMins,notes,expEarned,coinsEarned,type,subject,endTime?}]
  sessions: [],
  deletedSessions: {}, // id -> deletion timestamp; prevents stale sync restoring study hours

  // Contracts: [{id,name,startDate,endDate,totalStake,winMult,lossMult,
  //              paymentType,dailyPayments:{[dateStr]:true},status:'active'|'success'|'failed',
  //              resolution:null|{type,amount,date}}]
  contracts: [],

  // Daily study bets: [{id,createdAt,targetDate,targetMins,stake,winMult,lossMult,
  //                     paymentType:'upfront'|'deferred',status:'active'|'success'|'failed',
  //                     resolution:null|{type,amount,actualMins,date}}]
  dailyBets: [],

  // Tasks: [{id,title,reward,penalty,durationMins,createdAt,expiresAt,
  //          status:'active'|'completed'|'failed',completedAt:null|ISO}]
  tasks: [],

  // Achievements/Bằng khen: [{id,emoji,title,level,category,date,description,stats[],createdAt}]
  achievements: [],

  // Trade Xu store: [{id, name, cost, category, note, purchaseCount, createdAt}]
  tradeItems: [],
  // Trade history: [{id, itemId, name, category, cost, redeemedAt, used, usedAt}]
  tradeHistory: [],
  // Loans (Vay 10 trả 15, vô thời hạn, tối đa 2500 Xu gốc)
  loans: [],

  // Penalty tickets: [{id, dirtyMins, fineAmount, createdAt, paidAt|null, demoted:bool}]
  penaltyTickets: [],

  // Live intervals + recap + daily goal
  intervals: [],
  dailyGoalMins: 240,
  recap: null,      // {year, month, html} của recap cuối tháng đã hiển thị

  // Meta cho Gist merge
  updatedAt: null,
  deviceId: null,
  resetAt: null,
  // Append-only ledgers để đồng bộ Xu & EXP chính xác giữa nhiều thiết bị
  ledgerBaseline: null, // { coins, totalExp, at }
  coinLedger: [],       // [{ id, kind: 'delta'|'set', d?, s?, at }]
  expLedger: [],        // [{ id, kind: 'delta'|'set', d?, s?, at }]

  // activeBlock: {
  //   targetMins: number,
  //   completedMins: number,
  //   betAmount: number,
  //   chunkMins: number,
  //   totalChunks: number,
  //   currentChunk: number,
  //   startedAt: number (ms epoch)
  // } | null
  activeBlock: null,
  // Active timer session (persisted for anti-throttle)
  timerSession: null,
  _pendingReward: null
  // timerSession shape: {
  //   type: 'warmup' | 'main' | 'break',
  //   startTime: number (ms epoch),
  //   targetEndTime: number (ms epoch),
  //   durationMs: number,
  //   isPaused: boolean,
  //   pauseStartTime: number|null,
  //   accumulatedPauseTime: number (ms),
  //   bet: {amount: number} | null,
  //   pomodoroMode: boolean,
  //   sessionDurationMins: number  // original selection for main
  // }
};

let state = {};
let lastStoredState;

function createDefaultState() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    lastStoredState = raw;
    if (raw) {
      state = { ...createDefaultState(), ...JSON.parse(raw) };
    } else {
      state = createDefaultState();
    }
  } catch {
    state = createDefaultState();
  }
  Stats.invalidate();
}

function persistLocalState() {
  const serialized = JSON.stringify(state);
  localStorage.setItem(STORAGE_KEY, serialized);
  lastStoredState = serialized;
}

// Another tab can finish, pause or replace the timer before its storage event arrives.
function refreshSharedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (lastStoredState === undefined || raw === lastStoredState) return false;
    const incoming = raw ? JSON.parse(raw) : {};
    state = { ...createDefaultState(), ...incoming };
    lastStoredState = raw;
    Stats.invalidate();
    return true;
  } catch { return false; }
}

function saveState() {
  // Each mutation must be newer than the version this device has already observed,
  // including several clicks in one millisecond or a device clock behind the cloud.
  const previous = Date.parse(state.updatedAt || '') || 0;
  state.updatedAt = new Date(Math.max(Date.now(), previous + 1)).toISOString();
  if (!state.deviceId) state.deviceId = getDeviceId();
  try {
    persistLocalState();
  } catch (e) {
    console.warn('Failed to save state:', e);
  }
  // Debounced push to Gist after every save
  if (typeof GistSync !== 'undefined') GistSync.debouncedPush();
}


// ═══════════════════════════════════════════
// 1b2. DEVICE ID + STATE MERGE (cho Gist sync)
// ═══════════════════════════════════════════

/** Định danh thiết bị này (localStorage) — để tránh tự merge dữ liệu của chính mình. */
function getDeviceId() {
  let id = null;
  try { id = localStorage.getItem('momentum_device_id'); } catch {}
  if (!id) {
    id = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    try { localStorage.setItem('momentum_device_id', id); } catch {}
  }
  return id;
}

/** Lấy mốc thời gian (ms) đại diện của một bản ghi khi merge. */
function itemTimestampMs(x) {
  if (!x) return 0;
  const str = x.updatedAt || x.at || x.createdAt || x.date;
  if (str) {
    const p = Date.parse(str);
    if (Number.isFinite(p)) return p;
  }
  if (typeof x.endTime === 'number') return x.endTime;
  if (typeof x.end === 'number') return x.end;
  if (typeof x.startTime === 'number') return x.startTime;
  if (typeof x.start === 'number') return x.start;
  return 0;
}

/** Gộp 2 danh sách theo id: bản nào mới hơn thắng; nếu bằng mốc thì ưu tiên bản có updatedAt, giữ thứ tự thời gian. */
function unionById(localArr = [], remoteArr = []) {
  const map = new Map();
  const upsert = item => {
    if (!item || item.id == null) return;
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
      return;
    }
    const tNew = itemTimestampMs(item);
    const tOld = itemTimestampMs(existing);
    if (tNew > tOld) {
      map.set(item.id, item);
    } else if (tNew === tOld && item.updatedAt && !existing.updatedAt) {
      map.set(item.id, item);
    }
  };
  (localArr || []).forEach(upsert);
  (remoteArr || []).forEach(upsert);
  return [...map.values()].sort((a, b) => {
    const diff = itemTimestampMs(a) - itemTimestampMs(b);
    if (diff !== 0) return diff;
    return String(a.id).localeCompare(String(b.id));
  });
}

/** Loại bỏ các interval trùng lặp gần như hoàn toàn cùng loại (khi 2 thiết bị cùng mở 1 phiên). */
function dedupeIntervals(intervals = []) {
  const sorted = [...intervals].sort((a, b) => (a.start || 0) - (b.start || 0));
  const out = [];
  for (const iv of sorted) {
    if (!iv || !(iv.end > iv.start)) continue;
    const dup = out.some(prev => {
      if (prev.kind !== iv.kind) return false;
      const overlap = Math.min(prev.end, iv.end) - Math.max(prev.start, iv.start);
      if (overlap <= 0) return false;
      const minLen = Math.min(prev.end - prev.start, iv.end - iv.start);
      return minLen > 0 && overlap >= minLen * 0.8;
    });
    if (!dup) out.push(iv);
  }
  return out.length > 2000 ? out.slice(out.length - 2000) : out;
}

function makeLedgerId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Khởi tạo baseline 1 lần từ số dư hiện có trước khi ghi giao dịch đầu tiên vào ledger. */
function ensureLedgerInitialized(target = state) {
  if (!Array.isArray(target.coinLedger)) target.coinLedger = [];
  if (!Array.isArray(target.expLedger)) target.expLedger = [];
  if (!target.ledgerBaseline) {
    target.ledgerBaseline = {
      coins: Number.isFinite(target.coins) ? target.coins : 0,
      totalExp: Number.isFinite(target.totalExp) ? target.totalExp : 0,
      at: target.updatedAt || new Date().toISOString(),
    };
  }
}

function recordCoinLedger({ delta, setTo, id, at } = {}) {
  ensureLedgerInitialized(state);
  const entryId = id || makeLedgerId('coin');
  if (state.coinLedger.some(e => e && e.id === entryId)) return false;
  const ts = at || new Date().toISOString();
  if (setTo !== undefined) {
    state.coinLedger.push({ id: entryId, kind: 'set', s: setTo, at: ts });
  } else {
    state.coinLedger.push({ id: entryId, kind: 'delta', d: delta, at: ts });
  }
  return true;
}

function recordExpLedger({ delta, setTo, id, at } = {}) {
  ensureLedgerInitialized(state);
  const entryId = id || makeLedgerId('exp');
  if (state.expLedger.some(e => e && e.id === entryId)) return false;
  const ts = at || new Date().toISOString();
  if (setTo !== undefined) {
    state.expLedger.push({ id: entryId, kind: 'set', s: setTo, at: ts });
  } else {
    state.expLedger.push({ id: entryId, kind: 'delta', d: delta, at: ts });
  }
  return true;
}

function deriveLevelAndExp(totalExp) {
  const safeTotal = Math.max(0, Math.floor(Number(totalExp) || 0));
  let rem = safeTotal;
  let lvl = 1;
  while (rem >= expForLevel(lvl)) {
    rem -= expForLevel(lvl);
    lvl++;
  }
  return { level: lvl, exp: rem, totalExp: safeTotal };
}

function computeLedgerValue(baselineVal, ledger = [], resetAtMs = 0) {
  const valid = (ledger || [])
    .filter(e => e && e.id && itemTimestampMs(e) >= resetAtMs)
    .sort((a, b) => {
      const diff = itemTimestampMs(a) - itemTimestampMs(b);
      return diff !== 0 ? diff : String(a.id).localeCompare(String(b.id));
    });
  let lastSetIdx = -1;
  for (let i = 0; i < valid.length; i++) {
    if (valid[i].kind === 'set') lastSetIdx = i;
  }
  let val = lastSetIdx >= 0 ? (Number(valid[lastSetIdx].s) || 0) : (Number(baselineVal) || 0);
  for (let i = lastSetIdx + 1; i < valid.length; i++) {
    if (valid[i].kind === 'delta') val += (Number(valid[i].d) || 0);
  }
  return val;
}

/** Chỉ union các mảng append-only (không bao giờ sửa/xóa). */
const APPEND_ONLY_KEYS = ['sessions', 'intervals', 'achievements', 'penaltyTickets', 'coinLedger', 'expLedger'];

/** Các key khác: local thắng nếu local.updatedAt mới hơn (LWW nhẹ — không deep-merge từng trường). */
const LWW_KEYS = [
  'coins', 'exp', 'totalExp', 'level', 'passiveCoinUpgrades',
  'restPasses', 'activeRestPass', 'contracts', 'dailyBets', 'tasks',
  'tradeItems', 'tradeHistory', 'loans',
  'activeBlock', 'timerSession', '_pendingReward', 'dailyGoalMins', 'recap',
];

/**
 * Merge local ⇄ remote:
 *  - append-only keys → union theo id (mới hơn thắng, không mất bản ghi)
 *  - coinLedger / expLedger → cộng dồn giao dịch từ cả 2 thiết bị, không bị mất Xu khi dùng song song
 *  - các key khác → LWW theo updatedAt tổng thể
 *  - mode 'append' → CHỈ union append-only keys (dùng cho pull giữa 2 phiên đang mở)
 */
function mergeStates(local, remote, mode = 'lww') {
  const out = { ...local };
  const ts = x => Date.parse((x && x.updatedAt) || '') || 0;
  const resetLocal = Date.parse((local && local.resetAt) || '') || 0;
  const resetRemote = Date.parse((remote && remote.resetAt) || '') || 0;
  const resetAtMs = Math.max(resetLocal, resetRemote);
  out.resetAt = resetAtMs > 0 ? new Date(resetAtMs).toISOString() : null;

  // 1) Append-only — luôn union
  APPEND_ONLY_KEYS.forEach(k => {
    out[k] = unionById(local[k] || [], remote[k] || []);
  });
  out.deletedSessions = { ...(local.deletedSessions || {}) };
  Object.entries(remote.deletedSessions || {}).forEach(([id, at]) => {
    if (!out.deletedSessions[id] || at > out.deletedSessions[id]) out.deletedSessions[id] = at;
  });
  out.sessions = out.sessions.filter(s => {
    if (out.deletedSessions[s.id]) return false;
    if (resetAtMs > 0 && itemTimestampMs(s) > 0 && itemTimestampMs(s) < resetAtMs) return false;
    return true;
  });
  out.intervals = dedupeIntervals(
    out.intervals.filter(iv => !(resetAtMs > 0 && (iv.end || iv.start || 0) < resetAtMs))
  );
  if (resetAtMs > 0) {
    out.coinLedger = out.coinLedger.filter(e => itemTimestampMs(e) >= resetAtMs);
    out.expLedger = out.expLedger.filter(e => itemTimestampMs(e) >= resetAtMs);
  }

  // Chọn baseline cho ledger (ưu tiên baseline cũ hơn nếu cả 2 cùng có để giữ điểm xuất phát chung)
  const bLocal = local.ledgerBaseline || null;
  const bRemote = remote.ledgerBaseline || null;
  if (bLocal && bRemote) {
    const tL = Date.parse(bLocal.at || '') || 0;
    const tR = Date.parse(bRemote.at || '') || 0;
    out.ledgerBaseline = tL <= tR ? bLocal : bRemote;
  } else {
    out.ledgerBaseline = bLocal || bRemote || null;
  }

  if (mode === 'append') {
    if (out.ledgerBaseline || out.coinLedger.length || out.expLedger.length) {
      const base = out.ledgerBaseline || { coins: 0, totalExp: 0 };
      out.coins = computeLedgerValue(base.coins, out.coinLedger, resetAtMs);
      const derived = deriveLevelAndExp(computeLedgerValue(base.totalExp, out.expLedger, resetAtMs));
      out.totalExp = derived.totalExp;
      out.level = derived.level;
      out.exp = derived.exp;
    }
    return out;
  }

  // 2) Các key khác — local thắng nếu mới hơn
  const localNewer = ts(local) >= ts(remote);
  const takeFrom = localNewer ? local : remote;
  const skipFrom = localNewer ? remote : local;
  LWW_KEYS.forEach(k => {
    if (takeFrom[k] !== undefined) out[k] = takeFrom[k];
    else if (skipFrom[k] !== undefined) out[k] = skipFrom[k];
  });

  // 3) Tính lại Xu & EXP từ ledger nếu đã kích hoạt ledger (tránh LWW ghi đè mất Xu/EXP)
  if (out.ledgerBaseline || out.coinLedger.length || out.expLedger.length) {
    const base = out.ledgerBaseline || { coins: takeFrom.coins || 0, totalExp: takeFrom.totalExp || 0 };
    out.coins = computeLedgerValue(base.coins, out.coinLedger, resetAtMs);
    const derived = deriveLevelAndExp(computeLedgerValue(base.totalExp, out.expLedger, resetAtMs));
    out.totalExp = derived.totalExp;
    out.level = derived.level;
    out.exp = derived.exp;
  }

  out.updatedAt = takeFrom.updatedAt || null;

  return out;
}

// ═══════════════════════════════════════════
// 1c. STATS — Aggregation layer (single source of truth)
// ═══════════════════════════════════════════

function getWeekStart(d) {
  const mon = new Date(d);
  mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  mon.setHours(0, 0, 0, 0);
  return mon;
}

function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Map { 'YYYY-MM-DD': totalMins } từ state.sessions (theo ngày LOCAL). */
function getTimerStudySegments(s, end) {
  const pauses = s.pauseSpans || [];
  const knownPauseMs = pauses.reduce((sum, p) => sum + p.end - p.start, 0);
  // Older saved timers only have the total paused duration.
  let cursor = s.startTime + Math.max(0, (s.accumulatedPauseTime || 0) - knownPauseMs);
  const segments = [];
  pauses.forEach(p => {
    if (p.start > cursor) segments.push({ start: cursor, end: Math.min(end, p.start) });
    cursor = Math.max(cursor, p.end);
  });
  if (end > cursor) segments.push({ start: cursor, end });
  return segments;
}

// Split actual study time at local day/hour boundaries; exclude breaks and pauses.
function forEachStudySlice(session, boundary, visit) {
  if (!Array.isArray(session.studySegments)) {
    const date = new Date(session.date);
    if (Number.isFinite(date.getTime())) visit(date, session.durationMins || 0);
    return;
  }
  session.studySegments.forEach(({ start, end }) => {
    let cursor = start;
    while (cursor < end) {
      const date = new Date(cursor);
      const next = new Date(cursor);
      if (boundary === 'day') next.setHours(24, 0, 0, 0);
      else next.setHours(Math.floor(next.getHours() / 4) * 4 + 4, 0, 0, 0);
      const stop = Math.min(end, next.getTime());
      if (!(stop > cursor)) break;
      visit(date, (stop - cursor) / 60000);
      cursor = stop;
    }
  });
}

function buildDailyMinutesMap() {
  const map = {};
  (state.sessions || []).forEach(s => {
    if (!s || !s.date) return;
    forEachStudySlice(s, 'day', (date, mins) => {
      const key = formatDateInput(date);
      map[key] = (map[key] || 0) + Math.round(mins * 60000);
    });
  });
  Object.keys(map).forEach(key => { map[key] /= 60000; });
  return map;
}

const Stats = {
  _cache: null,
  _cacheKey: null,
  _source: null,
  _version: 0,

  invalidate() { this._cache = null; this._cacheKey = null; this._source = null; this._version++; },

  daily() {
    const arr = state.sessions || [];
    const key = this._version + ':' + arr.length + ':' + (arr.slice(-1)[0] || {}).id + ':' +
      state.updatedAt + ':' + new Date().getTimezoneOffset();
    if (this._cache && this._source === arr && this._cacheKey === key) return this._cache;
    this._cache = buildDailyMinutesMap();
    this._source = arr;
    this._cacheKey = key;
    return this._cache;
  },

  minsAt(date) { return this.daily()[formatDateInput(date)] || 0; },
  minsByDay(dateStr) { return this.daily()[dateStr] || 0; },
  dayMins(dateStr) { return this.minsByDay(dateStr); },

  /** 7 mảng phút, bắt đầu từ ngày đầu tuần của `weekStartD` (Thứ 2). */
  weekArray(weekStartD) {
    const out = [];
    for (let i = 0; i < 7; i++) out.push(this.minsAt(addDays(weekStartD, i)));
    return out;
  },
  weekTotal(weekStartD) { return this.weekArray(weekStartD).reduce((a, b) => a + b, 0); },
  weekActiveDays(weekStartD) { return this.weekArray(weekStartD).filter(m => m > 0).length; },

  monthTotal(y, m) {
    const first = new Date(y, m, 1);
    const days = new Date(y, m + 1, 0).getDate();
    let sum = 0;
    for (let i = 0; i < days; i++) sum += this.minsAt(addDays(first, i));
    return sum;
  },

  yearTotal(y) {
    let sum = 0;
    for (let m = 0; m < 12; m++) sum += this.monthTotal(y, m);
    return sum;
  },

  yearQuarterTotal(y, q) {
    let sum = 0;
    for (let m = q * 3; m < q * 3 + 3; m++) sum += this.monthTotal(y, m);
    return sum;
  },

  /**
   * Streak = chuỗi ngày LIÊN TIẾP có học, đếm về quá khứ.
   * Hôm nay được tính nếu đã học (kể cả khi chưa đủ ngưỡng).
   * minMins = -1 → chỉ cần > 0 phút.
   */
  streak(minMins = 1) {
    const map = this.daily();
    const qualifies = d => {
      const v = map[formatDateInput(d)] || 0;
      return minMins < 0 ? v > 0 : v >= minMins;
    };
    const days = Object.keys(map).filter(k => map[k] > 0);
    if (days.length === 0) return { current: 0, best: 0 };

    let current = 0;
    let cursor = new Date(); cursor.setHours(0, 0, 0, 0);
    if (!qualifies(cursor)) cursor = addDays(cursor, -1);
    while (qualifies(cursor)) { current++; cursor = addDays(cursor, -1); }

    // Best — duyệt các mốc tăng dần
    const sorted = days.sort();
    let best = 0, run = 0, prev = null;
    sorted.forEach(k => {
      const ok = minMins < 0 ? true : (map[k] || 0) >= minMins;
      if (!ok) { return; }
      if (prev) {
        const diff = Math.round((new Date(k + 'T00:00:00') - new Date(prev + 'T00:00:00')) / 86400000);
        run = diff === 1 ? run + 1 : 1;
      } else run = 1;
      if (run > best) best = run;
      prev = k;
    });

    return { current, best };
  },

  totalAllTime() { return Object.values(this.daily()).reduce((a, b) => a + b, 0); },

  /** Tổng phút 7 ngày gần nhất (kể cả hôm nay). */
  last7Days() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let sum = 0;
    for (let i = 0; i < 7; i++) sum += this.minsAt(addDays(today, -i));
    return sum;
  },

  /** So sánh kỳ hiện tại với kỳ liền trước. mode: week|month|quarter|year */
  compare(mode, now = new Date()) {
    let curr, prev, prevLabel;
    if (mode === 'week') {
      const m = getWeekStart(now);
      curr = this.weekTotal(m);
      prev = this.weekTotal(addDays(m, -7));
      prevLabel = 'Tuần trước';
    } else if (mode === 'month') {
      const y = now.getFullYear(), m = now.getMonth();
      curr = this.monthTotal(y, m);
      const pm = m === 0 ? 11 : m - 1, py = m === 0 ? y - 1 : y;
      prev = this.monthTotal(py, pm);
      prevLabel = m === 0 ? 'Tháng 12 năm trước' : 'Tháng trước';
    } else if (mode === 'quarter') {
      const y = now.getFullYear(), q = Math.floor(now.getMonth() / 3);
      curr = this.yearQuarterTotal(y, q);
      prev = q === 0 ? this.yearQuarterTotal(y - 1, 3) : this.yearQuarterTotal(y, q - 1);
      prevLabel = q === 0 ? `Q4/${y - 1}` : `Q${q}/${y}`;
    } else {
      const y = now.getFullYear();
      curr = this.yearTotal(y);
      prev = this.yearTotal(y - 1);
      prevLabel = `Năm ${y - 1}`;
    }
    const delta = curr - prev;
    const pct = prev > 0 ? (delta / prev) * 100 : null;
    return { curr, prev, delta, pct, prevLabel };
  },

  /**
   * So sánh "tính đến ngày này" của 2 năm.
   * to: mốc kết thúc (mặc định = hôm nay, giờ hiện tại).
   */
  compareYearToDate(y1, y2, to = null) {
    const end = to || new Date();
    const build = y => {
      const lastDay = new Date(y, end.getMonth() + 1, 0).getDate();
      const cutoff = new Date(y, end.getMonth(), Math.min(end.getDate(), lastDay));
      let sum = 0;
      let cur = new Date(y, 0, 1);
      while (cur <= cutoff) { sum += this.minsAt(cur); cur = addDays(cur, 1); }
      return sum;
    };
    const a = build(y1), b = build(y2);
    return { a, b, diff: a - b, pct: b > 0 ? ((a - b) / b) * 100 : null };
  },

  compareMonthYears(y, m, throughDay) {
    const sum = year => {
      const days = Math.min(throughDay, new Date(year, m + 1, 0).getDate());
      let total = 0;
      for (let day = 1; day <= days; day++) total += this.minsAt(new Date(year, m, day));
      return total;
    };
    const a = sum(y), b = sum(y - 1);
    return { a, b, diff: a - b, pct: b > 0 ? ((a - b) / b) * 100 : null };
  },

  quarterWeeks(y, qi) {
    const weeks = getQuarterWeeks(y, qi);
    const start = new Date(y, qi * 3, 1), end = new Date(y, qi * 3 + 3, 1);
    const minutes = weeks.map(monday => {
      let total = 0;
      for (let i = 0; i < 7; i++) {
        const day = addDays(monday, i);
        if (day >= start && day < end) total += this.minsAt(day);
      }
      return total;
    });
    return { weeks, minutes };
  },

  /** Phân bố phút học theo khung giờ — 6 bucket × 4 tiếng. */
  hourBuckets() {
    const buckets = new Array(6).fill(0);
    (state.sessions || []).forEach(s => {
      if (!s || !s.date) return;
      forEachStudySlice(s, 'hour', (date, mins) => {
        buckets[Math.min(5, Math.floor(date.getHours() / 4))] += Math.round(mins * 60000);
      });
    });
    return buckets.map(ms => ms / 60000);
  },
};

// ═══════════════════════════════════════════

// ═══════════════════════════════════════════
// 1d. LIVE TRACKING — heartbeat chống mất dữ liệu
//      + log khoảng nghỉ (gap) cho heatmap
// ═══════════════════════════════════════════

const LIVE_SESSION_KINDS = ['main']; // 'break' KHÔNG tính giờ học
const LIVE_FLUSH_MS = 15000;                    // phải ≥15s mới ghi 1 khoảng
const HEARTBEAT_EVERY_MS = 30000;
const MAX_LIVE_INTERSECT_MS = 2 * 60 * 60 * 1000; // chống ghi trùng quá 2h

const LiveTracker = (() => {
  const LS_KEY = 'momentum_live_log_v1';
  let _timer = null;
  let _lastHb = 0;
  // _in (localStorage): {sessionId, kind, startTime, accMs, isPaused,
  //                       pauseStartTime, accumulatedPauseTime, lastSeen}

  function load() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || null; } catch { return null; }
  }
  function persist(o) {
    try {
      if (o) localStorage.setItem(LS_KEY, JSON.stringify(o));
      else localStorage.removeItem(LS_KEY);
    } catch {}
  }

  function pushInterval(start, end) {
    if (!(end > start)) return;
    if (findDuplicateRange(start, end)) return;
    if (!state.intervals) state.intervals = [];
    state.intervals.push({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      start, end, kind: 'study',
      createdAt: new Date(start).toISOString(),
    });
    if (state.intervals.length > 2000) state.intervals.splice(0, state.intervals.length - 2000);
  }

  /** Ghi 1 khoảng nghỉ — chỉ để vẽ heatmap, KHÔNG cộng vào giờ học. */
  function logGap(start, end) {
    if (!(end > start)) return;
    if (!state.intervals) state.intervals = [];
    state.intervals.push({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      start, end, kind: 'gap',
      createdAt: new Date(start).toISOString(),
    });
    if (state.intervals.length > 2000) state.intervals.splice(0, state.intervals.length - 2000);
  }

  /**
   * Flush phiên live (mới start / vừa pause / vừa kết thúc) → 1 khoảng học.
   * Tự loại trùng với các khoảng đã có.
   */
  function flushLive() {
    const in_ = load();
    if (!in_) return;
    const s = state.timerSession;
    const stillSame = s && s.startTime === in_.startTime && LIVE_SESSION_KINDS.includes(s.type);
    const running = stillSame && !s.isPaused;
    const end = running ? Date.now() : in_.lastSeen;
    const total = (in_.accMs || 0) + (running ? Math.max(0, end - in_.lastSeen) : 0);
    persist(null);
    if (total < LIVE_FLUSH_MS) return;
    pushInterval(in_.startTime, in_.startTime + total);
    Stats.invalidate();
  }

  /** Tick 1s — quản lý live interval, heartbeat 30s, rồi UIFx.onSecond(). */
  function tick() {
    const s = state.timerSession;
    const in_ = load();

    if (s && LIVE_SESSION_KINDS.includes(s.type)) {
      const same = in_ && in_.startTime === s.startTime;
      if (!same) {
        persist({  // phiên mới bắt đầu
          sessionId: s.startTime,
          kind: s.type,
          startTime: s.startTime,
          accMs: 0,
          isPaused: s.isPaused,
          pauseStartTime: s.pauseStartTime,
          accumulatedPauseTime: s.accumulatedPauseTime,
          lastSeen: Date.now()
        });
      } else if (s.isPaused) {
        if (!in_.isPaused) flushLive(); // vừa pause → lưu ngay phần đã học
      } else {
        const now = Date.now();
        if (in_.isPaused) {
          persist({  // vừa resume → mở khoảng live mới từ mốc tiếp tục
            sessionId: s.startTime, kind: s.type, startTime: now, accMs: 0,
            isPaused: false, pauseStartTime: null, accumulatedPauseTime: 0, lastSeen: now
          });
        } else {
          in_.accMs = in_.accMs || 0;
          in_.lastSeen = now;   // dấu vết để recover nếu app crash
          persist(in_);
          if (now - _lastHb >= HEARTBEAT_EVERY_MS) _lastHb = now;
        }
      }
    } else if (in_) {
      flushLive();  // vừa sang break / kết thúc → flush nốt
    }

    UIFx.onSecond();
  }

  function start() {
    if (_timer) return;
    _timer = setInterval(tick, 1000);
  }
  function stop() {
    if (_timer) { clearInterval(_timer); _timer = null; }
    flushLive();
  }

  return { start, stop, tick, flushLive, load, persist, pushInterval, logGap };
})();

/**
 * Gỡ nợ khi mở app: live interval sót (app bị tắt/crash giữa phiên)
 * được khôi phục vào ngưỡng an toàn. Trả về số phút đã khôi phục.
 */
function recoverLiveLog() {
  const in_ = LiveTracker.load();
  if (!in_) return 0;
  const s = state.timerSession;

  // Case A — vẫn còn phiên study đang mở (đóng tab giữa chừng)
  if (s && LIVE_SESSION_KINDS.includes(s.type) && in_.startTime === s.startTime) {
    let recoveredMs;
    if (s.isPaused) {
      recoveredMs = in_.accMs || 0;
    } else {
      const closedAt = in_.lastSeen;
      const now = Date.now();
      const capMs = Math.max(0, (s.targetEndTime || 0) - in_.startTime); // tối đa = thời lượng phiên
      const raw = (in_.accMs || 0) + Math.max(0, Math.min(now, s.targetEndTime || now) - closedAt);
      recoveredMs = Math.min(raw, capMs);
      in_.accMs = recoveredMs;                       // tránh tính trùng lần sau
      in_.lastSeen = Math.min(now, s.targetEndTime || now);
      LiveTracker.persist(in_);
    }
    const start = in_.startTime, end = in_.startTime + recoveredMs;
    if (recoveredMs >= LIVE_FLUSH_MS && !findDuplicateRange(start, end)) {
      if (!state.intervals) state.intervals = [];
      state.intervals.push({
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        start, end, kind: 'study'
      });
      Stats.invalidate();
      saveState();
      return Math.round(recoveredMs / 60000);
    }
    return 0;
  }

  // Case B — phiên đã kết thúc trong khi app đóng → flush nốt
  const before = (state.intervals || []).length;
  LiveTracker.flushLive();
  return (state.intervals || []).length > before ? 1 : 0;
}

// ═══════════════════════════════════════════
// 1e. UI FX — tiêu đề tab, notification, streak badge
// ═══════════════════════════════════════════

const UIFx = (() => {
  const NOTIFY_KEY = 'momentum_notify_enabled';
  const BASE_TITLE = '🕰️ Timer';
  let _notifiedFor = {};   // guard tránh bắn notification lặp

  function notifyEnabled() {
    return localStorage.getItem(NOTIFY_KEY) === 'true';
  }
  function setNotifyEnabled(v) {
    localStorage.setItem(NOTIFY_KEY, v ? 'true' : 'false');
    const btn = document.getElementById('btn-notify-toggle');
    const lbl = document.getElementById('notify-label');
    if (btn) btn.textContent = v ? 'Bật' : 'Tắt';
    if (lbl) lbl.textContent = v ? 'Bật' : 'Tắt';
  }

  function notify(title, body) {
    if (!notifyEnabled() || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try { new Notification(title, { body, tag: 'timer-' + title }); } catch {}
  }

  function requestNotifyPermission() {
    if (!('Notification' in window)) {
      showToast('Trình duyệt này không hỗ trợ thông báo.', 'warning');
      return;
    }
    Notification.requestPermission().then(p => {
      setNotifyEnabled(p === 'granted');
      showToast(p === 'granted' ? 'Đã bật thông báo.' : 'Đã từ chối thông báo.', p === 'granted' ? 'success' : 'info');
    });
  }

  /** Cập nhật tiêu đề tab theo timer đang chạy. */
  function updateTitle() {
    const s = state.timerSession;
    if (!s) { document.title = BASE_TITLE; return; }
    const rem = getRemainingMs();
    const mmss = formatTime(rem);
    const prefix = s.isPaused ? '(Tạm dừng) ' : '';
    document.title = `${prefix}${mmss} — ${BASE_TITLE}`;
  }

  /** Được gọi mỗi giây từ LiveTracker.tick(). */
  function onSecond() {
    const s = state.timerSession;
    if (s) {
      updateTitle();
      if (!s.isPaused && s.type !== 'break') {
        const remSec = Math.ceil(getRemainingMs() / 1000);
        if (remSec === 60 && !_notifiedFor['m1']) {
          _notifiedFor['m1'] = true;
          notify('Còn 1 phút', 'Sắp hoàn thành phiên học.');
          setTimeout(() => { _notifiedFor['m1'] = false; }, 70000);
        }
      }
    } else {
      document.title = BASE_TITLE;
    }
    const now = Date.now();
    if (!onSecond._last || now - onSecond._last > 30000) {
      onSecond._last = now;
      renderStreakBadge();
    }
  }

  return { notifyEnabled, setNotifyEnabled, requestNotifyPermission, updateTitle, onSecond };
})();

/** Badge streak nhỏ trên header (nếu có #streak-badge). */
function renderStreakBadge() {
  const el = document.getElementById('streak-badge');
  if (!el) return;
  const { current } = Stats.streak(-1);
  el.textContent = current > 0 ? `${current} ngày` : '—';
  el.title = `Streak hiện tại: ${current} ngày học liên tiếp`;
}

/** true nếu khoảng [start,end] đã tồn tại (trùng ≥80% với 1 khoảng đã lưu). */
function findDuplicateRange(start, end) {
  const len = end - start;
  if (!(len > 0)) return false;
  return (state.intervals || []).some(iv => {
    if (iv.kind !== 'study') return false;
    const overlap = Math.min(end, iv.end) - Math.max(start, iv.start);
    if (overlap <= 0) return false;
    const minLen = Math.min(len, iv.end - iv.start);
    return minLen > 0 && overlap >= minLen * 0.8;
  });
}

// 1b. GITHUB GIST SYNC
// ═══════════════════════════════════════════

const GistSync = (() => {
  const SETTINGS_KEY       = 'momentum_gist_settings';
  const GIST_FILENAME      = 'momentum_engine_data.json';
  const BACKUP_PREFIX      = 'momentum_backup_';
  const MAX_BACKUPS        = 5;
  const BACKUP_INTERVAL_MS = 15 * 60 * 1000; // tạo tối đa 1 bản sao lưu tự động mỗi 15 phút
  const API_BASE           = 'https://api.github.com';

  let _pushTimer = null;      // debounce timer id
  let _isSyncing = false;     // prevent concurrent sync
  let _initialized = false;   // prevent push before first pull is done
  let _pendingPush = false;
  let _pendingPull = null;
  let _lastRemoteUpdatedAt = null;

  function syncSignature(value) {
    return JSON.stringify([...APPEND_ONLY_KEYS, ...LWW_KEYS, 'deletedSessions', 'resetAt', 'ledgerBaseline', 'updatedAt']
      .map(key => [key, value[key] ?? DEFAULT_STATE[key] ?? null]));
  }

  function drainPending(allowPush = true) {
    if (_isSyncing) return;
    if (_pendingPull) {
      const next = _pendingPull;
      _pendingPull = null;
      syncFromRemote(next.options).then(result => next.resolve.forEach(resolve => resolve(result)));
    } else if (allowPush && _pendingPush && _initialized && isConfigured()) {
      debouncedPush();
    }
  }

  /* ── Helpers ─────────────────────────────────────────────────────── */

  function getSettings() {
    try {
      return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
    } catch { return {}; }
  }

  function saveSettings(token, gistId) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ token, gistId }));
  }

  function setStatus(msg, type = 'idle') {
    // type: 'idle' | 'syncing' | 'ok' | 'error'
    const statusEl  = document.getElementById('gist-sync-status');
    const iconEl    = document.getElementById('gist-header-icon');
    if (statusEl) {
      statusEl.textContent = msg;
      statusEl.className   = `gist-status gist-status--${type}`;
    }
    if (iconEl) {
      iconEl.className = `gist-header-icon gist-icon--${type}`;
      iconEl.title     = msg;
    }
  }

  function buildHeaders(token) {
    return {
      'Authorization': `Bearer ${token}`,
      'Accept':        'application/vnd.github+json',
      'Content-Type':  'application/json',
    };
  }

  /** Tên file backup theo timestamp ISO (sortable, human-readable). */
  function backupFileName(d = new Date()) {
    const pad = n => String(n).padStart(2, '0');
    return `${BACKUP_PREFIX}${d.getUTCFullYear()}${pad(d.getUTCMonth()+1)}${pad(d.getUTCDate())}`
         + `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z.json`;
  }

  /** Lấy danh sách tên file backup hiện có (mới nhất trước). */
  function listBackupFiles(files) {
    if (!files) return [];
    return Object.keys(files)
      .filter(n => n.startsWith(BACKUP_PREFIX))
      .sort((a, b) => a.localeCompare(b)) // ISO-T → sort tăng dần
      .reverse();                          // mới nhất đầu
  }

  /* ── Core API calls ──────────────────────────────────────────────── */

  async function fetchGist(token, gistId) {
    const res = await fetch(`${API_BASE}/gists/${gistId}?_t=${Date.now()}`, {
      headers: buildHeaders(token),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`GET gist failed: ${res.status} ${res.statusText}`);
    return res.json();
  }

  async function patchGist(token, gistId, content) {
    const body = JSON.stringify({
      files: { [GIST_FILENAME]: { content } },
    });
    const res = await fetch(`${API_BASE}/gists/${gistId}`, {
      method:  'PATCH',
      headers: buildHeaders(token),
      body,
    });
    if (!res.ok) throw new Error(`PATCH gist failed: ${res.status} ${res.statusText}`);
    return res.json();
  }

  /**
   * Ghi dữ liệu chính + tạo 1 bản sao lưu mới (theo chu kỳ BACKUP_INTERVAL_MS hoặc khi forceBackup),
   * đồng thời xoá các bản cũ để luôn chỉ giữ tối đa MAX_BACKUPS bản gần nhất.
   * Trả về: { main, backup, removed[], gist }
   */
  async function patchWithBackups(token, gistId, content, current = null, { forceBackup = false } = {}) {
    // 1) Xem hiện có bao nhiêu backup
    const cur = current || await fetchGist(token, gistId);
    const existing = listBackupFiles(cur.files);

    // 2) Chỉ tạo backup mới nếu chưa có backup nào, quá BACKUP_INTERVAL_MS, hoặc được yêu cầu forceBackup
    const latestBackupAt = existing.length ? parseBackupTime(existing[0]) : null;
    const shouldCreateBackup = forceBackup || !latestBackupAt ||
      (Date.now() - latestBackupAt.getTime() >= BACKUP_INTERVAL_MS);

    if (!shouldCreateBackup) {
      const json = await patchGist(token, gistId, content);
      return { main: GIST_FILENAME, backup: null, removed: [], gist: json };
    }

    // 3) Tính bản cũ cần xoá (để sau khi thêm 1 bản mới vẫn ≤ MAX_BACKUPS)
    const keep = existing.slice(0, Math.max(0, MAX_BACKUPS - 1));
    const drop = existing.filter(n => !keep.includes(n)); // phần dư vượt hạn mức

    // 4) Tên bản mới — tránh trùng nếu 2 lần push trong cùng giây
    let name = backupFileName();
    if (existing.includes(name)) {
      name = backupFileName(new Date(Date.now() + 1000));
    }

    // 5) Gộp payload: ghi main + backup mới, xoá (null) các bản dư
    const files = {
      [GIST_FILENAME]: { content },
      [name]:          { content },
    };
    drop.forEach(n => { files[n] = null; });

    const res = await fetch(`${API_BASE}/gists/${gistId}`, {
      method:  'PATCH',
      headers: buildHeaders(token),
      body: JSON.stringify({ files }),
    });
    if (!res.ok) throw new Error(`PATCH gist failed: ${res.status} ${res.statusText}`);
    const json = await res.json();
    return { main: GIST_FILENAME, backup: name, removed: drop, gist: json };
  }

  async function postGist(token) {
    const body = JSON.stringify({
      description: 'Timer — sync data',
      public:      false,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify({ _created: new Date().toISOString() }),
        },
      },
    });
    const res = await fetch(`${API_BASE}/gists`, {
      method:  'POST',
      headers: buildHeaders(token),
      body,
    });
    if (!res.ok) throw new Error(`POST gist failed: ${res.status} ${res.statusText}`);
    return res.json();
  }

  /* ── Pull (remote → local) ───────────────────────────────────────── */

  async function pull() {
    const { token, gistId } = getSettings();
    if (!token || !gistId) return null;  // not configured

    setStatus('Đang đồng bộ…', 'syncing');
    const data = await fetchGist(token, gistId);
    return readGistState(data, token);
  }

  async function readGistState(data, token) {
    const file = data.files && data.files[GIST_FILENAME];
    if (!file) return null;
    let content = file.content;
    if (file.truncated) {
      if (!file.raw_url) throw new Error('File Gist bị rút gọn nhưng thiếu đường dẫn bản đầy đủ.');
      const response = await fetch(file.raw_url, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) throw new Error(`GET raw gist failed: ${response.status}`);
      content = await response.text();
    }
    if (!content) return null;
    const remoteState = JSON.parse(content);
    // Remove internal sync metadata before merging
    delete remoteState._syncedAt;
    return remoteState;
  }

  /* ── Push (local → remote) ───────────────────────────────────────── */

  async function push({ force = false, forceBackup = false } = {}) {
    const { token, gistId } = getSettings();
    if (!token || !gistId) return;
    if (!_initialized && !force) return;  // wait until first pull completed

    // Read before writing so this device cannot erase changes just uploaded by another.
    const current = await fetchGist(token, gistId);
    const remoteState = await readGistState(current, token);
    refreshSharedState();
    if (!force && remoteState && Object.keys(remoteState).length > 1) {
      const prevSig = syncSignature(state);
      state = { ...createDefaultState(), ...mergeStates(state, remoteState) };
      state.deviceId = getDeviceId();
      const changed = syncSignature(state) !== prevSig;
      if (changed) {
        Stats.invalidate();
        persistLocalState();
        restoreStudyUI();
        updateHeaderUI();
        renderStats();
        renderGoals();
        renderDailyBets();
        renderTasks();
        renderAchievements();
        if (typeof renderTradeTab === 'function') renderTradeTab();
      }
    }
    const content = JSON.stringify({ ...state, _syncedAt: new Date().toISOString() }, null, 2);
    let updatedGist = null;
    try {
      const r = await patchWithBackups(token, gistId, content, current, { forceBackup });
      if (r.removed && r.removed.length) {
        console.info(`GistSync: tạo ${r.backup}, xoá ${r.removed.join(', ')}`);
      }
      updatedGist = r.gist;
    } catch (err) {
      // Fallback: nếu Gist API đang busy hoặc gist cũ, ghi thẳng main (tương thích)
      console.warn('GistSync patchWithBackups failed, fallback patchGist:', err);
      updatedGist = await patchGist(token, gistId, content);
    }
    if (updatedGist) {
      _lastRemoteUpdatedAt = updatedGist.updated_at || _lastRemoteUpdatedAt;
      try { await renderBackupList(updatedGist); } catch {}
    }
  }

  /* ── Public API ──────────────────────────────────────────────────── */

  async function pushNow({ force = false } = {}) {
    if (_pushTimer) { clearTimeout(_pushTimer); _pushTimer = null; }
    const { token, gistId } = getSettings();
    if (!token || !gistId) { showToast('Chưa cấu hình Gist.', 'warning'); return; }
    if (_isSyncing) { _pendingPush = true; return; }
    _isSyncing = true;
    _pendingPush = false;
    let succeeded = false;
    try {
      setStatus('Đang đẩy dữ liệu…', 'syncing');
      await push({ force, forceBackup: true });
      succeeded = true;
      const now = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      setStatus(`Đã đồng bộ lúc ${now}`, 'ok');
      showToast(`Đã đẩy dữ liệu lên Gist lúc ${now}.`, 'success');
    } catch (err) {
      _pendingPush = true;
      console.warn('GistSync pushNow error:', err);
      setStatus(`Lỗi đẩy: ${err.message}`, 'error');
      showToast(`Lỗi đẩy lên Gist: ${err.message}`, 'error');
    } finally {
      _isSyncing = false;
      drainPending(succeeded);
    }
  }

  function debouncedPush() {
    _pendingPush = true;
    if (_pushTimer) clearTimeout(_pushTimer);
    _pushTimer = setTimeout(async () => {
      _pushTimer = null;
      if (_isSyncing) return;
      const { token, gistId } = getSettings();
      if (!token || !gistId || !_initialized) return;
      _isSyncing = true;
      _pendingPush = false;
      let succeeded = false;
      try {
        setStatus('Đang đẩy dữ liệu…', 'syncing');
        await push();
        succeeded = true;
        const now = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        setStatus(`Đã đồng bộ lúc ${now}`, 'ok');
      } catch (err) {
        _pendingPush = true;
        console.warn('GistSync push error:', err);
        setStatus(`Lỗi đẩy: ${err.message}`, 'error');
      } finally {
        _isSyncing = false;
        drainPending(succeeded);
      }
    }, 600); // push nhanh để giảm lệch khi chuyển máy
  }

  // Pull from remote, then MERGE into local state.
  // mode: 'append' (chỉ union sessions/intervals — dùng cho pull giữa 2 phiên đang mở)
  //       | 'lww'  (union append-only + last-write-wins cho phần còn lại)
  async function syncFromRemote({ silent = false, mode = 'lww' } = {}) {
    if (_isSyncing) {
      return new Promise(resolve => {
        if (!_pendingPull) _pendingPull = { options: { silent, mode }, resolve: [] };
        else {
          _pendingPull.options.silent = _pendingPull.options.silent && silent;
          if (mode === 'lww') _pendingPull.options.mode = mode;
        }
        _pendingPull.resolve.push(resolve);
      });
    }
    const { token, gistId } = getSettings();
    if (!token || !gistId) {
      _initialized = true;
      return;
    }
    _isSyncing = true;
    let succeeded = false;
    if (!silent) setStatus('Đang tải dữ liệu…', 'syncing');
    try {
      const gistData = await fetchGist(token, gistId);
      _lastRemoteUpdatedAt = gistData.updated_at || _lastRemoteUpdatedAt;
      const remoteState = await readGistState(gistData, token);
      if (remoteState && Object.keys(remoteState).length > 1) {
        refreshSharedState();
        // Remote có dữ liệu thật — GỘP thay vì ghi đè (tránh mất 2 thiết bị song song)
        state = { ...createDefaultState(), ...mergeStates(state, remoteState, mode) };
        state.deviceId = getDeviceId();   // luôn giữ ID của máy này
        if (syncSignature(state) !== syncSignature(remoteState)) _pendingPush = true;
        Stats.invalidate();
        try {
          persistLocalState();
        } catch {}
        restoreStudyUI();
        updateHeaderUI();
        renderStats();
        renderGoals();
        renderDailyBets();
        renderTasks();
        renderAchievements();
        if (typeof renderTradeTab === 'function') renderTradeTab();
        if (!silent) showToast('Đã tải và gộp dữ liệu từ Gist.', 'info');
      } else _pendingPush = true;
      succeeded = true;
      const now = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      setStatus(`Đã đồng bộ lúc ${now}`, 'ok');
      try { await renderBackupList(gistData); } catch {}
    } catch (err) {
      console.warn('GistSync pull error:', err);
      setStatus(`Lỗi tải: ${err.message}`, 'error');
      if (!silent) showToast(`Lỗi đồng bộ: ${err.message}`, 'error');
    } finally {
      _isSyncing = false;
      _initialized = true;
      drainPending(succeeded);
    }
  }

  async function createNewGist() {
    const token = document.getElementById('gist-token-input').value.trim();
    if (!token) { showToast('Vui lòng nhập GitHub Token trước.', 'warning'); return; }

    setStatus('Đang tạo Gist mới…', 'syncing');
    const btn = document.getElementById('btn-create-gist');
    btn.disabled = true;
    try {
      const data = await postGist(token);
      document.getElementById('gist-id-input').value = data.id;
      saveSettings(token, data.id);
      _initialized = true;
      setStatus('Đã tạo Gist thành công.', 'ok');
      showToast('Gist đã được tạo. Token và Gist ID đã được lưu.', 'success');
      populateSettingsUI();
    } catch (err) {
      setStatus(`Lỗi: ${err.message}`, 'error');
      showToast(`Không thể tạo Gist: ${err.message}`, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  async function saveSettingsAndSync() {
    const token  = document.getElementById('gist-token-input').value.trim();
    const gistId = document.getElementById('gist-id-input').value.trim();
    if (!token)  { showToast('Vui lòng nhập GitHub Token.', 'warning'); return; }
    if (!gistId) { showToast('Vui lòng nhập Gist ID (hoặc bấm Tạo Gist mới).', 'warning'); return; }

    saveSettings(token, gistId);
    _initialized = false; // reset so pull can happen fresh
    showToast('Đã lưu cài đặt. Đang đồng bộ…', 'info');
    await syncFromRemote();
  }

  function populateSettingsUI() {
    const { token, gistId } = getSettings();
    const tokenEl  = document.getElementById('gist-token-input');
    const gistIdEl = document.getElementById('gist-id-input');
    if (tokenEl && token)  tokenEl.value  = token;
    if (gistIdEl && gistId) gistIdEl.value = gistId;

    const { token: t, gistId: g } = getSettings();
    const configured = !!(t && g);
    const infoEl = document.getElementById('gist-configured-info');
    if (infoEl) {
      infoEl.textContent = configured
        ? `Đang đồng bộ với Gist: ${g}`
        : 'Chưa cấu hình — nhập token và Gist ID bên dưới.';
      infoEl.className = `gist-configured-info ${configured ? 'gist-info--ok' : 'gist-info--warn'}`;
    }
  }

  function isConfigured() {
    const { token, gistId } = getSettings();
    return !!(token && gistId);
  }

  /* ── BACKUP UI: render danh sách 5 bản sao ──────────────────────── */

  /** Tên file `momentum_backup_20260930T101500Z.json` → Date (đã trừ TZ) */
  function parseBackupTime(fileName) {
    const m = String(fileName).match(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/);
    if (!m) return null;
    const [, y, mo, d, h, mi, s] = m;
    return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
  }

  /** "3 phút trước" / "2 giờ trước" / "x ngày trước" */
  function relTime(date) {
    const sec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (sec < 60) return 'vừa xong';
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min} phút trước`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr} giờ trước`;
    const day = Math.floor(hr / 24);
    if (day < 30) return `${day} ngày trước`;
    const mon = Math.floor(day / 30);
    if (mon < 12) return `${mon} tháng trước`;
    return `${Math.floor(mon / 12)} năm trước`;
  }

  /** "15:04:22 — Thứ Tư, 30/09/2026 · 3 phút trước" */
  function formatBackupTime(fileName, at) {
    if (!at) {
      at = parseBackupTime(fileName);
      if (!at) return { when: fileName, ago: '' };
    }
    const time = at.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const date = at.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
    return { when: `${time} — ${date}`, ago: relTime(at) };
  }

  async function listBackups(prefetchedGist = null) {
    const { token, gistId } = getSettings();
    if (!token || !gistId) return [];
    const data = prefetchedGist || await fetchGist(token, gistId);
    const files = data.files || {};
    return listBackupFiles(files).map(name => {
      const f = files[name] || {};
      const bytes = typeof f.size === 'number' ? f.size : (f.content || '').length;
      const size  = bytes > 1024 ? `${(bytes/1024).toFixed(1)} KB` : `${bytes} B`;
      const at = parseBackupTime(name);
      const { when, ago } = formatBackupTime(name, at);
      return {
        name, size, when, ago,
        at,
        label: at ? at.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) : name,
      };
    });
  }

  async function renderBackupList(prefetchedGist = null) {
    const list = document.getElementById('gist-backup-list');
    const cnt  = document.getElementById('gist-backup-count');
    if (!list || !cnt) return;
    if (!isConfigured()) { list.innerHTML = ''; cnt.textContent = `0 / ${MAX_BACKUPS}`; return; }

    let backups = [];
    try { backups = await listBackups(prefetchedGist); }
    catch (e) { console.warn('renderBackupList', e); list.innerHTML = `<p class="settings-hint">Không tải được danh sách: ${escapeHtml(e.message)}</p>`; return; }

    cnt.textContent = `${backups.length} / ${MAX_BACKUPS}`;
    if (!backups.length) { list.innerHTML = ''; return; }

    list.innerHTML = backups.map(b => `
      <div class="gist-backup-row" data-file="${escapeHtml(b.name)}">
        <div class="gist-backup-meta">
          <div class="gist-backup-name">${escapeHtml(b.when)}${b.ago ? `<span class="gist-backup-ago">${escapeHtml(b.ago)}</span>` : ''}</div>
          <div class="gist-backup-sub">${escapeHtml(b.label)} · ${escapeHtml(b.size)}</div>
        </div>
        <button class="btn btn-secondary btn-small" data-restore="${escapeHtml(b.name)}">
          Khôi phục
        </button>
      </div>
    `).join('');

    // Event delegation (không dùng inline onclick để tránh lỗi scope/nhân bản)
    list.querySelectorAll('[data-restore]').forEach(btn => {
      btn.addEventListener('click', e => restoreBackup(e.currentTarget.dataset.restore));
    });
  }

  async function restoreBackup(filename) {
    const { token, gistId } = getSettings();
    if (!token || !gistId || !filename || !filename.startsWith(BACKUP_PREFIX)) return;

    const at = parseBackupTime(filename);
    const label = at ? formatBackupTime(filename, at) : { when: filename, ago: '' };
    const pretty = `${label.when}${label.ago ? ` (${label.ago})` : ''}`;

    const confirmed = await new Promise(resolve => {
      showConfirm('Khôi phục bản sao?', `Bạn sắp khôi phục “${pretty}”. Dữ liệu hiện tại sẽ bị thay thế.`, result => resolve(!!result));
    });
    if (!confirmed) return;

    if (_isSyncing) {
      showToast('Đang đồng bộ, vui lòng đợi xong rồi khôi phục lại.', 'warning');
      return;
    }
    if (_pushTimer) { clearTimeout(_pushTimer); _pushTimer = null; }
    _isSyncing = true;
    _pendingPush = false;
    let succeeded = false;
    setStatus('Đang khôi phục backup…', 'syncing');
    try {
      const data = await fetchGist(token, gistId);
      const f = (data.files || {})[filename];
      if (!f || !f.content) throw new Error('Không tìm thấy file backup');
      const parsed = JSON.parse(f.content);
      delete parsed._syncedAt;
      const prevTs = Date.parse(state.updatedAt || '') || 0;
      const restoredAt = new Date(Math.max(Date.now(), prevTs + 1)).toISOString();
      state = { ...createDefaultState(), ...parsed, deviceId: getDeviceId() };
      state.updatedAt = restoredAt;
      // Đặt ledger 'set' tại restoredAt để các thiết bị khác không cộng ngược giao dịch Xu/EXP cũ
      // (KHÔNG đặt resetAt = restoredAt vì sẽ lọc mất lịch sử sessions có trong bản backup)
      state.ledgerBaseline = { coins: state.coins || 0, totalExp: state.totalExp || 0, at: restoredAt };
      state.coinLedger = [{ id: makeLedgerId('restore-coin'), kind: 'set', s: state.coins || 0, at: restoredAt }];
      state.expLedger = [{ id: makeLedgerId('restore-exp'), kind: 'set', s: state.totalExp || 0, at: restoredAt }];
      LiveTracker.persist(null);
      Stats.invalidate();
      try { persistLocalState(); } catch {}
      restoreStudyUI();
      updateHeaderUI();
      renderWeeklyChart(); renderWeeklySummary();
      renderGoals(); renderDailyBets();
      renderTasks(); renderAchievements(); if (typeof renderTradeTab === 'function') renderTradeTab(); renderStats();
      await push({ force: true, forceBackup: true });
      succeeded = true;
      setStatus(`Đã khôi phục “${pretty}”`, 'ok');
      showToast(`Đã khôi phục bản sao “${pretty}”`, 'success');
    } catch (err) {
      console.warn('restoreBackup error:', err);
      setStatus(`Lỗi khôi phục: ${err.message}`, 'error');
      showToast(`Không thể khôi phục: ${err.message}`, 'error');
    } finally {
      _isSyncing = false;
      drainPending(succeeded);
    }
  }

  return {
    debouncedPush,
    pushNow,
    syncFromRemote,
    createNewGist,
    saveSettingsAndSync,
    populateSettingsUI,
    isConfigured,
    isSyncing: () => _isSyncing,
    getSettings,
    renderBackupList,
    listBackups,
    restoreBackup,
  };
})();

// ═══════════════════════════════════════════
// 2. ECONOMY & LEVELING
// ═══════════════════════════════════════════

function expForLevel(level) {
  return level * 100;
}

function getCoinMultiplier() {
  return 1 + (state.passiveCoinUpgrades * 0.10);
}

function addExp(amount, persist = true, ledgerId = null) {
  if (amount <= 0) return;
  const recorded = recordExpLedger({ delta: amount, id: ledgerId });
  if (!recorded) return;
  state.exp += amount;
  state.totalExp += amount;
  // Check level ups
  while (state.exp >= expForLevel(state.level)) {
    state.exp -= expForLevel(state.level);
    state.level++;
    SoundEngine.levelUp();
    showToast(`Lên cấp ${state.level}. Tiếp tục phát huy.`, 'success');
    const levelEl = document.getElementById('player-level');
    if (levelEl) {
      levelEl.classList.remove('level-up-flash');
      void levelEl.offsetWidth;
      levelEl.classList.add('level-up-flash');
    }
  }
  if (persist) saveState();
  updateHeaderUI();
}

function addCoins(amount, persist = true, ledgerId = null) {
  if (!Number.isFinite(amount) || amount === 0) return;
  const recorded = recordCoinLedger({ delta: amount, id: ledgerId });
  if (!recorded) return;
  state.coins += amount;

  // ── Trừng phạt phá sản: nợ quá -500 Xu ──
  if (state.coins < -500) {
    recordExpLedger({ setTo: 0, id: makeLedgerId('bankrupt') });
    state.exp = 0;
    state.totalExp = 0;
    state.level = 1;
    SoundEngine.bankrupt();
    showToast('Phá sản! Đã xóa sạch EXP và trở về Cấp 1 do nợ quá -500 Xu.', 'error');
  } else if (amount > 0) {
    SoundEngine.coinEarned();
  }

  if (persist) saveState();
  updateHeaderUI();
  const coinEl = document.getElementById('player-coins');
  if (coinEl) {
    coinEl.classList.remove('pop');
    void coinEl.offsetWidth;
    coinEl.classList.add('pop');
  }
}

function getMaxBet(durationMins) {
  if (durationMins >= 241) return 400;
  if (durationMins >= 181) return 300;
  if (durationMins >= 121) return 130;
  if (durationMins >= 91)  return 70;
  if (durationMins >= 31)  return 30;
  return 10; // <= 30 phút
}

// ═══════════════════════════════════════════
// 3. UI UPDATES — HEADER
// ═══════════════════════════════════════════

function updateHeaderUI() {
  document.getElementById('player-level').textContent = state.level;

  const needed = expForLevel(state.level);
  const pct = Math.min((state.exp / needed) * 100, 100);
  document.getElementById('exp-bar').style.width = pct + '%';
  document.getElementById('exp-text').textContent = `${state.exp} / ${needed}`;

  const coinEl = document.getElementById('player-coins');
  coinEl.textContent = state.coins;
  coinEl.classList.toggle('negative', state.coins < 0);
}

// ═══════════════════════════════════════════
// 4. TAB SWITCHING
// ═══════════════════════════════════════════

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-panel').forEach(panel => {
    const id = panel.id.replace('tab-', '');
    if (id === tabName) {
      panel.classList.remove('hidden');
      panel.classList.add('active');
    } else {
      panel.classList.add('hidden');
      panel.classList.remove('active');
    }
  });
  // Refresh tab-specific content
  if (tabName === 'study') {
    renderStats();
  } else if (tabName === 'trade') {
    renderTradeTab();
  } else if (tabName === 'goals') {
    renderGoals();
    checkDailyBets();
    renderDailyBets();
  } else if (tabName === 'tasks') {
    checkExpiredTasks();
    renderTasks();
  } else if (tabName === 'achievements') {
    renderAchievements();
  } else if (tabName === 'settings') {
    GistSync.populateSettingsUI();
    GistSync.renderBackupList();
  }
}

// ═══════════════════════════════════════════
// 5. TIMER ENGINE (Anti-Throttle)
// ═══════════════════════════════════════════

let timerRAF = null;
const CIRCUMFERENCE = 2 * Math.PI * 118; // r=118 in main timer SVG
const BREAK_CIRCUMFERENCE = 2 * Math.PI * 96; // r=96 in break timer SVG

function initTimerTicks() {
  const g = document.getElementById('timer-ticks');
  if (!g || g.children.length > 0) return;
  const ns = 'http://www.w3.org/2000/svg';
  const cx = 140, cy = 140;
  for (let i = 0; i < 60; i++) {
    const isMajor = i % 5 === 0;
    const angle = (i / 60) * Math.PI * 2;
    const rOuter = 132;
    const rInner = isMajor ? 124 : 128;
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', (cx + Math.cos(angle) * rInner).toFixed(2));
    line.setAttribute('y1', (cy + Math.sin(angle) * rInner).toFixed(2));
    line.setAttribute('x2', (cx + Math.cos(angle) * rOuter).toFixed(2));
    line.setAttribute('y2', (cy + Math.sin(angle) * rOuter).toFixed(2));
    if (isMajor) line.setAttribute('class', 'major');
    g.appendChild(line);
  }
}

function getTimerEndTime(s) {
  return s.startTime + s.durationMs + (s.accumulatedPauseTime || 0);
}

function getRemainingMs() {
  const s = state.timerSession;
  if (!s) return 0;
  if (s.isPaused) {
    // Time frozen at the moment pause was clicked
    const elapsed = s.pauseStartTime - s.startTime - s.accumulatedPauseTime;
    return Math.max(0, s.durationMs - elapsed);
  }
  const now = Date.now();
  const elapsed = now - s.startTime - s.accumulatedPauseTime;
  return Math.max(0, s.durationMs - elapsed);
}

function formatTime(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const sec = totalSec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function updateTimerDisplay() {
  const s = state.timerSession;
  if (!s) return;

  const remaining = getRemainingMs();
  const progress = Math.max(0, Math.min(1, 1 - (remaining / s.durationMs)));

  // Update time text
  document.getElementById('timer-time').textContent = formatTime(remaining);

  // Update SVG ring
  const ring = document.getElementById('timer-progress');
  if (ring) {
    ring.style.strokeDasharray = CIRCUMFERENCE;
    ring.style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);
  }

  // Update moving head dot (SVG is rotated -90deg so angle 0 is 12 o'clock)
  const dot = document.getElementById('timer-head-dot');
  if (dot) {
    const angle = progress * Math.PI * 2;
    dot.setAttribute('cx', (140 + 118 * Math.cos(angle)).toFixed(2));
    dot.setAttribute('cy', (140 + 118 * Math.sin(angle)).toFixed(2));
    dot.style.opacity = remaining > 0 ? '1' : '0';
  }

  // Update type label
  const typeLabels = {
    main: state.activeBlock
      ? `Phiên ${state.activeBlock.currentChunk} / ${state.activeBlock.totalChunks}`
      : 'Phiên học',
    break: 'Nghỉ ngơi'
  };
  document.getElementById('timer-type').textContent = typeLabels[s.type] || s.type;

  // Update status indicator
  const statusTextEl = document.getElementById('timer-status-text');
  const activePanel = document.getElementById('study-active');
  if (statusTextEl) {
    statusTextEl.textContent = s.isPaused ? 'Đang tạm dừng' : 'Đang tập trung';
  }
  if (activePanel) {
    activePanel.classList.toggle('is-paused', !!s.isPaused);
  }

  // Pause button text
  const pauseLabel = document.getElementById('pause-label');
  if (pauseLabel) {
    pauseLabel.textContent = s.isPaused ? 'Tiếp tục' : 'Tạm dừng';
  }

  updateSessionLimitUI();
}

function timerTick() {
  const s = state.timerSession;
  if (!s) {
    cancelAnimationFrame(timerRAF);
    timerRAF = null;
    return;
  }

  updateTimerDisplay();

  const remaining = getRemainingMs();

  // Countdown tick sounds (only for main, not break)
  if (!s.isPaused && s.type !== 'break') {
    const remSec = Math.ceil(remaining / 1000);
    if (remSec <= 10 && remSec > 0) {
      const prevRemSec = Math.ceil((remaining + 16) / 1000);
      if (prevRemSec !== remSec) {
        if (remSec <= 3) {
          SoundEngine.countdownUrgent();
        } else {
          SoundEngine.tick();
        }
      }
    }
  }

  if (remaining <= 0 && !s.isPaused) {
    onTimerComplete();
    return;
  }

  if (checkSessionTimeLimit()) return;

  timerRAF = requestAnimationFrame(timerTick);
}

function startTimerLoop() {
  if (timerRAF) cancelAnimationFrame(timerRAF);
  timerRAF = requestAnimationFrame(timerTick);
}

function stopTimerLoop() {
  if (timerRAF) {
    cancelAnimationFrame(timerRAF);
    timerRAF = null;
  }
  if (breakRAF) {
    cancelAnimationFrame(breakRAF);
    breakRAF = null;
  }
}

const SESSION_MAX_DURATION_MS = 20 * 60 * 60 * 1000; // Tự động thất bại sau 20 giờ

function getSessionLimitAt(block) {
  if (!block || !block.startedAt) return null;
  return block.startedAt + SESSION_MAX_DURATION_MS;
}

function failExpiredSession() {
  stopTimerLoop();
  const betAmount = state.activeBlock ? (state.activeBlock.betAmount || 0) : 0;
  if (betAmount > 0) {
    const loss = betAmount * 10;
    addCoins(-loss, false);
    SoundEngine.betLose();
    showToast(`Quá 20 giờ! Buổi học tự động thất bại — mất ${loss} Xu (10× cược).`, 'error');
  } else {
    SoundEngine.quitSound();
    showToast('Quá 20 giờ! Buổi học chưa hoàn thành nên tự động thất bại.', 'error');
  }
  state.activeBlock = null;
  state.timerSession = null;
  saveState();
  showStudySetup();
  renderStats();
}

function updateSessionLimitUI() {
  const block = state.activeBlock;
  const limitAt = block && block.completedMins < block.targetMins ? getSessionLimitAt(block) : null;
  const remainMs = limitAt ? Math.max(0, limitAt - Date.now()) : 0;

  ['session-limit-note', 'break-limit-note'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (!limitAt) {
      el.classList.add('hidden');
      el.textContent = '';
      el.classList.remove('warn', 'critical');
      return;
    }
    el.classList.remove('hidden');
    el.textContent = `Giới hạn 20 giờ · còn ${formatTime(remainMs)}`;
    el.classList.toggle('warn', remainMs <= 2 * 60 * 60 * 1000 && remainMs > 30 * 60 * 1000);
    el.classList.toggle('critical', remainMs <= 30 * 60 * 1000);
  });
}

function checkSessionTimeLimit() {
  refreshSharedState();
  let s = state.timerSession;
  const limitAt = getSessionLimitAt(state.activeBlock);
  if (s && !s.isPaused && getRemainingMs() <= 0 &&
      (!limitAt || getTimerEndTime(s) <= limitAt)) {
    onTimerComplete();
    s = state.timerSession;
    if (s?.type === 'break' && getRemainingMs() <= 0) onTimerComplete();
  }
  const block = state.activeBlock;
  if (!block || block.completedMins >= block.targetMins) return false;
  const blockLimit = getSessionLimitAt(block);
  if (!blockLimit) return false;
  if (Date.now() < blockLimit) return false;
  failExpiredSession();
  return true;
}

/** Settle any timer whose countdown reached zero and enforce the 20-hour session limit. */
function settleElapsedTimer() {
  return checkSessionTimeLimit();
}

// ═══════════════════════════════════════════
// 6. SESSION MANAGEMENT
// ═══════════════════════════════════════════

function showStudySetup() {
  document.getElementById('study-setup').classList.remove('hidden');
  document.getElementById('study-active').classList.add('hidden');
  document.getElementById('study-break').classList.add('hidden');
  updateSessionLimitUI();
}

function showStudyActive() {
  document.getElementById('study-setup').classList.add('hidden');
  document.getElementById('study-active').classList.remove('hidden');
  document.getElementById('study-break').classList.add('hidden');
  const bp = document.getElementById('block-progress');
  if (bp) bp.classList.add('hidden');
}

function showStudyBreak() {
  document.getElementById('study-setup').classList.add('hidden');
  document.getElementById('study-active').classList.add('hidden');
  document.getElementById('study-break').classList.remove('hidden');
}

function startMainSession() {
  settleElapsedTimer();
  if (state.activeBlock || state.timerSession || state._pendingReward) return;
  const targetInput = document.getElementById('session-target-total');
  const chunkInput = document.getElementById('session-chunk');
  const targetMins = parseInt(targetInput.value, 10);
  const chunkMins = parseInt(chunkInput.value, 10);

  if (isNaN(targetMins) || targetMins < 25) {
    showToast('Tổng thời gian tối thiểu là 25 phút.', 'warning');
    targetInput.classList.add('shake');
    setTimeout(() => targetInput.classList.remove('shake'), 500);
    return;
  }
  if (targetMins > 720) {
    showToast('Tổng thời gian tối đa là 720 phút (12 giờ).', 'warning');
    return;
  }
  if (isNaN(chunkMins) || chunkMins < 5) {
    showToast('Phiên nhỏ tối thiểu là 5 phút.', 'warning');
    chunkInput.classList.add('shake');
    setTimeout(() => chunkInput.classList.remove('shake'), 500);
    return;
  }
  if (chunkMins > targetMins) {
    showToast('Phiên nhỏ không được lớn hơn tổng thời gian.', 'warning');
    return;
  }

  // Validate bet
  const betInput = document.getElementById('bet-amount');
  let betAmount = parseInt(betInput.value, 10) || 0;
  const maxBet = getMaxBet(targetMins);
  if (betAmount > maxBet) {
    showToast(`Cược tối đa cho ${targetMins} phút là ${maxBet} Xu.`, 'warning');
    betInput.classList.add('shake');
    setTimeout(() => betInput.classList.remove('shake'), 500);
    return;
  }
  if (betAmount < 0) betAmount = 0;

  const totalChunks = Math.ceil(targetMins / chunkMins);
  const firstChunkMins = Math.min(chunkMins, targetMins);
  const durationMs = firstChunkMins * 60 * 1000;

  // Create activeBlock to track the macro-session (auto-fails after 20 hours)
  state.activeBlock = {
    targetMins,
    completedMins: 0,
    betAmount,
    chunkMins,
    totalChunks,
    currentChunk: 1,
    startedAt: Date.now()
  };

  // Create timer for the first chunk
  state.timerSession = {
    type: 'main',
    startTime: Date.now(),
    targetEndTime: Date.now() + durationMs,
    durationMs,
    isPaused: false,
    pauseStartTime: null,
    accumulatedPauseTime: 0,
    bet: null,
    pomodoroMode: false,
    sessionDurationMins: firstChunkMins
  };
  saveState();
  showStudyActive();
  updateBetActiveDisplay();
  updateBlockProgressUI();
  startTimerLoop();
  SoundEngine.sessionStart();

  const betText = betAmount > 0 ? ` · Cược ${betAmount} Xu` : '';
  showToast(`Bắt đầu buổi học ${targetMins} phút (${totalChunks} phiên × ${chunkMins} phút)${betText}.`, 'info');
}

function updateBetActiveDisplay() {
  const betDisplay = document.getElementById('bet-active-display');
  const block = state.activeBlock;
  if (block && block.betAmount > 0) {
    betDisplay.classList.remove('hidden');
    document.getElementById('bet-active-amount').textContent = block.betAmount;
  } else {
    betDisplay.classList.add('hidden');
  }
}

function pauseSession() {
  const previous = state.timerSession;
  settleElapsedTimer();
  const s = state.timerSession;
  if (!s || s !== previous || s.type !== 'main') return;

  if (s.isPaused) {
    const resumedAt = Date.now();
    const pauseDuration = resumedAt - s.pauseStartTime;
    s.pauseSpans = s.pauseSpans || [];
    s.pauseSpans.push({ start: s.pauseStartTime, end: resumedAt });
    s.accumulatedPauseTime += pauseDuration;
    s.targetEndTime = getTimerEndTime(s);
    s.isPaused = false;
    s.pauseStartTime = null;
    saveState();
    SoundEngine.resume();
    showToast('Đã tiếp tục phiên học.', 'info');
  } else {
    s.isPaused = true;
    s.pauseStartTime = Date.now();
    saveState();
    SoundEngine.pause();
    showToast('Đã tạm dừng.', 'info');
  }
  updateTimerDisplay();
}

function quitSession() {
  const block = state.activeBlock;
  const betAmount = block ? block.betAmount : 0;

  showConfirm(
    'Bỏ cuộc?',
    betAmount > 0
      ? `Bạn sẽ mất ${betAmount * 10} Xu (10× cược). EXP/Xu từ các phiên đã hoàn thành vẫn được giữ. Chắc chắn bỏ cuộc?`
      : 'Bạn sẽ không nhận thêm EXP hay Xu từ phiên hiện tại. Chắc chắn bỏ cuộc?',
    () => {
      settleElapsedTimer();
      if (state.activeBlock !== block || state._pendingReward) return;
      SoundEngine.quitSound();
      if (betAmount > 0) {
        const loss = betAmount * 10;
        addCoins(-loss, false);
        showToast(`Mất ${loss} Xu (10× cược). EXP/Xu phiên trước vẫn giữ.`, 'error');
      } else {
        showToast('Đã kết thúc buổi học — EXP/Xu phiên trước vẫn giữ.', 'warning');
      }

      state.activeBlock = null;
      state.timerSession = null;
      saveState();
      stopTimerLoop();
      showStudySetup();
      renderStats();
    }
  );
}

function onTimerComplete() {
  refreshSharedState();
  const s = state.timerSession;
  if (!s || s.isPaused || getRemainingMs() > 0) return;
  const completedAt = getTimerEndTime(s);
  const limitAt = getSessionLimitAt(state.activeBlock);
  if (limitAt && completedAt > limitAt) {
    checkSessionTimeLimit();
    return;
  }
  stopTimerLoop();

  if (s.type === 'break') {
    state.timerSession = null;
    saveState();
    showBreakDone();
    SoundEngine.breakDone();
    showToast('Đã hết giờ nghỉ. Sẵn sàng cho phiên tiếp theo.', 'info');
    return;
  }

  // Main chunk completed
  const block = state.activeBlock;
  if (!block) {
    state.timerSession = null;
    saveState();
    showStudySetup();
    return;
  }

  const existing = state.sessions.find(entry => entry.id === `chunk-${s.startTime}`);
  const chunkMins = s.sessionDurationMins;

  const earnedExp = chunkMins;
  const earnedCoins = Math.round(chunkMins * getCoinMultiplier());
  if (!existing) {
    addExp(earnedExp, false, `exp-chunk-${s.startTime}`);
    addCoins(earnedCoins, false, `coin-chunk-${s.startTime}`);
  }

  if (!existing && !state.deletedSessions?.[`chunk-${s.startTime}`]) state.sessions.push({
    id: `chunk-${s.startTime}`,
    date: new Date(completedAt).toISOString(),
    createdAt: new Date(completedAt).toISOString(),
    startTime: s.startTime,
    endTime: completedAt,
    studySegments: getTimerStudySegments(s, completedAt),
    durationMins: chunkMins,
    notes: '',
    expEarned: earnedExp,
    coinsEarned: earnedCoins,
    blockCompletedMins: block.completedMins + chunkMins,
    type: 'pomodoro-chunk'
  });

  block.completedMins = existing
    ? Math.max(block.completedMins, existing.blockCompletedMins ||
      Math.min(block.targetMins, block.currentChunk * block.chunkMins))
    : block.completedMins + chunkMins;
  Stats.invalidate();

  SoundEngine.chunkComplete();
  showToast(`Hoàn thành phiên ${block.currentChunk}: +${earnedExp} EXP, +${earnedCoins} Xu.`, 'success');

  if (block.completedMins >= block.targetMins) {
    let betWinnings = 0;
    if (block.betAmount > 0) {
      betWinnings = block.betAmount * 2;
      if (!existing) addCoins(betWinnings, false, `coin-bet-${block.startedAt || s.startTime}`);
    }

    const totalEarnedCoins = Math.round(block.completedMins * getCoinMultiplier());

    const resultsDiv = document.getElementById('session-results');
    resultsDiv.innerHTML = `
      <div class="result-row">
        <span class="result-label">Tổng thời gian</span>
        <span class="result-value">${block.completedMins} phút (${block.currentChunk} phiên)</span>
      </div>
      <div class="result-row">
        <span class="result-label">EXP đã nhận</span>
        <span class="result-value positive">+${block.completedMins} EXP</span>
      </div>
      <div class="result-row">
        <span class="result-label">Xu đã nhận</span>
        <span class="result-value positive">+${totalEarnedCoins} Xu</span>
      </div>
      ${betWinnings > 0 ? `
      <div class="result-row">
        <span class="result-label">Thắng cược</span>
        <span class="result-value positive">+${betWinnings} Xu</span>
      </div>
      <div class="result-row" style="border-top:1px solid var(--border); padding-top:8px; margin-top:4px;">
        <span class="result-label"><strong>Tổng Xu (học + cược)</strong></span>
        <span class="result-value positive"><strong>+${totalEarnedCoins + betWinnings} Xu</strong></span>
      </div>` : ''}
    `;

    if (betWinnings > 0) SoundEngine.betWin();
    else SoundEngine.victory();

    state._pendingReward = {
      betWinnings,
      betAwarded: true,
      sessionId: `chunk-${s.startTime}`,
      totalMins: block.completedMins,
      totalChunks: block.currentChunk
    };
    state.timerSession = null;
    saveState();
    renderStats();

    document.getElementById('retrospective-modal').classList.remove('hidden');
    showStudyActive();
    updateBlockProgressUI();
    document.getElementById('retro-notes').value = '';
    document.getElementById('retro-subject').value = '';
    document.getElementById('retro-tag').value = '';
    renderSubjectOptions();
    return;
  }

  block.currentChunk++;
  state.timerSession = null;
  startBreak(completedAt);
  if (getRemainingMs() <= 0) onTimerComplete();
  renderStats();
  renderDailyBets();
}

function saveRetrospective() {
  refreshSharedState();
  const notes   = document.getElementById('retro-notes').value.trim();
  const subject = (document.getElementById('retro-subject')?.value || '').trim();
  const tag     = (document.getElementById('retro-tag')?.value || '').trim();
  const r = state._pendingReward;
  if (!r) return;

  if (r.betWinnings > 0 && !r.betAwarded) {
    addCoins(r.betWinnings, false);
  }

  const session = r.sessionId
    ? state.sessions.find(s => s.id === r.sessionId)
    : state.sessions[state.sessions.length - 1];
  if (session) {
    if (notes) session.notes = notes;
    if (subject) session.subject = subject;
    if (tag) session.tag = tag;
    session.updatedAt = new Date().toISOString();
    Stats.invalidate();
  }

  state._pendingReward = null;
  state.activeBlock = null;
  saveState();

  document.getElementById('retrospective-modal').classList.add('hidden');
  showStudySetup();

  if (r.betWinnings > 0) {
    showToast(`Hoàn thành buổi học. +${r.betWinnings} Xu thưởng cược.`, 'success');
  } else {
    showToast('Đã lưu tổng kết buổi học.', 'success');
  }
  renderStats();
}

function startBreak(startedAt = Date.now()) {
  const durationMs = 5 * 60 * 1000;
  state.timerSession = {
    type: 'break',
    startTime: startedAt,
    targetEndTime: startedAt + durationMs,
    durationMs,
    isPaused: false,
    pauseStartTime: null,
    accumulatedPauseTime: 0,
    bet: null,
    pomodoroMode: false,
    sessionDurationMins: 5
  };
  saveState();
  showStudyBreak();
  document.getElementById('break-actions').classList.remove('hidden');
  document.getElementById('break-done-actions').classList.add('hidden');
  document.getElementById('break-title').textContent = 'Nghỉ ngơi';
  const sub = document.getElementById('break-subtitle');
  if (sub) sub.textContent = 'Thư giãn mắt và thả lỏng';
  updateBreakBlockProgress();
  startBreakTimerLoop();
  SoundEngine.breakStart();
  showToast('Nghỉ 5 phút giữa phiên.', 'info');
}

let breakRAF = null;

function startBreakTimerLoop() {
  if (breakRAF) cancelAnimationFrame(breakRAF);

  function tick() {
    const s = state.timerSession;
    if (!s || s.type !== 'break') {
      cancelAnimationFrame(breakRAF);
      breakRAF = null;
      return;
    }
    const remaining = getRemainingMs();
    const progress = Math.max(0, Math.min(1, 1 - (remaining / s.durationMs)));
    document.getElementById('break-timer-time').textContent = formatTime(remaining);
    const bRing = document.getElementById('break-progress-ring');
    if (bRing) {
      bRing.style.strokeDasharray = BREAK_CIRCUMFERENCE;
      bRing.style.strokeDashoffset = BREAK_CIRCUMFERENCE * (1 - progress);
    }
    updateSessionLimitUI();
    if (remaining <= 0) {
      onTimerComplete();
      return;
    }
    if (checkSessionTimeLimit()) return;
    breakRAF = requestAnimationFrame(tick);
  }
  breakRAF = requestAnimationFrame(tick);
}

function skipBreak() {
  settleElapsedTimer();
  if (!state.activeBlock || state._pendingReward) return;
  if (state.timerSession && state.timerSession.type !== 'break') return;
  if (breakRAF) cancelAnimationFrame(breakRAF);
  breakRAF = null;
  state.timerSession = null;
  saveState();
  startNextChunk();
}

function showBreakDone() {
  showStudyBreak();
  document.getElementById('break-actions').classList.add('hidden');
  document.getElementById('break-done-actions').classList.remove('hidden');
  document.getElementById('break-title').textContent = 'Nghỉ xong';
  document.getElementById('break-timer-time').textContent = '00:00';
  const sub = document.getElementById('break-subtitle');
  if (sub) sub.textContent = 'Sẵn sàng cho phiên tiếp theo';
  const bRing = document.getElementById('break-progress-ring');
  if (bRing) {
    bRing.style.strokeDasharray = BREAK_CIRCUMFERENCE;
    bRing.style.strokeDashoffset = 0;
  }
  updateBreakBlockProgress();
}

function startNextChunk() {
  settleElapsedTimer();
  const block = state.activeBlock;
  if (state._pendingReward || state.timerSession ||
      (block && block.completedMins >= block.targetMins)) return;
  if (!block) {
    showStudySetup();
    return;
  }

  const remainingMins = block.targetMins - block.completedMins;
  const actualChunkMins = Math.min(block.chunkMins, remainingMins);
  const durationMs = actualChunkMins * 60 * 1000;

  state.timerSession = {
    type: 'main',
    startTime: Date.now(),
    targetEndTime: Date.now() + durationMs,
    durationMs,
    isPaused: false,
    pauseStartTime: null,
    accumulatedPauseTime: 0,
    bet: null,
    pomodoroMode: false,
    sessionDurationMins: actualChunkMins
  };
  saveState();
  showStudyActive();
  updateBetActiveDisplay();
  updateBlockProgressUI();
  startTimerLoop();

  showToast(`Phiên ${block.currentChunk} / ${block.totalChunks} — ${actualChunkMins} phút.`, 'info');
}

function updateBlockProgressUI() {
  const block = state.activeBlock;
  const progressEl = document.getElementById('block-progress');
  if (!block || !progressEl) return;

  progressEl.classList.remove('hidden');
  const pct = Math.min(100, (block.completedMins / block.targetMins) * 100);
  document.getElementById('block-progress-bar').style.width = pct + '%';
  document.getElementById('block-progress-label').textContent =
    `Phiên ${block.currentChunk} / ${block.totalChunks}`;
  document.getElementById('block-progress-time').textContent =
    `${block.completedMins} / ${block.targetMins} phút`;
  const pctEl = document.getElementById('block-progress-pct');
  if (pctEl) pctEl.textContent = `${Math.round(pct)}%`;

  const dotsEl = document.getElementById('block-chunk-dots');
  if (dotsEl) {
    if (block.totalChunks <= 20) {
      dotsEl.innerHTML = Array.from({ length: block.totalChunks }, (_, i) => {
        const idx = i + 1;
        const cls = idx < block.currentChunk ? 'done' : idx === block.currentChunk ? 'current' : '';
        return `<span class="chunk-dot ${cls}"></span>`;
      }).join('');
    } else {
      dotsEl.innerHTML = '';
    }
  }
}

function updateBreakBlockProgress() {
  const block = state.activeBlock;
  const progressEl = document.getElementById('break-block-progress');
  if (!block || !progressEl) return;

  const pct = Math.min(100, (block.completedMins / block.targetMins) * 100);
  document.getElementById('break-block-bar').style.width = pct + '%';
  document.getElementById('break-block-label').textContent =
    `Đã hoàn thành: ${block.completedMins} / ${block.targetMins} phút`;
}

// ═══════════════════════════════════════════
// 9. GOALS / CONTRACTS
// ═══════════════════════════════════════════

function openGoalModal() {
  document.getElementById('goal-modal').classList.remove('hidden');
  // Set default dates
  const today = new Date();
  document.getElementById('goal-start').value = formatDateInput(today);
  const nextMonth = new Date(today);
  nextMonth.setDate(nextMonth.getDate() + 30);
  document.getElementById('goal-end').value = formatDateInput(nextMonth);
}

function closeGoalModal() {
  document.getElementById('goal-modal').classList.add('hidden');
}

function createGoal() {
  const name = document.getElementById('goal-name').value.trim();
  const startDate = document.getElementById('goal-start').value;
  const endDate = document.getElementById('goal-end').value;
  const totalStake = parseInt(document.getElementById('goal-stake').value, 10);
  const winMult = parseFloat(document.getElementById('goal-win-mult').value);
  const lossMult = parseFloat(document.getElementById('goal-loss-mult').value);
  const paymentType = document.getElementById('goal-payment-type').value;

  if (!name) {
    showToast('Vui lòng nhập tên mục tiêu.', 'warning');
    return;
  }
  if (!startDate || !endDate) {
    showToast('Vui lòng chọn ngày bắt đầu và kết thúc.', 'warning');
    return;
  }
  if (new Date(endDate) <= new Date(startDate)) {
    showToast('Ngày kết thúc phải sau ngày bắt đầu.', 'warning');
    return;
  }
  if (isNaN(totalStake) || totalStake <= 0) {
    showToast('Số Xu đặt cược không hợp lệ.', 'warning');
    return;
  }

  if (paymentType === 'upfront') {
    if (state.coins < totalStake) {
      showToast(`Không đủ Xu. Cần ${totalStake} Xu để trả trước.`, 'error');
      return;
    }
    addCoins(-totalStake);
    showToast(`Đã trừ ${totalStake} Xu (trả trước).`, 'info');
  }

  const contract = {
    id: Date.now().toString(),
    name,
    startDate,
    endDate,
    totalStake,
    winMult,
    lossMult,
    paymentType,
    dailyPayments: {},
    status: 'active',
    resolution: null
  };

  if (paymentType === 'daily') {
    const totalDays = getTotalDays(startDate, endDate);
    const dailyStake = Math.ceil(totalStake / totalDays);
    const todayStr = formatDateInput(new Date());
    if (todayStr >= startDate) {
      if (state.coins < dailyStake) {
        showToast(`Không đủ Xu. Cần ${dailyStake} Xu để trả góp ngày đầu.`, 'error');
        return;
      }
      contract.dailyPayments[todayStr] = true;
      addCoins(-dailyStake);
      showToast(`Trả góp ngày đầu: ${dailyStake} Xu.`, 'info');
    }
  }

  state.contracts.push(contract);
  saveState();
  closeGoalModal();
  renderGoals();
  SoundEngine.goalCreated();
  showToast(`Đã tạo mục tiêu "${name}".`, 'success');
}

function getTotalDays(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  return Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1);
}

function checkInGoal(contractId) {
  const contract = state.contracts.find(c => c.id === contractId);
  if (!contract || contract.status !== 'active') return;

  const todayStr = formatDateInput(new Date());
  if (contract.dailyPayments[todayStr]) {
    showToast('Đã check-in hôm nay rồi.', 'info');
    return;
  }

  const totalDays = getTotalDays(contract.startDate, contract.endDate);
  const dailyStake = Math.ceil(contract.totalStake / totalDays);

  if (contract.paymentType === 'daily' && state.coins < dailyStake) {
    showToast(`Không đủ Xu. Cần ${dailyStake} Xu để check-in hôm nay.`, 'error');
    return;
  }

  contract.dailyPayments[todayStr] = true;

  if (contract.paymentType === 'daily') {
    addCoins(-dailyStake);
    SoundEngine.checkIn();
    showToast(`Check-in thành công. Trả góp ${dailyStake} Xu.`, 'success');
  } else {
    SoundEngine.checkIn();
    showToast('Check-in thành công.', 'success');
  }

  saveState();
  renderGoals();
}

function resolveGoal(contractId, success) {
  const contract = state.contracts.find(c => c.id === contractId);
  if (!contract || contract.status !== 'active') return;

  const action = () => {
    if (success) {
      const payout = Math.round(contract.totalStake * contract.winMult);
      addCoins(payout);
      contract.status = 'success';
      contract.resolution = { type: 'success', amount: payout, date: new Date().toISOString() };
      SoundEngine.betWin();
      showToast(`Mục tiêu thành công. +${payout} Xu.`, 'success');
    } else {
      const penalty = Math.round(contract.totalStake * contract.lossMult);
      addCoins(-penalty);
      contract.status = 'failed';
      contract.resolution = { type: 'failed', amount: penalty, date: new Date().toISOString() };
      SoundEngine.betLose();
      showToast(`Mục tiêu thất bại. Mất ${penalty} Xu.`, 'error');
    }
    saveState();
    renderGoals();
  };

  if (success) {
    action();
  } else {
    showConfirm(
      'Xác nhận thất bại?',
      `Bạn sẽ mất ${Math.round(contract.totalStake * contract.lossMult)} Xu. Chắc chắn?`,
      action
    );
  }
}

function checkMissedDailyPayments() {
  const todayStr = formatDateInput(new Date());
  let changed = false;
  state.contracts.forEach(contract => {
    if (contract.status !== 'active' || contract.paymentType !== 'daily') return;
    const start = new Date(contract.startDate);
    const today = new Date(todayStr);
    const check = new Date(start);
    while (check < today) {
      const dateStr = formatDateInput(check);
      if (dateStr >= contract.startDate && dateStr < todayStr && !contract.dailyPayments[dateStr]) {
        const penalty = Math.round(contract.totalStake * contract.lossMult);
        addCoins(-penalty, false);
        contract.status = 'failed';
        contract.resolution = {
          type: 'failed',
          amount: penalty,
          date: new Date().toISOString(),
          reason: `Bỏ lỡ check-in ngày ${dateStr}`
        };
        showToast(`Mục tiêu "${contract.name}" thất bại — bỏ lỡ ngày ${dateStr}.`, 'error');
        changed = true;
        break;
      }
      check.setDate(check.getDate() + 1);
    }
  });
  if (changed) saveState();
}

function renderGoals() {
  checkMissedDailyPayments();

  const activeList = document.getElementById('active-contracts');
  const completedList = document.getElementById('completed-contracts');

  const active = state.contracts.filter(c => c.status === 'active');
  const completed = state.contracts.filter(c => c.status !== 'active');

  if (active.length === 0) {
    activeList.innerHTML = '<p class="empty-state">Chưa có mục tiêu nào — tạo ngay để cam kết.</p>';
  } else {
    activeList.innerHTML = active.map(c => renderContractCard(c)).join('');
  }

  if (completed.length === 0) {
    completedList.innerHTML = '<p class="empty-state">Chưa có mục tiêu hoàn thành.</p>';
  } else {
    completedList.innerHTML = completed.map(c => renderContractCard(c)).join('');
  }
}

function renderContractCard(c) {
  const totalDays = getTotalDays(c.startDate, c.endDate);
  const daysPassed = Math.max(0, Math.ceil((Date.now() - new Date(c.startDate)) / (1000 * 60 * 60 * 24)));
  const progressPct = Math.min(100, (daysPassed / totalDays) * 100);
  const paidDays = Object.keys(c.dailyPayments).length;
  const todayStr = formatDateInput(new Date());
  const hasPaidToday = c.dailyPayments[todayStr];
  const dailyStake = Math.ceil(c.totalStake / totalDays);

  const statusClass = c.status === 'active' ? 'status-active' :
                      c.status === 'success' ? 'status-success' : 'status-failed';
  const statusLabel = c.status === 'active' ? 'Đang thực hiện' :
                      c.status === 'success' ? 'Thành công' : 'Thất bại';

  const hasEnded = todayStr > c.endDate;

  let actionsHtml = '';
  if (c.status === 'active') {
    actionsHtml = `
      <div class="contract-actions">
        ${c.paymentType === 'daily' && !hasPaidToday && !hasEnded ? `
          <button class="btn btn-primary btn-small" onclick="checkInGoal('${c.id}')">
            Check-in hôm nay (${dailyStake} Xu)
          </button>
        ` : c.paymentType === 'daily' && hasPaidToday && !hasEnded ? `
          <button class="btn btn-secondary btn-small" disabled>Đã check-in hôm nay</button>
        ` : ''}
        ${hasEnded ? `
          <button class="btn btn-success btn-small" onclick="resolveGoal('${c.id}', true)">
            Tuyên bố thành công
          </button>
          <button class="btn btn-danger btn-small" onclick="resolveGoal('${c.id}', false)">
            Tuyên bố thất bại
          </button>
        ` : `
          <span style="font-size:0.78rem;color:var(--text-muted);font-style:italic;padding:4px 0;">
            Kết quả mở khóa sau ${formatDisplayDate(c.endDate)}
          </span>
        `}
      </div>
    `;
  }

  let resolutionHtml = '';
  if (c.resolution) {
    const sign = c.resolution.type === 'success' ? '+' : '-';
    const cls = c.resolution.type === 'success' ? 'positive' : 'negative';
    resolutionHtml = `
      <div class="result-row" style="margin-top:8px;">
        <span class="result-label">Kết quả</span>
        <span class="result-value ${cls}">${sign}${c.resolution.amount} Xu</span>
      </div>
      ${c.resolution.reason ? `<div style="font-size:0.78rem;color:var(--text-muted);margin-top:4px;">${c.resolution.reason}</div>` : ''}
    `;
  }

  return `
    <div class="contract-item">
      <div class="contract-header">
        <span class="contract-name">${escapeHtml(c.name)}</span>
        <span class="contract-status ${statusClass}">${statusLabel}</span>
      </div>
      <div class="contract-details">
        <div class="contract-detail">
          <span class="detail-label">Bắt đầu</span>
          <span class="detail-value">${formatDisplayDate(c.startDate)}</span>
        </div>
        <div class="contract-detail">
          <span class="detail-label">Kết thúc</span>
          <span class="detail-value">${formatDisplayDate(c.endDate)}</span>
        </div>
        <div class="contract-detail">
          <span class="detail-label">Tổng cược</span>
          <span class="detail-value">${c.totalStake} Xu</span>
        </div>
        <div class="contract-detail">
          <span class="detail-label">Thắng / Thua</span>
          <span class="detail-value">×${c.winMult} / ×${c.lossMult}</span>
        </div>
        <div class="contract-detail">
          <span class="detail-label">Thanh toán</span>
          <span class="detail-value">${c.paymentType === 'upfront' ? 'Trả trước' : 'Hàng ngày'}</span>
        </div>
        ${c.paymentType === 'daily' ? `
        <div class="contract-detail">
          <span class="detail-label">Đã check-in</span>
          <span class="detail-value">${paidDays} / ${totalDays} ngày</span>
        </div>` : ''}
      </div>
      <div class="contract-progress">
        <span class="progress-text">Tiến độ: ${Math.round(progressPct)}% (${daysPassed}/${totalDays} ngày)</span>
        <div class="progress-bar-container">
          <div class="progress-bar" style="width:${progressPct}%"></div>
        </div>
      </div>
      ${resolutionHtml}
      ${actionsHtml}
    </div>
  `;
}

// ═══════════════════════════════════════════
// 9b. DAILY STUDY BETS
// ═══════════════════════════════════════════

/**
 * Returns total study minutes logged for a given local date string (YYYY-MM-DD).
 */
function getDayStudyMins(dateStr) {
  return Stats.minsByDay(dateStr);
}

/**
 * Auto-resolve any active daily bets whose targetDate has passed.
 * Called on load and every minute.
 */
function checkDailyBets() {
  settleElapsedTimer();
  if (!state.dailyBets || state.dailyBets.length === 0) return;
  const todayStr = formatDateInput(new Date());
  let changed = false;

  state.dailyBets.forEach(bet => {
    if (bet.status !== 'active') return;
    if (bet.targetDate >= todayStr) return;

    const actualMins = getDayStudyMins(bet.targetDate);
    const success = actualMins >= bet.targetMins;
    const winAmount = Math.round(bet.stake * bet.winMult);
    const lossAmount = Math.round(bet.stake * bet.lossMult);
    const dateLabel = formatDisplayDate(bet.targetDate);
    const hrsActual = (actualMins / 60).toFixed(1);
    const hrsTarget = (bet.targetMins / 60).toFixed(1);

    if (success) {
      addCoins(winAmount);
      bet.status = 'success';
      bet.resolution = { type: 'success', amount: winAmount, actualMins, date: new Date().toISOString() };
      showToast(`Phiếu cược ${dateLabel}: Học ${hrsActual}h / ${hrsTarget}h. +${winAmount} Xu.`, 'success');
    } else {
      addCoins(-lossAmount);
      bet.status = 'failed';
      bet.resolution = { type: 'failed', amount: lossAmount, actualMins, date: new Date().toISOString() };
      showToast(`Phiếu cược ${dateLabel}: Chỉ học ${hrsActual}h / ${hrsTarget}h. −${lossAmount} Xu.`, 'error');
    }
    changed = true;
  });

  if (changed) {
    saveState();
    renderDailyBets();
  }
}

function openDailyBetModal() {
  const todayStr = formatDateInput(new Date());
  document.getElementById('daily-bet-date-display').textContent =
    new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  document.getElementById('daily-bet-target-hrs').value = 5;
  document.getElementById('daily-bet-stake').value = 50;
  document.getElementById('daily-bet-win-mult').value = 2;
  document.getElementById('daily-bet-loss-mult').value = 3;
  document.getElementById('daily-bet-payment-type').value = 'upfront';
  updateDailyBetPreview();
  document.getElementById('daily-bet-modal').classList.remove('hidden');
}

function closeDailyBetModal() {
  document.getElementById('daily-bet-modal').classList.add('hidden');
}

function updateDailyBetPreview() {
  const hrs = parseFloat(document.getElementById('daily-bet-target-hrs').value) || 0;
  document.getElementById('daily-bet-mins-preview').textContent = Math.round(hrs * 60);

  const stake = parseInt(document.getElementById('daily-bet-stake').value, 10) || 0;
  const winMult = parseFloat(document.getElementById('daily-bet-win-mult').value) || 2;
  const lossMult = parseFloat(document.getElementById('daily-bet-loss-mult').value) || 3;
  const paymentType = document.getElementById('daily-bet-payment-type').value;

  document.getElementById('daily-bet-win-preview').textContent = `+${Math.round(stake * winMult)} Xu`;
  document.getElementById('daily-bet-loss-preview').textContent = `−${Math.round(stake * lossMult)} Xu`;

  const upfrontInfo = document.getElementById('daily-bet-upfront-info');
  if (paymentType === 'upfront') {
    upfrontInfo.classList.remove('hidden');
    document.getElementById('daily-bet-upfront-amount').textContent = stake;
  } else {
    upfrontInfo.classList.add('hidden');
  }
}

function createDailyBet() {
  const hrs = parseFloat(document.getElementById('daily-bet-target-hrs').value);
  const stake = parseInt(document.getElementById('daily-bet-stake').value, 10);
  const winMult = parseFloat(document.getElementById('daily-bet-win-mult').value);
  const lossMult = parseFloat(document.getElementById('daily-bet-loss-mult').value);
  const paymentType = document.getElementById('daily-bet-payment-type').value;

  if (isNaN(hrs) || hrs <= 0 || hrs > 24) {
    showToast('Mục tiêu học từ 0.5 đến 24 giờ.', 'warning'); return;
  }
  if (isNaN(stake) || stake <= 0) {
    showToast('Nhập số Xu đặt cược hợp lệ.', 'warning'); return;
  }
  if (winMult < 1) { showToast('Hệ số thắng phải lớn hơn hoặc bằng 1.', 'warning'); return; }
  if (lossMult < 1) { showToast('Hệ số thua phải lớn hơn hoặc bằng 1.', 'warning'); return; }

  if (paymentType === 'upfront' && state.coins < stake) {
    showToast(`Không đủ Xu. Cần ${stake} Xu để trả trước.`, 'error'); return;
  }

  if (paymentType === 'upfront') {
    addCoins(-stake);
    showToast(`Đã trừ ${stake} Xu (trả trước).`, 'info');
  }

  const targetMins = Math.round(hrs * 60);
  const todayStr = formatDateInput(new Date());

  if (!state.dailyBets) state.dailyBets = [];
  state.dailyBets.push({
    id: Date.now().toString(),
    createdAt: new Date().toISOString(),
    targetDate: todayStr,
    targetMins,
    stake,
    winMult,
    lossMult,
    paymentType,
    status: 'active',
    resolution: null
  });

  saveState();
  closeDailyBetModal();
  renderDailyBets();
  const hrsLabel = Number.isInteger(hrs) ? `${hrs} giờ` : `${hrs} giờ (${targetMins} phút)`;
  showToast(`Đã tạo phiếu cược ngày với mục tiêu ${hrsLabel}.`, 'success');
}

function renderDailyBets() {
  const container = document.getElementById('daily-bets-list');
  if (!container) return;

  const bets = state.dailyBets || [];
  if (bets.length === 0) {
    container.innerHTML = '<p class="empty-state">Chưa có phiếu cược ngày nào.</p>';
    return;
  }

  const todayStr = formatDateInput(new Date());
  const active   = bets.filter(b => b.status === 'active');
  const resolved = [...bets].filter(b => b.status !== 'active').reverse().slice(0, 20);

  let html = '';

  if (active.length > 0) {
    html += '<div class="penalty-section-label">Đang theo dõi</div>';
    active.forEach(bet => {
      const actualMins = getDayStudyMins(bet.targetDate);
      const pct = Math.min(100, (actualMins / bet.targetMins) * 100);
      const isToday = bet.targetDate === todayStr;
      const isPast  = bet.targetDate < todayStr;
      const hrsTarget = parseFloat((bet.targetMins / 60).toFixed(1));
      const hrsActual = parseFloat((actualMins / 60).toFixed(1));
      const winAmount  = Math.round(bet.stake * bet.winMult);
      const lossAmount = Math.round(bet.stake * bet.lossMult);
      const remaining  = Math.max(0, bet.targetMins - actualMins);
      const remainingLabel = remaining > 0
        ? `Còn thiếu <strong>${Math.round(remaining)} phút</strong> (${parseFloat((remaining/60).toFixed(1))} giờ)`
        : 'Đã đủ mục tiêu';

      html += `
        <div class="daily-bet-item${isPast ? ' daily-bet-past' : ''} ${pct >= 100 ? 'daily-bet-on-track' : ''}"> 
          <div class="daily-bet-header">
            <div>
              <div class="daily-bet-date">
                ${formatDisplayDate(bet.targetDate)}
                ${isToday ? '<span class="today-badge">Hôm nay</span>' : ''}
                ${isPast ? '<span class="overdue-badge">Đang xử lý</span>' : ''}
              </div>
              <div class="daily-bet-target">Mục tiêu: <strong>${hrsTarget} giờ</strong> (${bet.targetMins} phút)</div>
            </div>
            <div class="daily-bet-stakes">
              <span class="dbet-win">+${winAmount}</span>
              <span class="dbet-loss">−${lossAmount}</span>
            </div>
          </div>

          <div class="daily-bet-progress-section">
            <div class="daily-bet-progress-header">
              <span>Đã học: <strong>${hrsActual} giờ</strong> (${Math.round(actualMins)} / ${bet.targetMins} phút)</span>
              <span class="dbet-pct ${pct >= 100 ? 'dbet-pct-done' : ''}">${Math.round(pct)}%</span>
            </div>
            <div class="dbet-bar-container">
              <div class="dbet-bar ${pct >= 100 ? 'dbet-bar-done' : ''}" style="width:${pct}%"></div>
            </div>
            <div class="dbet-remaining">${remainingLabel}</div>
          </div>

          <div class="daily-bet-footer">
            <span class="dbet-payment">
              ${bet.paymentType === 'upfront'
                ? `Đã trả trước ${bet.stake} Xu`
                : 'Trả sau khi kết thúc ngày'}
            </span>
          </div>
        </div>
      `;
    });
  }

  if (resolved.length > 0) {
    html += '<div class="penalty-section-label" style="margin-top:16px">Đã kết thúc</div>';
    resolved.forEach(bet => {
      const r = bet.resolution;
      const ok = bet.status === 'success';
      const hrsTarget = parseFloat((bet.targetMins / 60).toFixed(1));
      const hrsActual = r ? parseFloat((r.actualMins / 60).toFixed(1)) : '?';
      html += `
        <div class="daily-bet-item daily-bet-resolved ${ok ? 'daily-bet-success' : 'daily-bet-failed'}">
          <div class="daily-bet-header" style="margin-bottom:0">
            <div>
              <div class="daily-bet-date">${formatDisplayDate(bet.targetDate)}</div>
              <div class="daily-bet-target">
                Mục tiêu: ${hrsTarget}h · Thực tế: <strong>${hrsActual}h</strong>
                ${r ? `(${Math.round(r.actualMins)} phút)` : ''}
              </div>
            </div>
            <div class="dbet-result-amount ${ok ? 'positive' : 'negative'}">
              ${ok ? '+' : '−'}${r ? r.amount : '?'} Xu
            </div>
          </div>
        </div>
      `;
    });
  }

  container.innerHTML = html;
}


// ═══════════════════════════════════════════
// 9d. TASKS
// ═══════════════════════════════════════════

let taskCountdownInterval = null;

function getTaskRemainingMs(task) {
  return Math.max(0, new Date(task.expiresAt).getTime() - Date.now());
}

function checkExpiredTasks() {
  if (!state.tasks || state.tasks.length === 0) return;
  let changed = false;
  state.tasks.forEach(task => {
    if (task.status !== 'active') return;
    if (getTaskRemainingMs(task) <= 0) {
      addCoins(-task.penalty);
      task.status = 'failed';
      task.completedAt = new Date().toISOString();
      SoundEngine.taskFailed();
      showToast(`Nhiệm vụ "${task.title}" đã hết giờ. −${task.penalty} Xu.`, 'error');
      changed = true;
    }
  });
  if (changed) { saveState(); renderTasks(); }
}

function openTaskModal() {
  document.getElementById('task-title').value = '';
  document.getElementById('task-reward').value = 20;
  document.getElementById('task-penalty').value = 50;
  document.getElementById('task-hours').value = 1;
  document.getElementById('task-minutes').value = 0;
  updateTaskPreview();
  document.getElementById('task-modal').classList.remove('hidden');
  document.getElementById('task-title').focus();
}

function closeTaskModal() {
  document.getElementById('task-modal').classList.add('hidden');
}

function updateTaskPreview() {
  const reward  = parseInt(document.getElementById('task-reward').value, 10) || 0;
  const penalty = parseInt(document.getElementById('task-penalty').value, 10) || 0;
  document.getElementById('task-preview-win').textContent  = `+${reward} Xu`;
  document.getElementById('task-preview-loss').textContent = `−${penalty} Xu`;
}

function createTask() {
  const title   = document.getElementById('task-title').value.trim();
  const reward  = parseInt(document.getElementById('task-reward').value, 10);
  const penalty = parseInt(document.getElementById('task-penalty').value, 10);
  const hours   = parseInt(document.getElementById('task-hours').value, 10) || 0;
  const minutes = parseInt(document.getElementById('task-minutes').value, 10) || 0;
  const totalMins = hours * 60 + minutes;

  if (!title)                          { showToast('Nhập tên nhiệm vụ.', 'warning');          return; }
  if (isNaN(reward)  || reward  < 0)  { showToast('Phần thưởng không hợp lệ.', 'warning'); return; }
  if (isNaN(penalty) || penalty < 0)  { showToast('Tiền phạt không hợp lệ.', 'warning');   return; }
  if (totalMins <= 0)                  { showToast('Thời gian phải lớn hơn 0.', 'warning');            return; }

  const now = Date.now();
  if (!state.tasks) state.tasks = [];
  state.tasks.push({
    id: now.toString(),
    title,
    reward,
    penalty,
    durationMins: totalMins,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + totalMins * 60 * 1000).toISOString(),
    status: 'active',
    completedAt: null
  });

  saveState();
  closeTaskModal();
  renderTasks();
  const label = hours > 0 ? `${hours}h${minutes > 0 ? minutes+'p' : ''}` : `${minutes}p`;
  SoundEngine.taskCreated();
  showToast(`Đã tạo nhiệm vụ "${title}" (${label}).`, 'success');
}

function completeTask(id) {
  const task = (state.tasks || []).find(t => t.id === id);
  if (!task || task.status !== 'active') return;
  if (getTaskRemainingMs(task) <= 0) { checkExpiredTasks(); return; }
  showConfirm(
    'Hoàn thành nhiệm vụ?',
    `Xác nhận đã hoàn thành "${task.title}"? Bạn sẽ nhận ${task.reward} Xu.`,
    () => {
      addCoins(task.reward);
      task.status = 'completed';
      task.completedAt = new Date().toISOString();
      saveState();
      renderTasks();
      SoundEngine.taskComplete();
      showToast(`Hoàn thành "${task.title}". +${task.reward} Xu.`, 'success');
    }
  );
}

function startTaskCountdownInterval() {
  if (taskCountdownInterval) return;
  taskCountdownInterval = setInterval(() => {
    const active = (state.tasks || []).filter(t => t.status === 'active');
    if (active.length === 0) {
      clearInterval(taskCountdownInterval);
      taskCountdownInterval = null;
      return;
    }
    let anyExpired = false;
    active.forEach(task => {
      const rem = getTaskRemainingMs(task);
      const el  = document.getElementById(`task-cd-${task.id}`);
      if (el) {
        if (rem <= 0) {
          el.textContent = 'Hết giờ';
          el.className = 'task-countdown task-cd-expired';
          anyExpired = true;
        } else {
          const urgency = rem / (task.durationMins * 60000);
          el.textContent = formatTime(rem);
          el.className = `task-countdown ${urgency < 0.1 ? 'task-cd-urgent' : urgency < 0.25 ? 'task-cd-warn' : ''}`;
        }
      }
      const barEl = document.getElementById(`task-bar-${task.id}`);
      if (barEl) {
        const pct = Math.max(0, (rem / (task.durationMins * 60000)) * 100);
        barEl.style.width = pct + '%';
        const urgency = rem / (task.durationMins * 60000);
        barEl.className = `task-progress-bar ${urgency < 0.1 ? 'task-bar-urgent' : urgency < 0.25 ? 'task-bar-warn' : ''}`;
      }
    });
    if (anyExpired) checkExpiredTasks();
  }, 1000);
}

function renderTasks() {
  const container = document.getElementById('tasks-list');
  if (!container) return;

  const tasks = state.tasks || [];
  if (tasks.length === 0) {
    container.innerHTML = '<p class="empty-state">Chưa có nhiệm vụ nào.</p>';
    return;
  }

  const active   = tasks.filter(t => t.status === 'active');
  const finished = [...tasks].filter(t => t.status !== 'active').reverse().slice(0, 30);

  let html = '';

  if (active.length > 0) {
    html += '<div class="penalty-section-label">Đang thực hiện</div>';
    active.forEach(task => {
      const rem   = getTaskRemainingMs(task);
      const total = task.durationMins * 60000;
      const pct   = Math.max(0, (rem / total) * 100);
      const urg   = rem / total;
      const barCls = urg < 0.1 ? 'task-bar-urgent' : urg < 0.25 ? 'task-bar-warn' : '';
      const cdCls  = urg < 0.1 ? 'task-cd-urgent'  : urg < 0.25 ? 'task-cd-warn'  : '';
      const durLabel = task.durationMins >= 60
        ? `${Math.floor(task.durationMins/60)}h${task.durationMins%60>0?task.durationMins%60+'p':''}`
        : `${task.durationMins}p`;

      html += `
        <div class="task-item task-item-active">
          <div class="task-item-main">
            <div class="task-item-left">
              <div class="task-title-text">${escapeHtml(task.title)}</div>
              <div class="task-badges">
                <span class="badge-reward">+${task.reward} Xu</span>
                <span class="badge-penalty">−${task.penalty} Xu</span>
                <span class="badge-dur">${durLabel}</span>
              </div>
            </div>
            <div class="task-item-right">
              <span class="task-countdown ${cdCls}" id="task-cd-${task.id}">${formatTime(rem)}</span>
              <button class="btn btn-success btn-small" onclick="completeTask('${task.id}')">Hoàn thành</button>
            </div>
          </div>
          <div class="task-bar-wrap">
            <div class="task-progress-bar ${barCls}" id="task-bar-${task.id}" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    });
  }

  if (finished.length > 0) {
    html += '<div class="penalty-section-label" style="margin-top:16px">Đã kết thúc</div>';
    finished.forEach(task => {
      const ok = task.status === 'completed';
      const dt = new Date(task.completedAt).toLocaleDateString('vi-VN', {
        day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'
      });
      html += `
        <div class="task-item ${ok ? 'task-item-done' : 'task-item-failed'}">
          <div class="task-item-main">
            <div class="task-item-left">
              <div class="task-title-text">${escapeHtml(task.title)}</div>
              <div class="task-badges">
                <span class="badge-dur">${dt}</span>
              </div>
            </div>
            <div class="task-result-amount ${ok ? 'positive' : 'negative'}">
              ${ok ? `+${task.reward}` : `−${task.penalty}`} Xu
            </div>
          </div>
        </div>
      `;
    });
  }

  container.innerHTML = html;
  if (active.length > 0) startTaskCountdownInterval();
}

// ═══════════════════════════════════════════
// 9e. CLEAR DATA (individual)
// ═══════════════════════════════════════════

function clearSessions() {
  showConfirm('Xóa dữ liệu thống kê?',
    'Xóa toàn bộ lịch sử phiên học? Thống kê tuần và tiến độ phiếu cược ngày cũng sẽ bị xóa.',
    () => {
      refreshSharedState();
      state.deletedSessions = state.deletedSessions || {};
      const deletedAt = new Date().toISOString();
      state.sessions.forEach(s => { state.deletedSessions[s.id] = deletedAt; });
      state.sessions = [];
      Stats.invalidate();
      saveState();
      renderStats(); renderDailyBets();
      showToast('Đã xóa dữ liệu thống kê.', 'info');
    });
}

function clearDailyBets() {
  showConfirm('Xóa phiếu cược ngày?',
    'Xóa toàn bộ phiếu cược ngày (đang chạy và đã kết thúc)?',
    () => {
      state.dailyBets = [];
      saveState(); renderDailyBets();
      showToast('Đã xóa phiếu cược ngày.', 'info');
    });
}

function clearFinishedTasks() {
  showConfirm('Xóa nhiệm vụ đã kết thúc?',
    'Xóa lịch sử các nhiệm vụ đã hoàn thành và thất bại (nhiệm vụ đang chạy không bị xóa)?',
    () => {
      state.tasks = (state.tasks || []).filter(t => t.status === 'active');
      saveState(); renderTasks();
      showToast('Đã xóa lịch sử nhiệm vụ.', 'info');
    });
}

function clearGoals() {
  showConfirm('Xóa mục tiêu dài hạn?',
    'Xóa toàn bộ hợp đồng / mục tiêu (đang hoạt động và đã kết thúc)?',
    () => {
      state.contracts = [];
      saveState(); renderGoals();
      showToast('Đã xóa mục tiêu dài hạn.', 'info');
    });
}

function clearTradeHistory() {
  showConfirm('Xóa lịch sử đổi Xu?',
    'Xóa toàn bộ lịch sử phần thưởng đã đổi? Các mặt hàng bạn tạo vẫn được giữ nguyên.',
    () => {
      state.tradeHistory = [];
      saveState();
      renderTradeTab();
      showToast('Đã xóa lịch sử đổi Xu.', 'info');
    });
}

// ═══════════════════════════════════════════
// 9f. TRADE XU — CUSTOM REWARDS STORE
// ═══════════════════════════════════════════

const TRADE_CATEGORIES = {
  entertainment: 'Giải trí',
  food: 'Đồ ăn',
  rest: 'Nghỉ ngơi',
  shopping: 'Mua sắm',
  other: 'Khác',
};

const TRADE_STARTERS = [
  { name: '30 phút xem YouTube', cost: 30, category: 'entertainment', note: 'Thư giãn sau buổi học tập trung' },
  { name: '1 cây kem ngoài đời', cost: 80, category: 'food', note: 'Phần thưởng nhỏ ngọt ngào' },
  { name: '1 ly trà sữa / cà phê', cost: 100, category: 'food', note: 'Tự thưởng khi đạt mục tiêu' },
  { name: '1 tập phim / anime', cost: 50, category: 'entertainment', note: 'Xem thoải mái không áy náy' },
];

let currentTradeCategory = 'all';

function renderTradeTab() {
  const items = state.tradeItems || [];
  const history = state.tradeHistory || [];

  const balEl = document.getElementById('trade-balance-value');
  if (balEl) {
    balEl.textContent = state.coins;
    balEl.classList.toggle('negative', state.coins < 0);
  }
  const redeemedEl = document.getElementById('trade-redeemed-count');
  if (redeemedEl) redeemedEl.textContent = history.length;

  const spentTotal = history.reduce((sum, h) => sum + (Number(h.cost) || 0), 0);
  const spentEl = document.getElementById('trade-spent-total');
  if (spentEl) spentEl.textContent = spentTotal;

  // Render filter pills active state
  document.querySelectorAll('#trade-filters .filter-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.category === currentTradeCategory);
  });

  // Render items grid
  const grid = document.getElementById('trade-items-grid');
  if (grid) {
    if (items.length === 0) {
      grid.innerHTML = `
        <div class="trade-empty-box">
          <div class="trade-empty-title">Cửa hàng phần thưởng của riêng bạn</div>
          <p class="trade-empty-desc">Tự đặt giá Xu cho những thứ bạn thích — hoặc thêm nhanh từ gợi ý bên dưới.</p>
          <div class="trade-starter-grid">
            ${TRADE_STARTERS.map((s, idx) => `
              <button type="button" class="trade-starter-btn" onclick="quickAddTradeStarter(${idx})">
                <span class="starter-name">+ ${escapeHtml(s.name)}</span>
                <span class="starter-meta">${s.cost} Xu · ${TRADE_CATEGORIES[s.category]}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else {
      const filtered = currentTradeCategory === 'all'
        ? items
        : items.filter(it => it.category === currentTradeCategory);

      if (filtered.length === 0) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">Chưa có mặt hàng nào trong danh mục "${TRADE_CATEGORIES[currentTradeCategory] || currentTradeCategory}".</div>`;
      } else {
        grid.innerHTML = filtered.map(it => {
          const canAfford = state.coins >= it.cost;
          const shortfall = it.cost - state.coins;
          const catName = TRADE_CATEGORIES[it.category] || 'Khác';
          const count = it.purchaseCount || 0;
          return `
            <div class="trade-card">
              <div class="trade-card-top">
                <span class="trade-cat-badge">${catName}</span>
                <span class="trade-card-count">${count > 0 ? `Đã đổi ${count} lần` : 'Chưa đổi'}</span>
              </div>
              <div class="trade-card-name">${escapeHtml(it.name)}</div>
              ${it.note ? `<div class="trade-card-note">${escapeHtml(it.note)}</div>` : ''}
              <div class="trade-card-price-row">
                <span class="trade-price">${it.cost} Xu</span>
                ${canAfford ? '' : `<span class="trade-shortfall">Thiếu ${shortfall} Xu</span>`}
              </div>
              <div class="trade-card-actions">
                <button type="button" class="btn btn-primary btn-small" ${canAfford ? '' : 'disabled'} onclick="redeemTradeItem('${it.id}')">
                  Đổi ngay
                </button>
                <div class="trade-card-manage">
                  <button type="button" class="btn btn-ghost btn-small" onclick="openTradeModal('${it.id}')">Sửa</button>
                  <button type="button" class="btn btn-ghost btn-small" onclick="deleteTradeItem('${it.id}')">Xóa</button>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
    }
  }

  // Render redemption history
  const histList = document.getElementById('trade-history-list');
  const unusedBadge = document.getElementById('trade-unused-badge');
  const unusedCount = history.filter(h => !h.used).length;
  if (unusedBadge) {
    if (unusedCount > 0) {
      unusedBadge.textContent = `${unusedCount} chưa dùng`;
      unusedBadge.classList.remove('hidden');
    } else {
      unusedBadge.classList.add('hidden');
    }
  }
  if (histList) {
    if (history.length === 0) {
      histList.innerHTML = '<p class="empty-state">Chưa có giao dịch đổi thưởng nào.</p>';
    } else {
      histList.innerHTML = history.slice(0, 50).map(h => {
        const dt = new Date(h.redeemedAt).toLocaleString('vi-VN', {
          day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
        });
        const catName = TRADE_CATEGORIES[h.category] || 'Khác';
        return `
          <div class="trade-history-row ${h.used ? 'is-used' : ''}">
            <div class="th-info">
              <div class="th-name">${escapeHtml(h.name)}</div>
              <div class="th-meta">${catName} · ${dt}</div>
            </div>
            <div class="th-right">
              <span class="th-cost">−${h.cost} Xu</span>
              <button type="button" class="th-status-btn ${h.used ? 'used' : ''}" onclick="toggleTradeHistoryUsed('${h.id}')">
                ${h.used ? 'Đã dùng' : 'Chưa dùng'}
              </button>
              <button type="button" class="th-del-btn" title="Xóa dòng này" onclick="deleteTradeHistoryItem('${h.id}')">×</button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  renderLoans();
}

function openTradeModal(editId = null) {
  const modal = document.getElementById('trade-modal');
  const titleEl = document.getElementById('trade-modal-title');
  const idEl = document.getElementById('trade-edit-id');
  const nameEl = document.getElementById('trade-item-name');
  const costEl = document.getElementById('trade-item-cost');
  const catEl = document.getElementById('trade-item-category');
  const noteEl = document.getElementById('trade-item-note');

  if (editId) {
    const item = (state.tradeItems || []).find(it => it.id === editId);
    if (!item) return;
    titleEl.textContent = 'Chỉnh sửa mặt hàng';
    idEl.value = item.id;
    nameEl.value = item.name;
    costEl.value = item.cost;
    catEl.value = item.category || 'other';
    noteEl.value = item.note || '';
  } else {
    titleEl.textContent = 'Tạo mặt hàng mới';
    idEl.value = '';
    nameEl.value = '';
    costEl.value = 30;
    catEl.value = 'entertainment';
    noteEl.value = '';
  }
  modal.classList.remove('hidden');
  nameEl.focus();
}

function closeTradeModal() {
  document.getElementById('trade-modal').classList.add('hidden');
}

function saveTradeItem() {
  const editId = document.getElementById('trade-edit-id').value.trim();
  const name = document.getElementById('trade-item-name').value.trim();
  const cost = parseInt(document.getElementById('trade-item-cost').value, 10);
  const category = document.getElementById('trade-item-category').value || 'other';
  const note = document.getElementById('trade-item-note').value.trim();

  if (!name) {
    showToast('Vui lòng nhập tên phần thưởng.', 'warning');
    return;
  }
  if (isNaN(cost) || cost < 1) {
    showToast('Giá đổi phải tối thiểu là 1 Xu.', 'warning');
    return;
  }

  if (!state.tradeItems) state.tradeItems = [];

  if (editId) {
    const item = state.tradeItems.find(it => it.id === editId);
    if (item) {
      item.name = name;
      item.cost = cost;
      item.category = category;
      item.note = note;
      item.updatedAt = new Date().toISOString();
    }
    showToast(`Đã cập nhật "${name}".`, 'success');
  } else {
    state.tradeItems.unshift({
      id: `trade-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      cost,
      category,
      note,
      purchaseCount: 0,
      createdAt: new Date().toISOString(),
    });
    showToast(`Đã thêm "${name}" (${cost} Xu).`, 'success');
  }

  SoundEngine.click();
  saveState();
  closeTradeModal();
  renderTradeTab();
}

function quickAddTradeStarter(idx) {
  const tpl = TRADE_STARTERS[idx];
  if (!tpl) return;
  if (!state.tradeItems) state.tradeItems = [];
  state.tradeItems.push({
    id: `trade-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: tpl.name,
    cost: tpl.cost,
    category: tpl.category,
    note: tpl.note,
    purchaseCount: 0,
    createdAt: new Date().toISOString(),
  });
  SoundEngine.click();
  saveState();
  renderTradeTab();
  showToast(`Đã thêm "${tpl.name}" (${tpl.cost} Xu).`, 'success');
}

function deleteTradeItem(id) {
  const item = (state.tradeItems || []).find(it => it.id === id);
  if (!item) return;
  showConfirm(
    'Xóa mặt hàng?',
    `Xóa "${item.name}" khỏi danh sách đổi thưởng? Lịch sử các lần đã đổi vẫn được giữ.`,
    () => {
      state.tradeItems = (state.tradeItems || []).filter(it => it.id !== id);
      saveState();
      renderTradeTab();
      showToast('Đã xóa mặt hàng.', 'info');
    }
  );
}

function redeemTradeItem(id) {
  const item = (state.tradeItems || []).find(it => it.id === id);
  if (!item) return;
  if (state.coins < item.cost) {
    showToast(`Không đủ Xu. Bạn cần ${item.cost} Xu để đổi "${item.name}".`, 'error');
    return;
  }
  const remain = state.coins - item.cost;
  showConfirm(
    'Xác nhận đổi thưởng?',
    `Dùng ${item.cost} Xu để đổi "${item.name}"? Số dư còn lại: ${remain} Xu.`,
    () => {
      addCoins(-item.cost, false);
      item.purchaseCount = (item.purchaseCount || 0) + 1;
      if (!state.tradeHistory) state.tradeHistory = [];
      state.tradeHistory.unshift({
        id: `th-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemId: item.id,
        name: item.name,
        category: item.category,
        cost: item.cost,
        redeemedAt: new Date().toISOString(),
        used: false,
        usedAt: null,
      });
      saveState();
      SoundEngine.purchase();
      renderTradeTab();
      showToast(`Đã đổi "${item.name}" (−${item.cost} Xu).`, 'success');
    }
  );
}

function toggleTradeHistoryUsed(histId) {
  const entry = (state.tradeHistory || []).find(h => h.id === histId);
  if (!entry) return;
  entry.used = !entry.used;
  entry.usedAt = entry.used ? new Date().toISOString() : null;
  SoundEngine.click();
  saveState();
  renderTradeTab();
}

function deleteTradeHistoryItem(histId) {
  state.tradeHistory = (state.tradeHistory || []).filter(h => h.id !== histId);
  saveState();
  renderTradeTab();
}

// ═══════════════════════════════════════════
// 9f-2. LOANS / VAY XU (Vay 10 trả 15, vô thời hạn, tối đa 2500 gốc)
// ═══════════════════════════════════════════

const LOAN_MAX_PRINCIPAL = 2500;
const LOAN_REPAY_RATE = 1.5;

function getLoanRemainingDue(loan) {
  return Math.max(0, (loan.totalDue || 0) - (loan.paid || 0));
}

function getActiveLoanPrincipal() {
  return (state.loans || [])
    .filter(l => l.status === 'active')
    .reduce((sum, l) => {
      const rem = getLoanRemainingDue(l);
      if (rem <= 0 || !l.totalDue) return sum;
      return sum + Math.ceil((l.principal || 0) * (rem / l.totalDue));
    }, 0);
}

function getLoanLimitLeft() {
  return Math.max(0, LOAN_MAX_PRINCIPAL - getActiveLoanPrincipal());
}

function renderLoans() {
  const listEl = document.getElementById('loan-list');
  if (!listEl) return;

  const loans = state.loans || [];
  const active = loans.filter(l => l.status === 'active');
  const paid = loans.filter(l => l.status === 'paid');

  const totalOwed = active.reduce((sum, l) => sum + getLoanRemainingDue(l), 0);
  const totalPaid = loans.reduce((sum, l) => sum + (l.paid || 0), 0);
  const limitLeft = getLoanLimitLeft();

  const owedEl = document.getElementById('loan-total-owed');
  const leftEl = document.getElementById('loan-limit-left');
  const paidEl = document.getElementById('loan-total-paid');
  const openBtn = document.getElementById('btn-open-loan-modal');

  if (owedEl) owedEl.textContent = `${totalOwed} Xu`;
  if (leftEl) leftEl.textContent = `${limitLeft} / ${LOAN_MAX_PRINCIPAL} Xu`;
  if (paidEl) paidEl.textContent = `${totalPaid} Xu`;
  if (openBtn) {
    openBtn.disabled = limitLeft <= 0;
    openBtn.textContent = limitLeft <= 0 ? 'Đã chạm hạn mức' : '+ Vay Xu';
  }

  if (loans.length === 0) {
    listEl.innerHTML = '<p class="empty-state">Chưa có khoản vay nào.</p>';
    return;
  }

  let html = '';

  if (active.length > 0) {
    html += '<div class="penalty-section-label">Đang nợ</div>';
    active.forEach(l => {
      const rem = getLoanRemainingDue(l);
      const pct = l.totalDue > 0 ? Math.min(100, ((l.paid || 0) / l.totalDue) * 100) : 0;
      const dt = new Date(l.createdAt).toLocaleString('vi-VN', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
      const canQuickPayAll = state.coins >= rem;
      html += `
        <div class="loan-item">
          <div class="loan-item-top">
            <div>
              <div class="loan-item-title">Vay ${l.principal} Xu → Trả ${l.totalDue} Xu</div>
              <div class="loan-item-meta">${l.note ? `${escapeHtml(l.note)} · ` : ''}${dt} · Vô thời hạn</div>
            </div>
            <div class="loan-item-remaining">Còn ${rem} Xu</div>
          </div>
          <div class="loan-progress-meta">
            <span>Đã trả ${l.paid || 0} / ${l.totalDue} Xu</span>
            <span>${Math.round(pct)}%</span>
          </div>
          <div class="progress-bar-container">
            <div class="progress-bar" style="width:${pct}%"></div>
          </div>
          <div class="loan-actions">
            <button type="button" class="btn btn-secondary btn-small" onclick="openRepayModal('${l.id}')">Trả nợ</button>
            <button type="button" class="btn btn-primary btn-small" ${canQuickPayAll ? '' : 'disabled'} onclick="quickRepayAll('${l.id}')">Trả hết (${rem} Xu)</button>
          </div>
        </div>
      `;
    });
  }

  if (paid.length > 0) {
    html += '<div class="penalty-section-label" style="margin-top:8px">Đã tất toán</div>';
    paid.slice(0, 20).forEach(l => {
      const dt = new Date(l.paidAt || l.createdAt).toLocaleString('vi-VN', {
        day: '2-digit', month: '2-digit', year: 'numeric'
      });
      html += `
        <div class="loan-item is-paid">
          <div class="loan-item-top" style="margin-bottom:0">
            <div>
              <div class="loan-item-title">Vay ${l.principal} Xu · Đã trả ${l.totalDue} Xu</div>
              <div class="loan-item-meta">${l.note ? `${escapeHtml(l.note)} · ` : ''}Tất toán ${dt}</div>
            </div>
            <div class="loan-item-remaining">Hoàn tất</div>
          </div>
        </div>
      `;
    });
  }

  listEl.innerHTML = html;
}

function updateLoanPreview() {
  const input = document.getElementById('loan-amount');
  if (!input) return;
  const amount = Math.max(0, parseInt(input.value, 10) || 0);
  const repay = Math.ceil(amount * LOAN_REPAY_RATE);
  const left = Math.max(0, getLoanLimitLeft() - amount);
  const recEl = document.getElementById('loan-preview-receive');
  const repEl = document.getElementById('loan-preview-repay');
  const leftEl = document.getElementById('loan-preview-left');
  if (recEl) recEl.textContent = `+${amount} Xu`;
  if (repEl) repEl.textContent = `${repay} Xu`;
  if (leftEl) {
    leftEl.textContent = `${left} Xu`;
    leftEl.className = amount > getLoanLimitLeft() ? 'negative' : '';
  }
}

function openLoanModal() {
  const limitLeft = getLoanLimitLeft();
  if (limitLeft <= 0) {
    showToast(`Đã chạm hạn mức vay tối đa ${LOAN_MAX_PRINCIPAL} Xu gốc.`, 'warning');
    return;
  }
  const input = document.getElementById('loan-amount');
  const defVal = Math.min(100, limitLeft);
  input.max = String(limitLeft);
  input.value = String(defVal);
  document.getElementById('loan-note').value = '';
  updateLoanPreview();
  document.getElementById('loan-modal').classList.remove('hidden');
  input.focus();
}

function closeLoanModal() {
  document.getElementById('loan-modal').classList.add('hidden');
}

function createLoan() {
  const amount = parseInt(document.getElementById('loan-amount').value, 10);
  const note = document.getElementById('loan-note').value.trim();
  const limitLeft = getLoanLimitLeft();

  if (isNaN(amount) || amount < 1) {
    showToast('Số Xu vay tối thiểu là 1 Xu.', 'warning');
    return;
  }
  if (amount > limitLeft) {
    showToast(`Vượt hạn mức vay. Bạn chỉ có thể vay thêm tối đa ${limitLeft} Xu gốc.`, 'error');
    return;
  }

  const totalDue = Math.ceil(amount * LOAN_REPAY_RATE);
  if (!state.loans) state.loans = [];
  state.loans.unshift({
    id: `loan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    principal: amount,
    totalDue,
    paid: 0,
    note,
    createdAt: new Date().toISOString(),
    paidAt: null,
    status: 'active',
  });
  addCoins(amount, false);
  saveState();
  closeLoanModal();
  renderTradeTab();
  showToast(`Đã vay ${amount} Xu (tổng phải trả ${totalDue} Xu, vô thời hạn).`, 'info');
}

function openRepayModal(loanId) {
  const loan = (state.loans || []).find(l => l.id === loanId && l.status === 'active');
  if (!loan) return;
  const rem = getLoanRemainingDue(loan);
  document.getElementById('repay-loan-id').value = loan.id;
  document.getElementById('repay-loan-info').textContent =
    `Còn nợ: ${rem} Xu · Số dư hiện có: ${state.coins} Xu`;
  const maxCanPay = Math.max(0, Math.min(rem, state.coins));
  const inp = document.getElementById('repay-amount');
  inp.max = String(rem);
  inp.value = String(maxCanPay > 0 ? maxCanPay : rem);
  document.getElementById('repay-modal').classList.remove('hidden');
  inp.focus();
}

function closeRepayModal() {
  document.getElementById('repay-modal').classList.add('hidden');
}

function executeRepay(loanId, amount) {
  const loan = (state.loans || []).find(l => l.id === loanId && l.status === 'active');
  if (!loan) return;
  const rem = getLoanRemainingDue(loan);
  if (isNaN(amount) || amount < 1) {
    showToast('Số Xu trả tối thiểu là 1 Xu.', 'warning');
    return;
  }
  if (amount > rem) amount = rem;
  if (state.coins < amount) {
    showToast(`Không đủ Xu. Bạn đang có ${state.coins} Xu, cần ${amount} Xu để trả.`, 'error');
    return;
  }
  addCoins(-amount, false);
  loan.paid = (loan.paid || 0) + amount;
  if (loan.paid >= loan.totalDue) {
    loan.paid = loan.totalDue;
    loan.status = 'paid';
    loan.paidAt = new Date().toISOString();
    SoundEngine.taskComplete();
    showToast(`Đã tất toán khoản vay ${loan.principal} Xu (−${amount} Xu).`, 'success');
  } else {
    SoundEngine.click();
    showToast(`Đã trả ${amount} Xu. Còn nợ ${loan.totalDue - loan.paid} Xu.`, 'success');
  }
  saveState();
  closeRepayModal();
  renderTradeTab();
}

function confirmRepayFromModal() {
  const loanId = document.getElementById('repay-loan-id').value;
  const amount = parseInt(document.getElementById('repay-amount').value, 10);
  executeRepay(loanId, amount);
}

function quickRepayAll(loanId) {
  const loan = (state.loans || []).find(l => l.id === loanId && l.status === 'active');
  if (!loan) return;
  const rem = getLoanRemainingDue(loan);
  if (state.coins < rem) {
    showToast(`Không đủ Xu để trả hết ${rem} Xu.`, 'error');
    return;
  }
  showConfirm(
    'Trả hết khoản vay?',
    `Dùng ${rem} Xu để tất toán khoản vay gốc ${loan.principal} Xu?`,
    () => executeRepay(loanId, rem)
  );
}

// ═══════════════════════════════════════════
// 9g. ACHIEVEMENTS / BẰNG KHEN
// ═══════════════════════════════════════════

const ACH_LEVEL_META = {
  bronze:   { label: 'I · ĐỒNG',        numeral: 'I',   name: 'Đồng'        },
  silver:   { label: 'II · BẠC',        numeral: 'II',  name: 'Bạc'         },
  gold:     { label: 'III · VÀNG',      numeral: 'III', name: 'Vàng'        },
  platinum: { label: 'IV · BẠCH KIM',   numeral: 'IV',  name: 'Bạch kim'    },
  legend:   { label: 'V · HUYỀN THOẠI', numeral: 'V',   name: 'Huyền thoại' },
  supreme:  { label: 'VI · TỐI THƯỢNG', numeral: 'VI',  name: 'Tối thượng'  },
};
const ACH_CAT_META = {
  study:     'Học tập',
  streak:    'Streak',
  milestone: 'Cột mốc',
  challenge: 'Thử thách',
  special:   'Đặc biệt',
};

function buildCertHTML(a, mode = 'card') {
  const lm = ACH_LEVEL_META[a.level] || ACH_LEVEL_META.gold;
  const catLabel = ACH_CAT_META[a.category] || a.category;
  const dateStr = new Date(a.date).toLocaleDateString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
  const statsHtml = (a.stats || []).filter(s => s.label && s.value).map(s => `
    <div class="cert-stat">
      <span class="cert-stat-val">${escapeHtml(s.value)}</span>
      <span class="cert-stat-lbl">${escapeHtml(s.label)}</span>
    </div>
  `).join('');

  if (mode === 'card') {
    return `
      <div class="cert-card" data-level="${a.level}" onclick="viewAchievement('${a.id}')">
        <div class="cert-ribbon">${lm.label}</div>
        <div class="cert-numeral">${lm.numeral}</div>
        <div class="cert-title">${escapeHtml(a.title)}</div>
        ${a.description ? `<div class="cert-desc">${escapeHtml(a.description)}</div>` : ''}
        ${statsHtml ? `<div class="cert-stats-row">${statsHtml}</div>` : ''}
        <div class="cert-meta">
          <span class="cert-date">${dateStr}</span>
          <span class="cert-cat">${catLabel}</span>
        </div>
      </div>
    `;
  }

  const dateFullStr = new Date(a.date).toLocaleDateString('vi-VN', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  });
  return `
    <div class="cert-diploma" data-level="${a.level}">
      <div class="diploma-academy">TIMER</div>
      <div class="diploma-sub">Chứng nhận thành tích</div>
      <div class="diploma-numeral">${lm.numeral}</div>
      <div class="cert-ribbon">${lm.label}</div>
      <div class="diploma-title">${escapeHtml(a.title)}</div>
      ${a.description ? `<div class="diploma-desc">"${escapeHtml(a.description)}"</div>` : ''}
      <div class="diploma-date-line">Được trao ngày ${dateFullStr}</div>
      ${statsHtml ? `<div class="diploma-stats-row">${statsHtml}</div>` : ''}
      <div class="diploma-footer">${catLabel}</div>
    </div>
  `;
}

function renderAchievements() {
  const container = document.getElementById('achievements-gallery');
  if (!container) return;
  const list = state.achievements || [];
  if (list.length === 0) {
    container.innerHTML = `
      <div class="ach-empty">
        <p>Chưa có bằng khen nào. Tạo mới để lưu lại cột mốc của bạn.</p>
      </div>`;
    return;
  }
  container.innerHTML = `<div class="cert-gallery-grid">${list.map(a => buildCertHTML(a,'card')).join('')}</div>`;
}

function openAchievementModal() {
  document.getElementById('ach-title').value = '';
  document.getElementById('ach-level').value = 'gold';
  document.getElementById('ach-category').value = 'study';
  document.getElementById('ach-date').value = formatDateInput(new Date());
  document.getElementById('ach-description').value = '';
  document.querySelectorAll('.ach-stat-label,.ach-stat-value').forEach(i => i.value = '');
  updateAchPreview();
  document.getElementById('achievement-modal').classList.remove('hidden');
  document.getElementById('ach-title').focus();
}

function closeAchievementModal() {
  document.getElementById('achievement-modal').classList.add('hidden');
}

function updateAchPreview() {
  const preview = document.getElementById('ach-live-preview');
  if (!preview) return;
  const a = {
    id: '__preview__',
    title: document.getElementById('ach-title').value.trim() || 'Tên thành tích',
    level: document.getElementById('ach-level').value,
    category: document.getElementById('ach-category').value,
    date: document.getElementById('ach-date').value || formatDateInput(new Date()),
    description: document.getElementById('ach-description').value.trim(),
    stats: [],
  };
  preview.innerHTML = buildCertHTML(a, 'card');
}

function createAchievement() {
  const title       = document.getElementById('ach-title').value.trim();
  const level       = document.getElementById('ach-level').value;
  const category    = document.getElementById('ach-category').value;
  const date        = document.getElementById('ach-date').value;
  const description = document.getElementById('ach-description').value.trim();

  if (!title) { showToast('Nhập tên thành tích.', 'warning'); return; }
  if (!date)  { showToast('Chọn ngày đạt được.', 'warning');  return; }

  const statLabels = [...document.querySelectorAll('.ach-stat-label')];
  const statValues = [...document.querySelectorAll('.ach-stat-value')];
  const stats = statLabels
    .map((lbl, i) => ({ label: lbl.value.trim(), value: statValues[i].value.trim() }))
    .filter(s => s.label && s.value);

  if (!state.achievements) state.achievements = [];
  state.achievements.unshift({
    id: Date.now().toString(),
    emoji: '', title, level, category, date, description, stats,
    createdAt: new Date().toISOString(),
  });
  saveState();
  closeAchievementModal();
  renderAchievements();
  const lm = ACH_LEVEL_META[level] || ACH_LEVEL_META.gold;
  SoundEngine.achievement();
  showToast(`Đã cấp bằng khen ${lm.name}: "${title}".`, 'success');
}

function viewAchievement(id) {
  if (id === '__preview__') return;
  const a = (state.achievements || []).find(x => x.id === id);
  if (!a) return;
  document.getElementById('cert-diploma-inner').innerHTML = buildCertHTML(a, 'diploma');
  const modal = document.getElementById('achievement-view-modal');
  modal.dataset.currentId = id;
  modal.classList.remove('hidden');
  document.getElementById('cert-view-delete-btn').onclick = () => deleteAchievement(id);
}

function closeAchievementView(e) {
  if (e.target === document.getElementById('achievement-view-modal')) {
    closeAchievementViewDirect();
  }
}
function closeAchievementViewDirect() {
  document.getElementById('achievement-view-modal').classList.add('hidden');
}

function deleteAchievement(id) {
  const a = (state.achievements || []).find(x => x.id === id);
  if (!a) return;
  showConfirm('Xóa bằng khen?',
    `Xóa bằng khen "${a.title}"? Thao tác này không thể hoàn tác.`,
    () => {
      state.achievements = state.achievements.filter(x => x.id !== id);
      saveState();
      closeAchievementViewDirect();
      renderAchievements();
      showToast('Đã xóa bằng khen.', 'info');
    });
}

// ═══════════════════════════════════════════
// 9. ANALYTICS & CHART
// ═══════════════════════════════════════════

let currentStatMode = 'week'; // 'week' | 'month' | 'quarter' | 'hour'
let currentQuarterYear = null; // năm đang xem ở chế độ quý
let currentMonthOffset = 0;    // 0 = tháng này, -1 = tháng trước
let selectedWeekMonday = null; // Date (Thứ 2) của tuần đang xem. null => tuần hiện tại

// ── Helpers xác định tuần trong quý ──
function getQuarterWeeks(year, qi) {
  const QRANGE = [[0, 3], [3, 6], [6, 9], [9, 12]];
  const [qStartM, qEndM] = QRANGE[qi];
  const qStartDate = new Date(year, qStartM, 1);
  const qEndDate   = new Date(year, qEndM, 0); // Ngày cuối cùng của quý
  const weeks = [];
  let w = getWeekStart(qStartDate);
  while (w <= qEndDate) {
    weeks.push(new Date(w));
    w = new Date(w.getTime() + 7 * 86400000);
  }
  return weeks.slice(0, 14);
}

function getQuarterIndexForWeek(monday) {
  const thurs = addDays(monday, 3);
  return Math.floor(thurs.getMonth() / 3);
}

function getYearForWeek(monday) {
  const thurs = addDays(monday, 3);
  return thurs.getFullYear();
}

function getSelectedWeekMonday() {
  if (selectedWeekMonday) return selectedWeekMonday;
  return getWeekStart(new Date());
}

function getChartPalette() {
  const isLight = document.documentElement.getAttribute('data-theme') !== 'dark';
  return isLight ? {
    grid: 'rgba(28, 25, 23, 0.07)',
    axis: '#8C857B',
    text: '#1C1917',
    muted: '#57534E',
    bar: '#C9B9A6',
    barHover: '#B59E85',
    barActive: '#D97757',
    barActiveHover: '#C46343',
    avgLine: 'rgba(180, 105, 14, 0.5)',
    labelActive: '#B95434',
    label: '#57534E',
    emptyBar: '#EDE6DA',
    qColors: ['#D97757', '#B4690E', '#6E7F5C', '#8B735B'],
  } : {
    grid: 'rgba(245, 240, 232, 0.07)',
    axis: '#7C746A',
    text: '#F5F0E8',
    muted: '#B4ABA0',
    bar: '#4A4038',
    barHover: '#63554A',
    barActive: '#E07A54',
    barActiveHover: '#ED8D68',
    avgLine: 'rgba(229, 160, 61, 0.55)',
    labelActive: '#ED8D68',
    label: '#B4ABA0',
    emptyBar: '#241F1B',
    qColors: ['#E07A54', '#E5A03D', '#7BAE8D', '#A3907B'],
  };
}

function renderAnalyticsKPIs(cards) {
  const host = document.getElementById('analytics-kpis');
  if (!host) return;
  host.innerHTML = cards.map(c => `
    <div class="kpi-card">
      <span class="kpi-label">${c.label}</span>
      <span class="kpi-value ${c.tone || ''}">${c.value}</span>
      ${c.sub ? `<span class="kpi-sub">${c.sub}</span>` : ''}
    </div>
  `).join('');
}

function fmtDurationLong(mins) {
  const total = Math.round(mins);
  if (total <= 0) return '0 phút';
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h > 0 && m > 0) return `${h} giờ ${m} phút`;
  if (h > 0) return `${h} giờ`;
  return `${m} phút`;
}

function attachChartHover(canvas, redrawFn) {
  if (!canvas || canvas._hoverBound) return;
  canvas._hoverBound = true;
  const tooltip = document.getElementById('chart-tooltip');

  canvas.addEventListener('mousemove', e => {
    const bars = canvas._bars || [];
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const idx = bars.findIndex(b => mx >= b.hitX && mx <= b.hitX + b.hitW && my >= 0 && my <= rect.height);
    if (idx !== canvas._hoverIdx) {
      canvas._hoverIdx = idx;
      redrawFn(idx);
    }
    if (tooltip) {
      if (idx >= 0) {
        const b = bars[idx];
        tooltip.innerHTML = `<div class="tt-title">${escapeHtml(b.title)}</div><div class="tt-val">${escapeHtml(b.value)}</div>`;
        tooltip.style.left = `${e.clientX}px`;
        tooltip.style.top = `${e.clientY}px`;
        tooltip.classList.remove('hidden');
      } else {
        tooltip.classList.add('hidden');
      }
    }
  });

  canvas.addEventListener('mouseleave', () => {
    if (canvas._hoverIdx !== -1) {
      canvas._hoverIdx = -1;
      redrawFn(-1);
    }
    if (tooltip) tooltip.classList.add('hidden');
  });
}

function roundBarPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function shiftQuarterYear(delta) {
  const cur = currentQuarterYear != null ? currentQuarterYear : new Date().getFullYear();
  currentQuarterYear = Math.min(new Date().getFullYear(), Math.max(2020, cur + delta));
  SoundEngine.click();
  renderQuarterCharts();
}

function switchStatMode(mode) {
  currentStatMode = mode;
  ['week', 'month', 'quarter', 'hour'].forEach(m => {
    const el = document.getElementById('stat-view-' + m);
    if (el) el.classList.toggle('hidden', m !== mode);
  });
  document.querySelectorAll('.stat-mode-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.mode === mode)
  );
  const tt = document.getElementById('chart-tooltip');
  if (tt) tt.classList.add('hidden');
  renderStats();
}

function renderStats() {
  if (currentStatMode === 'week') {
    renderWeeklySummary();
    renderWeeklyChart();
  } else if (currentStatMode === 'month') {
    renderMonthPanel();
  } else if (currentStatMode === 'quarter') {
    renderQuarterCharts();
  } else if (currentStatMode === 'hour') {
    renderHourPanel();
  }
  maybeShowMonthlyRecap();
}

function fmtMins(m) {
  if (!m) return '0p';
  return m >= 60 ? (m / 60).toFixed(1) + 'h' : Math.round(m) + 'p';
}

function fmtHoursDec(m) { return (m / 60).toFixed(1); }

function avg(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }

function statChip(val, lbl, extra = '') {
  return `<div class="stat-chip ${extra}">
      <span class="stat-chip-val">${val}</span>
      <span class="stat-chip-lbl">${lbl}</span>
    </div>`;
}

function compareBadge(cmp) {
  if (cmp.pct === null) {
    const sign = cmp.delta >= 0 ? '+' : '−';
    return `<span class="cmp-badge cmp-flat">${sign}${fmtMins(Math.abs(cmp.delta))} so với ${escapeHtml(cmp.prevLabel)}</span>`;
  }
  const up = cmp.delta >= 0;
  return `<span class="cmp-badge ${up ? 'cmp-up' : 'cmp-down'}">${up ? '+' : '−'}${Math.abs(cmp.pct).toFixed(0)}% so với ${escapeHtml(cmp.prevLabel)}</span>`;
}

function compareWeekBadge(monday) {
  const curr = Stats.weekTotal(monday);
  const prevMon = addDays(monday, -7);
  const prev = Stats.weekTotal(prevMon);
  const delta = curr - prev;
  const prevLabel = `tuần ${prevMon.getDate()}/${prevMon.getMonth() + 1}`;
  if (prev === 0) {
    if (curr === 0) return `<span class="cmp-badge cmp-flat">Chưa có chênh lệch so với ${escapeHtml(prevLabel)}</span>`;
    return `<span class="cmp-badge cmp-up">+${fmtMins(curr)} so với ${escapeHtml(prevLabel)}</span>`;
  }
  const pct = ((curr - prev) / prev) * 100;
  const up = delta >= 0;
  return `<span class="cmp-badge ${up ? 'cmp-up' : 'cmp-down'}">${up ? '+' : '−'}${Math.abs(pct).toFixed(0)}% so với ${escapeHtml(prevLabel)}</span>`;
}

function renderWeeklyNav() {
  const currentMonday = getWeekStart(new Date());
  const monday = getSelectedWeekMonday();
  const year = getYearForWeek(monday);
  const qi = getQuarterIndexForWeek(monday);

  const quarterSelect = document.getElementById('stat-quarter-select');
  if (quarterSelect && quarterSelect.value !== String(qi)) {
    quarterSelect.value = String(qi);
  }

  const weeks = getQuarterWeeks(year, qi);
  const weekSelect = document.getElementById('stat-week-select');
  const nowKey = formatDateInput(currentMonday);
  const selKey = formatDateInput(monday);

  if (weekSelect) {
    weekSelect.innerHTML = weeks.map((w, idx) => {
      const wKey = formatDateInput(w);
      const wEnd = addDays(w, 6);
      const isCur = wKey === nowKey;
      const isSelected = wKey === selKey;
      const totalMins = Stats.weekTotal(w);
      const totalStr = totalMins > 0 ? (totalMins >= 60 ? (totalMins / 60).toFixed(1) + 'h' : Math.round(totalMins) + 'p') : '0h';

      const label = `Tuần ${idx + 1} (${w.getDate()}/${w.getMonth() + 1}–${wEnd.getDate()}/${wEnd.getMonth() + 1})` +
        (isCur ? ' · Hiện tại' : '') + ` · ${totalStr}`;

      return `<option value="${wKey}" ${isSelected ? 'selected' : ''}>${escapeHtml(label)}</option>`;
    }).join('');
  }

  const prevBtn = document.getElementById('btn-prev-week');
  const nextBtn = document.getElementById('btn-next-week');
  const curBtn = document.getElementById('btn-current-week');

  if (prevBtn) prevBtn.disabled = addDays(monday, -7).getFullYear() < 2020;
  if (nextBtn) nextBtn.disabled = monday >= currentMonday;
  if (curBtn) curBtn.classList.toggle('hidden', selKey === nowKey);
}

function prevWeek() {
  const monday = getSelectedWeekMonday();
  const previous = addDays(monday, -7);
  if (previous.getFullYear() >= 2020) selectedWeekMonday = previous;
  SoundEngine.click();
  renderStats();
}

function nextWeek() {
  const currentMonday = getWeekStart(new Date());
  const monday = getSelectedWeekMonday();
  const nextMon = addDays(monday, 7);

  if (nextMon && nextMon <= currentMonday) {
    selectedWeekMonday = nextMon;
    SoundEngine.click();
    renderStats();
  }
}

function onWeekSelectChange(e) {
  const val = e.target.value;
  if (!val) return;
  const parts = val.split('-');
  selectedWeekMonday = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  SoundEngine.click();
  renderStats();
}

function onQuarterSelectChange(e) {
  const qi = parseInt(e.target.value, 10);
  const now = new Date();
  const curMonday = getWeekStart(now);
  const curQi = getQuarterIndexForWeek(curMonday);
  const year = now.getFullYear();
  const weeks = getQuarterWeeks(year, qi);

  if (qi === curQi) {
    selectedWeekMonday = curMonday;
  } else if (qi < curQi) {
    let lastWithStudy = null;
    weeks.forEach(w => {
      if (Stats.weekTotal(w) > 0) lastWithStudy = w;
    });
    selectedWeekMonday = lastWithStudy || weeks[weeks.length - 1];
  } else {
    selectedWeekMonday = weeks[0];
  }
  SoundEngine.click();
  renderStats();
}

function resetToCurrentWeek() {
  selectedWeekMonday = getWeekStart(new Date());
  SoundEngine.click();
  renderStats();
  showToast('Đã trở về tuần hiện tại.', 'info');
}

function jumpToQuarterWeeks(qi) {
  const now = new Date();
  const curMonday = getWeekStart(now);
  const curQi = getQuarterIndexForWeek(curMonday);
  const year = currentQuarterYear != null ? currentQuarterYear : now.getFullYear();
  const weeks = getQuarterWeeks(year, qi);

  if (year === now.getFullYear() && qi === curQi) {
    selectedWeekMonday = curMonday;
  } else {
    let lastWithStudy = null;
    weeks.forEach(w => {
      if (Stats.weekTotal(w) > 0) lastWithStudy = w;
    });
    selectedWeekMonday = lastWithStudy || weeks[0];
  }

  SoundEngine.click();
  switchStatMode('week');
}

function renderWeeklySummary() {
  const monday = getSelectedWeekMonday();
  const dayData = Stats.weekArray(monday);
  const totalMins  = dayData.reduce((a, b) => a + b, 0);
  const activeDays = dayData.filter(m => m > 0).length;
  const peakMins   = Math.max(...dayData);
  const endOfWeek  = addDays(monday, 6);
  const fmtD = d => `${d.getDate()}/${d.getMonth() + 1}`;
  const streak = Stats.streak(-1);

  const currentMonday = getWeekStart(new Date());
  const isCurrentWeek = formatDateInput(monday) === formatDateInput(currentMonday);
  const year = getYearForWeek(monday);
  const qi = getQuarterIndexForWeek(monday);
  const weeks = getQuarterWeeks(year, qi);
  const weekIdx = weeks.findIndex(w => formatDateInput(w) === formatDateInput(monday));
  const weekNumStr = weekIdx >= 0 ? `Tuần ${weekIdx + 1}` : '';

  const labelEl = document.getElementById('stat-week-label');
  if (labelEl) {
    labelEl.textContent = `${fmtD(monday)} – ${fmtD(endOfWeek)} · ${weekNumStr} · Quý ${qi + 1}/${year}${isCurrentWeek ? ' · Tuần này' : ''}`;
  }

  renderAnalyticsKPIs([
    { label: 'Tổng tuần', value: fmtHoursDec(totalMins) + 'h', sub: `${activeDays} / 7 ngày có học`, tone: 'accent' },
    { label: 'TB / ngày học', value: activeDays > 0 ? fmtHoursDec(totalMins / activeDays) + 'h' : '—', sub: peakMins > 0 ? `Cao nhất ${fmtMins(peakMins)}` : 'Chưa có dữ liệu' },
    { label: 'Chuỗi ngày', value: `${streak.current} ngày`, sub: streak.best > streak.current ? `Kỷ lục ${streak.best} ngày` : 'Đang giữ kỷ lục' },
    { label: 'Tích lũy', value: fmtHoursDec(Stats.totalAllTime()) + 'h', sub: 'Tổng mọi thời điểm' },
  ]);

  const cmpEl = document.getElementById('stat-week-compare');
  if (cmpEl) cmpEl.innerHTML = compareWeekBadge(monday);

  renderWeeklyNav();
}

function shiftMonth(delta) {
  currentMonthOffset = Math.min(0, currentMonthOffset + delta);
  renderMonthPanel();
}

function renderMonthPanel() {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + currentMonthOffset, 1);
  const y = d.getFullYear(), m = d.getMonth();
  const body = document.getElementById('stat-month-body');
  if (!body) return;

  const total = Stats.monthTotal(y, m);
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  let active = 0;
  for (let i = 1; i <= daysInMonth; i++) if (Stats.minsAt(new Date(y, m, i)) > 0) active++;
  const avgDay = active > 0 ? total / active : 0;
  const throughDay = currentMonthOffset === 0 ? now.getDate() : daysInMonth;
  const ytd = Stats.compareMonthYears(y, m, throughDay);
  const cmp = Stats.compare('month', d);

  renderAnalyticsKPIs([
    { label: `Tổng T${m + 1}/${y}`, value: fmtHoursDec(total) + 'h', sub: `${active} / ${daysInMonth} ngày có học`, tone: 'accent' },
    { label: 'TB / ngày học', value: active > 0 ? fmtMins(avgDay) : '—', sub: 'Chỉ tính ngày có học' },
    { label: 'So tháng trước', value: cmp.pct === null ? '—' : `${cmp.delta >= 0 ? '+' : '−'}${Math.abs(cmp.pct).toFixed(0)}%`, sub: `${fmtHoursDec(cmp.prev)}h kỳ trước`, tone: cmp.pct === null ? '' : (cmp.delta >= 0 ? 'positive' : 'negative') },
    { label: 'Cùng kỳ năm trước', value: ytd.pct === null ? '—' : `${ytd.diff >= 0 ? '+' : '−'}${Math.abs(ytd.pct).toFixed(0)}%`, sub: `T${m + 1}/${y - 1}: ${fmtHoursDec(ytd.b)}h`, tone: ytd.pct === null ? '' : (ytd.diff >= 0 ? 'positive' : 'negative') },
  ]);

  body.innerHTML = `
    <div class="week-nav-bar">
      <div class="week-stepper">
        <button type="button" class="stepper-btn" onclick="shiftMonth(-1)" aria-label="Tháng trước">‹</button>
        <span class="period-year-pill">${currentMonthOffset === 0 ? `Tháng ${m + 1}/${y}` : `${m + 1}/${y}`}</span>
        <button type="button" class="stepper-btn" onclick="shiftMonth(1)" ${currentMonthOffset >= 0 ? 'disabled' : ''} aria-label="Tháng sau">›</button>
      </div>
      ${compareBadge(cmp)}
    </div>
    <div class="chart-wrapper"><canvas id="month-chart" height="220"></canvas></div>
  `;
  const canvas = document.getElementById('month-chart');
  drawMonthChart(canvas, y, m, -1);
  attachChartHover(canvas, hi => drawMonthChart(canvas, y, m, hi));
}

function drawMonthChart(canvas, y, m, hoverIdx = -1) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0) return;
  const H = 220;
  canvas.width = rect.width * dpr;
  canvas.height = H * dpr;
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = rect.width;
  ctx.clearRect(0, 0, W, H);

  const pal = getChartPalette();
  const days = new Date(y, m + 1, 0).getDate();
  const data = [];
  for (let i = 1; i <= days; i++) data.push(Stats.minsAt(new Date(y, m, i)));
  const maxM = Math.max(60, ...data);
  const pad = { top: 20, right: 12, bottom: 26, left: 44 };
  const cW = W - pad.left - pad.right, cH = H - pad.top - pad.bottom;
  const gap = cW / days, barW = Math.max(3, gap * 0.62);
  const today = new Date();

  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = 1;
  ctx.fillStyle = pal.axis;
  ctx.font = '10px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 3; i++) {
    const yy = pad.top + (cH / 3) * i;
    ctx.setLineDash(i === 3 ? [] : [3, 4]);
    ctx.beginPath(); ctx.moveTo(pad.left, yy); ctx.lineTo(W - pad.right, yy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillText(fmtMins(Math.round(maxM - (maxM / 3) * i)), pad.left - 8, yy + 3);
  }

  canvas._bars = [];
  data.forEach((mins, i) => {
    const slotX = pad.left + gap * i;
    const x = slotX + (gap - barW) / 2;
    const h = mins > 0 ? Math.max(3, (mins / maxM) * cH) : 2;
    const yTop = pad.top + cH - h;
    const isToday = y === today.getFullYear() && m === today.getMonth() && i + 1 === today.getDate();
    const isHover = i === hoverIdx;

    roundBarPath(ctx, x, yTop, barW, h, 3);
    if (mins <= 0) ctx.fillStyle = isHover ? pal.bar : pal.emptyBar;
    else if (isToday) ctx.fillStyle = isHover ? pal.barActiveHover : pal.barActive;
    else ctx.fillStyle = isHover ? pal.barHover : pal.bar;
    ctx.fill();

    if (i % 5 === 0 || i + 1 === days || isToday) {
      ctx.fillStyle = isToday || isHover ? pal.text : pal.axis;
      ctx.font = (isToday ? '700 ' : '500 ') + '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), x + barW / 2, H - 8);
    }

    canvas._bars.push({
      hitX: slotX, hitW: gap,
      title: `Ngày ${i + 1}/${m + 1}/${y}${isToday ? ' (Hôm nay)' : ''}`,
      value: fmtDurationLong(mins),
    });
  });
}

function renderHourPanel() {
  const body = document.getElementById('stat-hour-body');
  if (!body) return;
  const buckets = Stats.hourBuckets();
  const labels = ['0–4h', '4–8h', '8–12h', '12–16h', '16–20h', '20–24h'];
  const fullLabels = ['Đêm khuya (00–04h)', 'Sáng sớm (04–08h)', 'Buổi sáng (08–12h)', 'Buổi trưa (12–16h)', 'Buổi chiều (16–20h)', 'Buổi tối (20–24h)'];
  const total = buckets.reduce((a, b) => a + b, 0);
  const peak = Math.max(...buckets);
  const peakIdx = buckets.indexOf(peak);
  const share = total > 0 ? Math.round((peak / total) * 100) : 0;

  renderAnalyticsKPIs([
    { label: 'Tổng tích lũy', value: fmtHoursDec(total) + 'h', sub: 'Mọi phiên đã ghi nhận', tone: 'accent' },
    { label: 'Khung giờ đỉnh', value: peak > 0 ? labels[peakIdx] : '—', sub: peak > 0 ? fullLabels[peakIdx] : 'Chưa có dữ liệu' },
    { label: 'Thời lượng đỉnh', value: peak > 0 ? fmtHoursDec(peak) + 'h' : '—', sub: peak > 0 ? `Chiếm ${share}% tổng giờ` : '' },
    { label: 'Chuỗi ngày', value: `${Stats.streak(-1).current} ngày`, sub: `Kỷ lục ${Stats.streak(-1).best} ngày` },
  ]);

  body.innerHTML = `<div class="chart-wrapper"><canvas id="hour-chart" height="230"></canvas></div>`;
  const canvas = document.getElementById('hour-chart');
  drawHourChart(canvas, buckets, labels, fullLabels, -1);
  attachChartHover(canvas, hi => drawHourChart(canvas, buckets, labels, fullLabels, hi));
}

function drawHourChart(canvas, data, labels, fullLabels, hoverIdx = -1) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0) return;
  const H = 230;
  canvas.width = rect.width * dpr;
  canvas.height = H * dpr;
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = rect.width;
  ctx.clearRect(0, 0, W, H);

  const pal = getChartPalette();
  const maxM = Math.max(60, ...data);
  const pad = { top: 28, right: 16, bottom: 32, left: 48 };
  const cW = W - pad.left - pad.right, cH = H - pad.top - pad.bottom;
  const n = data.length, gap = cW / n, barW = Math.min(54, gap * 0.56);
  const peakIdx = data.indexOf(Math.max(...data));

  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = 1;
  ctx.fillStyle = pal.axis;
  ctx.font = '10px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 3; i++) {
    const yy = pad.top + (cH / 3) * i;
    ctx.setLineDash(i === 3 ? [] : [3, 4]);
    ctx.beginPath(); ctx.moveTo(pad.left, yy); ctx.lineTo(W - pad.right, yy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillText(fmtMins(Math.round(maxM - (maxM / 3) * i)), pad.left - 8, yy + 3);
  }

  canvas._bars = [];
  data.forEach((mins, i) => {
    const slotX = pad.left + gap * i;
    const x = slotX + (gap - barW) / 2;
    const h = mins > 0 ? Math.max(4, (mins / maxM) * cH) : 2;
    const y = pad.top + cH - h;
    const isPeak = i === peakIdx && mins > 0;
    const isHover = i === hoverIdx;

    roundBarPath(ctx, x, y, barW, h, 6);
    if (mins <= 0) ctx.fillStyle = isHover ? pal.bar : pal.emptyBar;
    else if (isPeak) ctx.fillStyle = isHover ? pal.barActiveHover : pal.barActive;
    else ctx.fillStyle = isHover ? pal.barHover : pal.bar;
    ctx.fill();

    if (mins > 0) {
      ctx.fillStyle = isPeak ? pal.labelActive : pal.label;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(mins >= 60 ? fmtHoursDec(mins) + 'h' : Math.round(mins) + 'p', x + barW / 2, y - 8);
    }

    ctx.fillStyle = isPeak || isHover ? pal.text : pal.axis;
    ctx.font = (isPeak ? '700 ' : '500 ') + '11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], x + barW / 2, H - 10);

    canvas._bars.push({
      hitX: slotX, hitW: gap,
      title: fullLabels[i] || labels[i],
      value: fmtDurationLong(mins),
    });
  });
}

function renderStudyDashboard() { /* Unified into analytics-kpis */ }

/* ═══════════ EXPORT: CSV / JSON / ICS ═══════════ */
const Export = {
  _download(name, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  _stamp() { return formatDateInput(new Date()); },

  csv() {
    const head = 'id;date;durationMins;type;subject;tag;notes;expEarned;coinsEarned';
    const esc = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const rows = [...state.sessions]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .map(s => [s.id, s.date, s.durationMins, s.type, s.subject, s.tag, s.notes, s.expEarned, s.coinsEarned]
        .map(esc).join(';'));
    const csv = '\uFEFF' + [head, ...rows].join('\r\n'); // BOM để Excel đọc UTF-8
    this._download(`timer-sessions-${this._stamp()}.csv`, csv, 'text/csv;charset=utf-8');
    showToast(`Đã xuất ${rows.length} phiên học ra CSV.`, 'success');
  },

  json() {
    const payload = { app: 'Timer', exportedAt: new Date().toISOString(), state };
    this._download(`timer-backup-${this._stamp()}.json`,
      JSON.stringify(payload, null, 2), 'application/json');
    showToast('Đã xuất bản sao JSON đầy đủ.', 'success');
  },

  /** Lịch ICS cho trình duyệt/Google Calendar — mỗi phiên 1 sự kiện. */
  ics() {
    const pad = n => String(n).padStart(2, '0');
    const fmt = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
      `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
    const escT = t => String(t || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Timer//Study//VI'];
    [...state.sessions]
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .forEach(s => {
        const en = new Date(s.endTime || s.date);
        const st = new Date(s.startTime || (en.getTime() - (s.durationMins || 0) * 60000));
        lines.push('BEGIN:VEVENT',
          `UID:${s.id || Math.random().toString(36).slice(2)}@timer`,
          `DTSTAMP:${fmt(new Date())}`,
          `DTSTART:${fmt(st)}`, `DTEND:${fmt(en)}`,
          `SUMMARY:${escT(s.subject ? 'Học ' + s.subject : 'Buổi học')}` +
            (s.tag ? ` [${escT(s.tag)}]` : ''),
          `DESCRIPTION:${escT(s.notes || (s.durationMins + ' phút') + ' — Timer')}`,
          'END:VEVENT');
      });
    lines.push('END:VCALENDAR');
    this._download(`timer-sessions-${this._stamp()}.ics`, lines.join('\r\n'), 'text/calendar');
    showToast(`Đã xuất ${state.sessions.length} sự kiện ICS.`, 'success');
  },
};

/* ═══════════ RECAP THÁNG — tổng kết tự động ═══════════ */
function generateMonthlyRecap(y, m) {
  const total = Stats.monthTotal(y, m);
  const days = new Date(y, m + 1, 0).getDate();
  let active = 0, bestDay = 0, bestDate = null;
  for (let i = 1; i <= days; i++) {
    const v = Stats.minsAt(new Date(y, m, i));
    if (v > 0) active++;
    if (v > bestDay) { bestDay = v; bestDate = `${i}/${m + 1}`; }
  }
  const cmp = Stats.compare('month', new Date(y, m, 1));
  const streak = Stats.streak(-1);
  return {
    year: y, month: m, total, active,
    avg: active ? total / active : 0,
    bestDay, bestDate, streak, cmp,
    html: `<div class="recap-box">
      <div class="recap-title">Tổng kết tháng ${m + 1}/${y}</div>
      <div class="recap-meta">
        <span>Tổng: <strong>${fmtHoursDec(total)}h</strong></span>
        <span>Ngày có học: <strong>${active}</strong></span>
        <span>TB/ngày: <strong>${active ? fmtMins(total / active) : '—'}</strong></span>
        <span>Đỉnh: <strong>${bestDay ? fmtMins(bestDay) : '—'}${bestDate ? ' (' + bestDate + ')' : ''}</strong></span>
        <span>Streak: <strong>${streak.current} ngày</strong></span>
        ${compareBadge(cmp)}
      </div>
    </div>`
  };
}

/** Hiện recap 1 lần/tháng (gắn vào renderStats). */
function maybeShowMonthlyRecap() {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const seen = state.recap;
  if (seen && seen.year === y && seen.month === m) return;
  const total = Stats.monthTotal(y, m);
  if (total <= 0) return;                       // chưa có dữ liệu → chưa recap
  // Chỉ recap khi tháng đã đủ 3 ngày (tránh recap sớm giữa tháng)
  if (now.getDate() < 3 && now.getDate() !== 1) return;
  const recap = generateMonthlyRecap(y, m);
  state.recap = { year: y, month: m };
  saveState();
  const host = document.getElementById('monthly-recap');
  if (host) { host.innerHTML = recap.html; host.classList.remove('hidden'); }
  UIFx.notify?.(`Recap tháng ${m + 1}/${y}`,
    `${fmtHoursDec(total)}h học trong ${recap.active} ngày. ${recap.bestDay ? 'Đỉnh: ' + fmtMins(recap.bestDay) : ''}`);
}





/**
 * Renders 4 mini-canvas charts (one per quarter).
 * Each bar = total study minutes in that week.
 */
function renderQuarterCharts() {
  const year = currentQuarterYear != null ? currentQuarterYear : new Date().getFullYear();
  currentQuarterYear = year;

  const lblEl = document.getElementById('stat-quarter-year-label');
  if (lblEl) lblEl.textContent = `Năm ${year}`;

  const prevYearBtn = document.getElementById('btn-prev-qyear');
  const nextYearBtn = document.getElementById('btn-next-qyear');
  if (prevYearBtn) prevYearBtn.disabled = year <= 2020;
  if (nextYearBtn) nextYearBtn.disabled = year >= new Date().getFullYear();

  const pal = getChartPalette();
  const QRANGE = [[0,3],[3,6],[6,9],[9,12]];

  const weekMap = {};
  Object.entries(Stats.daily()).forEach(([day, mins]) => {
    const d = new Date(day + 'T00:00:00');
    if (d.getFullYear() !== year) return;
    const ws = getWeekStart(d);
    const key = formatDateInput(ws);
    weekMap[key] = (weekMap[key] || 0) + mins;
  });

  const curWeekKey = formatDateInput(getWeekStart(new Date()));
  const yearTotal = Stats.yearTotal(year);
  const totalWeeks = Object.keys(weekMap).length;
  const yearCmp = yearTotal === 0 ? null : Stats.compareYearToDate(year, year - 1, new Date(year, 11, 31));

  renderAnalyticsKPIs([
    { label: `Tổng năm ${year}`, value: fmtHoursDec(yearTotal) + 'h', sub: `${totalWeeks} tuần có học`, tone: 'accent' },
    { label: 'TB / tuần học', value: totalWeeks > 0 ? fmtHoursDec(yearTotal / totalWeeks) + 'h' : '—', sub: 'Trung bình các tuần có dữ liệu' },
    { label: `So năm ${year - 1}`, value: yearCmp && yearCmp.pct != null ? `${yearCmp.diff >= 0 ? '+' : '−'}${Math.abs(yearCmp.pct).toFixed(0)}%` : '—', sub: yearCmp ? `Năm trước: ${fmtHoursDec(yearCmp.b)}h` : 'Chưa có dữ liệu', tone: yearCmp && yearCmp.pct != null ? (yearCmp.diff >= 0 ? 'positive' : 'negative') : '' },
    { label: 'Tích lũy', value: fmtHoursDec(Stats.totalAllTime()) + 'h', sub: 'Tổng mọi thời điểm' },
  ]);

  QRANGE.forEach((_, qi) => {
    const canvas = document.getElementById(`quarter-chart-${qi+1}`);
    if (!canvas) return;
    const { weeks: displayWeeks, minutes: data } = Stats.quarterWeeks(year, qi);
    const qTotal = data.reduce((a, b) => a + b, 0);
    const totalEl = document.getElementById(`q${qi+1}-total`);
    if (totalEl) totalEl.textContent = qTotal >= 60 ? `${(qTotal/60).toFixed(1)}h` : `${Math.round(qTotal)}p`;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;
    const H = 120;
    canvas.width = rect.width * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = rect.width;
    ctx.clearRect(0, 0, W, H);

    const maxM = Math.max(60, ...data);
    const pad = { top: 14, right: 4, bottom: 20, left: 30 };
    const cW = W - pad.left - pad.right;
    const cH = H - pad.top - pad.bottom;
    const n = displayWeeks.length;
    const barW = Math.max(4, (cW / n) * 0.58);
    const gap = cW / n;
    const qColor = pal.qColors[qi];

    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    [0, 1, 2].forEach(i => {
      const y = pad.top + (cH / 2) * i;
      ctx.setLineDash(i === 2 ? [] : [2, 3]);
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(W - pad.right, y); ctx.stroke();
      ctx.setLineDash([]);
      const v = Math.round(maxM - (maxM / 2) * i);
      ctx.fillStyle = pal.axis;
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(v >= 60 ? (v/60).toFixed(0)+'h' : v+'p', pad.left - 4, y + 3);
    });

    data.forEach((mins, i) => {
      const barH = mins > 0 ? Math.max(3, (mins / maxM) * cH) : 2;
      const x = pad.left + gap * i + (gap - barW) / 2;
      const y = pad.top + cH - barH;
      const isNow = formatDateInput(displayWeeks[i]) === curWeekKey;

      roundBarPath(ctx, x, y, barW, barH, 3);
      ctx.fillStyle = mins <= 0 ? pal.emptyBar : isNow ? qColor : qColor + 'AA';
      ctx.fill();

      if (i % 3 === 0 || isNow) {
        ctx.fillStyle = isNow ? pal.text : pal.axis;
        ctx.font = (isNow ? '700 ' : '500 ') + '9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`T${i+1}`, x + barW / 2, H - 5);
      }
    });
  });
}

function renderWeeklyChart(hoverIdx = -1) {
  const canvas = document.getElementById('weekly-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0) return;
  const H = 230;
  canvas.width = rect.width * dpr;
  canvas.height = H * dpr;
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = rect.width;

  ctx.clearRect(0, 0, W, H);

  const pal = getChartPalette();
  const monday = getSelectedWeekMonday();
  const todayStr = formatDateInput(new Date());
  const dayLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const fullDayNames = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
  const dayData = Stats.weekArray(monday);
  const activeVals = dayData.filter(m => m > 0);
  const avgMins = activeVals.length ? avg(activeVals) : 0;

  const maxMins = Math.max(60, ...dayData);
  const padding = { top: 28, right: 20, bottom: 38, left: 48 };
  const chartW = W - padding.left - padding.right;
  const chartH = H - padding.top - padding.bottom;
  const gap = chartW / 7;
  const barW = Math.min(48, gap * 0.54);

  // Horizontal dashed gridlines
  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = 1;
  const gridLines = 3;
  for (let i = 0; i <= gridLines; i++) {
    const y = padding.top + (chartH / gridLines) * i;
    ctx.setLineDash(i === gridLines ? [] : [3, 4]);
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(W - padding.right, y);
    ctx.stroke();
    ctx.setLineDash([]);

    const val = Math.round(maxMins - (maxMins / gridLines) * i);
    ctx.fillStyle = pal.axis;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(val >= 60 ? (val / 60).toFixed(1) + 'h' : val + 'p', padding.left - 8, y + 3);
  }

  // Subtle average reference line
  if (avgMins > 0) {
    const avgY = padding.top + chartH - (avgMins / maxMins) * chartH;
    ctx.save();
    ctx.strokeStyle = pal.avgLine;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padding.left, avgY);
    ctx.lineTo(W - padding.right, avgY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = pal.avgLine;
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`TB ${fmtMins(avgMins)}`, W - padding.right, avgY - 4);
    ctx.restore();
  }

  // Bars
  canvas._bars = [];
  dayData.forEach((mins, i) => {
    const slotX = padding.left + gap * i;
    const x = slotX + (gap - barW) / 2;
    const barH = mins > 0 ? Math.max(4, (mins / maxMins) * chartH) : 3;
    const y = padding.top + chartH - barH;
    const dayDate = addDays(monday, i);
    const isToday = formatDateInput(dayDate) === todayStr;
    const isHover = i === hoverIdx;

    roundBarPath(ctx, x, y, barW, barH, 6);
    if (mins <= 0) ctx.fillStyle = isHover ? pal.bar : pal.emptyBar;
    else if (isToday) ctx.fillStyle = isHover ? pal.barActiveHover : pal.barActive;
    else ctx.fillStyle = isHover ? pal.barHover : pal.bar;
    ctx.fill();

    if (mins > 0) {
      ctx.fillStyle = isToday ? pal.labelActive : pal.label;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(mins >= 60 ? fmtHoursDec(mins) + 'h' : Math.round(mins) + 'p', x + barW / 2, y - 8);
    }

    ctx.fillStyle = isToday || isHover ? pal.text : pal.axis;
    ctx.font = (isToday ? '700 ' : '500 ') + '11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(dayLabels[i], x + barW / 2, H - 19);
    ctx.fillStyle = pal.axis;
    ctx.font = '9px "JetBrains Mono", monospace';
    ctx.fillText(`${dayDate.getDate()}/${dayDate.getMonth() + 1}`, x + barW / 2, H - 6);

    canvas._bars.push({
      hitX: slotX, hitW: gap,
      title: `${fullDayNames[i]}, ${dayDate.getDate()}/${dayDate.getMonth() + 1}${isToday ? ' (Hôm nay)' : ''}`,
      value: fmtDurationLong(mins),
    });
  });

  attachChartHover(canvas, hi => renderWeeklyChart(hi));
}

const SUBJECTS = ['Toán', 'Vật lý', 'Hóa học', 'Sinh học', 'Ngôn ngữ', 'Lập trình', 'Tin học', 'Khác'];

function getSubjectTags() {
  const map = {};
  (state.sessions || []).forEach(s => {
    const k = (s.subject || '').trim();
    if (!k) return;
    map[k] = (map[k] || 0) + (s.durationMins || 0);
  });
  return Object.entries(map).sort((a, b) => b[1] - a[1]);
}

/** Đổ danh sách môn gợi ý cho input retro (datalist). */
function renderSubjectOptions() {
  const dl = document.getElementById('subject-options');
  if (!dl) return;
  const known = SUBJECTS.concat(getSubjectTags().map(([k]) => k));
  const uniq = [...new Set(known)];
  dl.innerHTML = uniq.map(k => `<option value="${escapeHtml(k)}">`).join('');
}


// ═══════════════════════════════════════════
// 10. TOASTS & CONFIRM MODAL
// ═══════════════════════════════════════════

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  toast.style.setProperty('--toast-duration', '3.5s');
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3900);
}

let _confirmCallback = null;

function showConfirm(title, message, onConfirm) {
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-message').textContent = message;
  document.getElementById('confirm-modal').classList.remove('hidden');
  _confirmCallback = onConfirm;
}

function hideConfirm() {
  document.getElementById('confirm-modal').classList.add('hidden');
  _confirmCallback = null;
}

// ═══════════════════════════════════════════
// 11. UTILITY
// ═══════════════════════════════════════════

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDateInput(date) {
  // Bù trừ múi giờ địa phương trước khi lấy chuỗi YYYY-MM-DD
  // Tránh lỗi UTC làm lệch ngày so với giờ địa phương
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().split('T')[0];
}

function formatDisplayDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  });
}

// ═══════════════════════════════════════════
// 11b. RESET DATA
// ═══════════════════════════════════════════

function resetData() {
  showConfirm(
    'Xóa toàn bộ dữ liệu?',
    'Thao tác này sẽ xóa vĩnh viễn tất cả dữ liệu — cấp độ, Xu, phiên học, cửa hàng đổi Xu, mục tiêu và nhiệm vụ. Không thể khôi phục.',
    () => {
      showConfirm(
        'Xác nhận lần cuối',
        'Nhấn Xác nhận để xóa sạch toàn bộ tiến trình và bắt đầu lại từ đầu.',
        () => {
          stopTimerLoop();
          const deletedSessions = { ...(state.deletedSessions || {}) };
          const deletedAt = new Date().toISOString();
          state.sessions.forEach(s => { deletedSessions[s.id] = deletedAt; });
          state = createDefaultState();
          state.deletedSessions = deletedSessions;
          state.resetAt = deletedAt;
          state.ledgerBaseline = { coins: 0, totalExp: 0, at: deletedAt };
          state.coinLedger = [{ id: makeLedgerId('reset-coin'), kind: 'set', s: 0, at: deletedAt }];
          state.expLedger = [{ id: makeLedgerId('reset-exp'), kind: 'set', s: 0, at: deletedAt }];
          LiveTracker.persist(null);
          saveState();
          updateHeaderUI();
          renderStats();
          renderGoals();
          renderDailyBets();
          renderTasks();
          renderAchievements();
          renderTradeTab();
          showStudySetup();
          showToast('Đã xóa toàn bộ dữ liệu.', 'info');
        }
      );
    }
  );
}

// ═══════════════════════════════════════════
// 11c. EDIT MODE
// ═══════════════════════════════════════════

function getTodayStudyMins() {
  return Stats.minsAt(new Date());
}

function openEditMode() {
  refreshSharedState();
  // Populate fields
  document.getElementById('edit-coins').value = state.coins;

  // Bet amount
  const hasBet = state.activeBlock && state.activeBlock.betAmount >= 0;
  const betInput = document.getElementById('edit-bet-amount');
  const betHint = document.getElementById('edit-bet-hint');
  const noBet = document.getElementById('edit-no-bet');
  if (hasBet) {
    betInput.value = state.activeBlock.betAmount;
    betInput.disabled = false;
    betHint.classList.remove('hidden');
    noBet.classList.add('hidden');
  } else {
    betInput.value = 0;
    betInput.disabled = true;
    betHint.classList.add('hidden');
    noBet.classList.remove('hidden');
  }

  // Today study mins
  document.getElementById('edit-today-mins').value = getTodayStudyMins();

  document.getElementById('edit-mode-modal').classList.remove('hidden');
}

function closeEditMode() {
  document.getElementById('edit-mode-modal').classList.add('hidden');
}

function saveEditMode() {
  showConfirm(
    'Lưu thay đổi?',
    'Bạn có chắc muốn lưu các thay đổi? Thao tác này sẽ ghi đè lên dữ liệu hiện tại.',
    () => {
      refreshSharedState();
      // ── 1. Coins ──
      const newCoins = parseInt(document.getElementById('edit-coins').value, 10);
      if (!isNaN(newCoins) && newCoins !== state.coins) {
        recordCoinLedger({ setTo: newCoins });
        state.coins = newCoins;
      }

      // ── 2. Active bet ──
      const betInput = document.getElementById('edit-bet-amount');
      if (!betInput.disabled && state.activeBlock) {
        const newBet = parseInt(betInput.value, 10);
        if (!isNaN(newBet) && newBet >= 0) {
          state.activeBlock.betAmount = newBet;
          updateBetActiveDisplay();
        }
      }

      // ── 3. Today study mins ──
      const newTodayMins = parseInt(document.getElementById('edit-today-mins').value, 10);
      if (!isNaN(newTodayMins) && newTodayMins >= 0) {
        const currentTodayMins = getTodayStudyMins();
        const delta = newTodayMins - currentTodayMins;
        if (delta !== 0) {
          const todayStr = formatDateInput(new Date());
          // Try to adjust the last today session
          const todaySessions = state.sessions.filter(s => {
            let mins = 0;
            forEachStudySlice(s, 'day', (date, n) => {
              if (formatDateInput(date) === todayStr) mins += n;
            });
            return mins > 0;
          });
          if (delta > 0) {
            // Add a correction session
            const nowIso = new Date().toISOString();
            state.sessions.push({
              id: Date.now().toString(),
              date: nowIso,
              createdAt: nowIso,
              durationMins: delta,
              notes: '[Điều chỉnh bởi chế độ chỉnh sửa]',
              expEarned: 0,
              coinsEarned: 0,
              type: 'edit-correction'
            });
          } else if (delta < 0) {
            // Remove minutes from last today session(s)
            let toRemove = -delta;
            for (let i = todaySessions.length - 1; i >= 0 && toRemove > 0; i--) {
              const sess = state.sessions.find(s => s.id === todaySessions[i].id);
              if (sess) {
                if (Array.isArray(sess.studySegments)) {
                  const dayStart = new Date(todayStr + 'T00:00:00').getTime();
                  const nextDay = new Date(dayStart); nextDay.setDate(nextDay.getDate() + 1);
                  const dayEnd = nextDay.getTime();
                  const kept = [];
                  sess.studySegments.forEach(({ start, end }) => {
                    const a = Math.max(start, dayStart), b = Math.min(end, dayEnd);
                    const removed = Math.min(toRemove, Math.max(0, b - a) / 60000);
                    if (removed > 0) {
                      const cut = b - removed * 60000;
                      if (cut > start) kept.push({ start, end: cut });
                      if (end > b) kept.push({ start: b, end });
                      sess.durationMins -= removed;
                      toRemove -= removed;
                    } else kept.push({ start, end });
                  });
                  sess.studySegments = kept;
                  sess.updatedAt = new Date().toISOString();
                  if (sess.durationMins <= 0) {
                    state.deletedSessions = state.deletedSessions || {};
                    state.deletedSessions[sess.id] = new Date().toISOString();
                    state.sessions = state.sessions.filter(s => s !== sess);
                  }
                  continue;
                }
                if (sess.durationMins <= toRemove) {
                  toRemove -= sess.durationMins;
                  state.deletedSessions = state.deletedSessions || {};
                  state.deletedSessions[sess.id] = new Date().toISOString();
                  state.sessions = state.sessions.filter(s => s.id !== sess.id);
                } else {
                  sess.durationMins -= toRemove;
                  sess.updatedAt = new Date().toISOString();
                  toRemove = 0;
                }
              }
            }
          }
        }
      }

      Stats.invalidate();
      saveState();
      updateHeaderUI();
      renderStats();
      closeEditMode();
      renderTradeTab();
      showToast('Đã lưu thay đổi.', 'success');
    }
  );
}


// ═══════════════════════════════════════════
// 12. INITIALIZATION & EVENT BINDINGS
// ═══════════════════════════════════════════

function restoreStudyUI() {
  stopTimerLoop();
  document.getElementById('retrospective-modal').classList.add('hidden');
  if (state.timerSession) resumeActiveSession();
  else {
    LiveTracker.persist(null);
    if (state._pendingReward) handlePendingReward();
    else if (state.activeBlock &&
             state.activeBlock.completedMins < state.activeBlock.targetMins) showBreakDone();
    else showStudySetup();
  }
}

function resumeActiveSession() {
  settleElapsedTimer();
  const s = state.timerSession;
  if (!s) {
    if (state._pendingReward) handlePendingReward();
    else if (state.activeBlock) showBreakDone();
    return;
  }

  if (s.type === 'warmup') {
    state.timerSession = null;
    saveState();
    showStudySetup();
    return;
  }

  if (s.type === 'break') {
    showStudyBreak();
    document.getElementById('break-actions').classList.remove('hidden');
    document.getElementById('break-done-actions').classList.add('hidden');
    document.getElementById('break-title').textContent = 'Nghỉ ngơi';
    const sub = document.getElementById('break-subtitle');
    if (sub) sub.textContent = 'Thư giãn mắt và thả lỏng';

    const remaining = getRemainingMs();
    if (remaining <= 0 && !s.isPaused) {
      state.timerSession = null;
      saveState();
      showBreakDone();
      return;
    }

    updateBreakBlockProgress();
    startBreakTimerLoop();
    return;
  }

  const remaining = getRemainingMs();
  if (remaining <= 0 && !s.isPaused) {
    showStudyActive();
    updateBetActiveDisplay();
    updateBlockProgressUI();
    onTimerComplete();
    return;
  }

  showStudyActive();
  updateBetActiveDisplay();
  updateBlockProgressUI();
  startTimerLoop();
}

function handlePendingReward() {
  if (state._pendingReward) {
    const r = state._pendingReward;
    if (!r.betAwarded) {
      if (r.betWinnings > 0) addCoins(r.betWinnings, false);
      r.betAwarded = true;
      saveState();
    }
    document.getElementById('session-results').innerHTML = `
      <div class="result-row">
        <span class="result-label">Tổng thời gian</span>
        <span class="result-value">${r.totalMins} phút (${r.totalChunks} phiên)</span>
      </div>
      ${r.betWinnings > 0 ? `
      <div class="result-row">
        <span class="result-label">Thắng cược</span>
        <span class="result-value positive">+${r.betWinnings} Xu</span>
      </div>` : `
      <div class="result-row">
        <span class="result-label">Trạng thái</span>
        <span class="result-value positive">Hoàn thành</span>
      </div>`}
    `;
    document.getElementById('retrospective-modal').classList.remove('hidden');
    showStudyActive();
    if (state.activeBlock) updateBlockProgressUI();
  }
}

function updateMaxBetInfo() {
  const mins = parseInt(document.getElementById('session-target-total').value, 10) || 25;
  const maxBet = getMaxBet(mins);
  document.getElementById('max-bet-info').textContent = `Tối đa: ${maxBet} Xu`;

  const betInput = document.getElementById('bet-amount');
  if (parseInt(betInput.value, 10) > maxBet) {
    betInput.value = maxBet;
  }
}

function updateSessionInfoBox() {
  const targetMins = parseInt(document.getElementById('session-target-total').value, 10) || 25;
  const chunkMins = parseInt(document.getElementById('session-chunk').value, 10) || 25;
  const totalChunks = Math.ceil(targetMins / chunkMins);
  document.getElementById('chunk-count').textContent = totalChunks;
  document.getElementById('chunk-duration-display').textContent = chunkMins;
}

function updateDailyInfo() {
  const paymentType = document.getElementById('goal-payment-type').value;
  const dailyDiv = document.getElementById('daily-info');
  if (paymentType === 'daily') {
    dailyDiv.classList.remove('hidden');
    const startDate = document.getElementById('goal-start').value;
    const endDate = document.getElementById('goal-end').value;
    const stake = parseInt(document.getElementById('goal-stake').value, 10) || 0;
    if (startDate && endDate && new Date(endDate) > new Date(startDate)) {
      const totalDays = getTotalDays(startDate, endDate);
      const daily = Math.ceil(stake / totalDays);
      document.getElementById('daily-stake-preview').textContent =
        `Xu mỗi ngày: ${daily} Xu (${totalDays} ngày)`;
    }
  } else {
    dailyDiv.classList.add('hidden');
  }
}

function init() {
  ThemeManager.init();
  SoundEngine.init();
  loadState();
  initTimerTicks();
  updateHeaderUI();

  // ── Tab buttons ──
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      SoundEngine.click();
      switchTab(btn.dataset.tab);
    });
  });

  // ── Study tab ──
  document.getElementById('btn-start-session').addEventListener('click', startMainSession);
  document.getElementById('btn-pause').addEventListener('click', pauseSession);
  document.getElementById('btn-quit').addEventListener('click', quitSession);
  document.getElementById('btn-quit-break').addEventListener('click', quitSession);
  document.getElementById('btn-skip-break').addEventListener('click', skipBreak);
  document.getElementById('btn-start-next-chunk').addEventListener('click', () => {
    startNextChunk();
  });
  document.getElementById('btn-save-retro').addEventListener('click', saveRetrospective);

  // ── Trade Xu tab ──
  document.getElementById('btn-new-trade-item').addEventListener('click', () => openTradeModal(null));
  document.getElementById('btn-cancel-trade').addEventListener('click', closeTradeModal);
  document.getElementById('btn-save-trade').addEventListener('click', saveTradeItem);
  document.getElementById('trade-modal').addEventListener('click', e => {
    if (e.target === document.getElementById('trade-modal')) closeTradeModal();
  });
  document.querySelectorAll('#trade-filters .filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTradeCategory = btn.dataset.category || 'all';
      SoundEngine.click();
      renderTradeTab();
    });
  });

  // ── Loan (Vay Xu) ──
  document.getElementById('btn-open-loan-modal').addEventListener('click', openLoanModal);
  document.getElementById('btn-cancel-loan').addEventListener('click', closeLoanModal);
  document.getElementById('btn-confirm-loan').addEventListener('click', createLoan);
  document.getElementById('loan-amount').addEventListener('input', updateLoanPreview);
  document.getElementById('loan-modal').addEventListener('click', e => {
    if (e.target === document.getElementById('loan-modal')) closeLoanModal();
  });
  document.querySelectorAll('#loan-presets .preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = parseInt(btn.dataset.loan, 10) || 10;
      document.getElementById('loan-amount').value = String(Math.min(val, getLoanLimitLeft()));
      updateLoanPreview();
    });
  });
  document.getElementById('btn-cancel-repay').addEventListener('click', closeRepayModal);
  document.getElementById('btn-confirm-repay').addEventListener('click', confirmRepayFromModal);
  document.getElementById('repay-modal').addEventListener('click', e => {
    if (e.target === document.getElementById('repay-modal')) closeRepayModal();
  });
  document.getElementById('btn-repay-half').addEventListener('click', () => {
    const loan = (state.loans || []).find(l => l.id === document.getElementById('repay-loan-id').value);
    if (!loan) return;
    document.getElementById('repay-amount').value = String(Math.max(1, Math.ceil(getLoanRemainingDue(loan) / 2)));
  });
  document.getElementById('btn-repay-all').addEventListener('click', () => {
    const loan = (state.loans || []).find(l => l.id === document.getElementById('repay-loan-id').value);
    if (!loan) return;
    document.getElementById('repay-amount').value = String(getLoanRemainingDue(loan));
  });

  // Duration presets — apply to total target time
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('session-target-total').value = btn.dataset.mins;
      document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      updateMaxBetInfo();
      updateSessionInfoBox();
    });
  });

  document.getElementById('session-target-total').addEventListener('input', () => {
    updateMaxBetInfo();
    updateSessionInfoBox();
  });
  document.getElementById('session-chunk').addEventListener('input', updateSessionInfoBox);

  // ── Goals tab ──
  document.getElementById('btn-new-goal').addEventListener('click', openGoalModal);
  document.getElementById('btn-cancel-goal').addEventListener('click', closeGoalModal);
  document.getElementById('btn-create-goal').addEventListener('click', createGoal);
  document.getElementById('goal-payment-type').addEventListener('change', updateDailyInfo);
  document.getElementById('goal-start').addEventListener('change', updateDailyInfo);
  document.getElementById('goal-end').addEventListener('change', updateDailyInfo);
  document.getElementById('goal-stake').addEventListener('input', updateDailyInfo);

  // ── Daily Bet ──
  document.getElementById('btn-new-daily-bet').addEventListener('click', openDailyBetModal);
  document.getElementById('btn-cancel-daily-bet').addEventListener('click', closeDailyBetModal);
  document.getElementById('btn-create-daily-bet').addEventListener('click', createDailyBet);
  document.getElementById('daily-bet-modal').addEventListener('click', e => {
    if (e.target === document.getElementById('daily-bet-modal')) closeDailyBetModal();
  });
  ['daily-bet-target-hrs','daily-bet-stake','daily-bet-win-mult','daily-bet-loss-mult','daily-bet-payment-type']
    .forEach(id => document.getElementById(id).addEventListener('input', updateDailyBetPreview));
  document.getElementById('daily-bet-payment-type').addEventListener('change', updateDailyBetPreview);

  // ── Confirm modal ──
  document.getElementById('confirm-cancel').addEventListener('click', hideConfirm);
  document.getElementById('confirm-ok').addEventListener('click', () => {
    const cb = _confirmCallback;
    hideConfirm();       // ← đóng modal & clear callback TRƯỚC
    if (cb) cb(true);     // ← truyền `true` (Promise-wrapped confirm cần giá trị để resolve)
  });

  // Close modals on overlay click
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        if (overlay.id === 'goal-modal') closeGoalModal();
        if (overlay.id === 'confirm-modal') hideConfirm();
      }
    });
  });

  // ── Initial renders (read-only; chờ pull Gist xong mới chạy settlement/timer để không đè state mới) ──
  renderStats();
  renderTradeTab();
  renderSubjectOptions();
  maybeShowMonthlyRecap();
  updateMaxBetInfo();
  updateSessionInfoBox();
  if (typeof UIFx !== 'undefined') {
    const btn = document.getElementById('btn-notify-toggle');
    if (btn && localStorage.getItem('momentum_notify_enabled') === 'true') {
      btn.textContent = 'Bật';
    }
  }
  renderDailyBets();
  renderTasks();

  let _runtimeStarted = false;
  function startRuntimeAfterSync() {
    if (_runtimeStarted) return;
    _runtimeStarted = true;

    if (state.timerSession) {
      resumeActiveSession();
    } else if (state._pendingReward) {
      handlePendingReward();
    } else if (state.activeBlock && state.activeBlock.completedMins < state.activeBlock.targetMins) {
      if (!checkSessionTimeLimit()) showBreakDone();
    } else {
      if (state.activeBlock) state.activeBlock = null;
      showStudySetup();
    }

    settleElapsedTimer();
    checkDailyBets();
    checkExpiredTasks();
    renderDailyBets();
    renderTasks();
    renderGoals();
    renderStats();
    updateHeaderUI();
    if (typeof renderTradeTab === 'function') renderTradeTab();

    // ── Periodic refresh (bỏ qua tick trong lúc đang sync Gist để tránh race condition) ──
    setInterval(() => {
      if (typeof GistSync !== 'undefined' && GistSync.isSyncing()) return;
      settleElapsedTimer();
      updateSessionLimitUI();
      UIFx.onSecond();
    }, 1000);
    setInterval(() => {
      if (typeof GistSync !== 'undefined' && GistSync.isSyncing()) return;
      checkDailyBets();
    }, 60000);
    setInterval(() => {
      if (typeof GistSync !== 'undefined' && GistSync.isSyncing()) return;
      checkExpiredTasks();
    }, 30000);
  }

  // ── Handle resize for chart ──
  window.addEventListener('resize', () => {
    renderStats();
  });

  // ── Visibility change: pull latest from Gist FIRST before settling bets/tasks ──
  document.addEventListener('visibilitychange', async () => {
    if (!document.hidden) {
      if (GistSync.isConfigured()) {
        await GistSync.syncFromRemote({ silent: true });
      }
      settleElapsedTimer();
      if (state.timerSession) {
        const remaining = getRemainingMs();
        if (remaining <= 0 && !state.timerSession.isPaused) {
          onTimerComplete();
        } else {
          updateTimerDisplay();
          if (!timerRAF && state.timerSession.type !== 'break') startTimerLoop();
          if (!breakRAF && state.timerSession.type === 'break') startBreakTimerLoop();
        }
      }
      checkExpiredTasks();
      checkDailyBets();
      if ((state.tasks || []).some(t => t.status === 'active')) {
        startTaskCountdownInterval();
      }
    }
  });

  // ── Save state before unload ──
  window.addEventListener('beforeunload', () => {
    refreshSharedState();
    // Closing an unchanged tab must not make its old data look newer than the cloud.
    try { persistLocalState(); } catch {}
  });
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    if (!refreshSharedState()) return;
    restoreStudyUI();
    updateHeaderUI();
    renderStats();
  });
  window.addEventListener('online', () => {
    if (GistSync.isConfigured()) GistSync.syncFromRemote({ silent: true });
  });

  // ── Settings tab buttons ──
  document.getElementById('btn-create-gist').addEventListener('click', () => GistSync.createNewGist());
  document.getElementById('btn-save-gist-settings').addEventListener('click', () => GistSync.saveSettingsAndSync());
  document.getElementById('btn-sync-now').addEventListener('click', async () => {
    await GistSync.syncFromRemote();
  });
  document.getElementById('btn-push-now').addEventListener('click', async () => {
    await GistSync.pushNow();
  });
  document.getElementById('btn-refresh-backups').addEventListener('click', async () => {
    const { token, gistId } = GistSync.getSettings();
    if (!token || !gistId) { showToast('Chưa cấu hình Gist.', 'warning'); return; }
    showToast('Đang tải danh sách bản sao lưu…', 'info');
    await GistSync.renderBackupList();
  });

  document.getElementById('btn-toggle-token').addEventListener('click', () => {
    const inp = document.getElementById('gist-token-input');
    const btn = document.getElementById('btn-toggle-token');
    if (inp.type === 'password') { inp.type = 'text'; btn.textContent = 'Ẩn'; }
    else { inp.type = 'password'; btn.textContent = 'Hiện'; }
  });

  // ── Task tab ──
  document.getElementById('btn-new-task').addEventListener('click', openTaskModal);
  document.getElementById('btn-cancel-task').addEventListener('click', closeTaskModal);
  document.getElementById('btn-create-task').addEventListener('click', createTask);
  document.getElementById('task-modal').addEventListener('click', e => {
    if (e.target === document.getElementById('task-modal')) closeTaskModal();
  });
  ['task-reward','task-penalty'].forEach(id =>
    document.getElementById(id).addEventListener('input', updateTaskPreview)
  );

  // ── Clear data buttons ──
  document.getElementById('btn-clear-sessions').addEventListener('click', clearSessions);
  document.getElementById('btn-clear-trade-history').addEventListener('click', clearTradeHistory);
  document.getElementById('btn-clear-daily-bets').addEventListener('click', clearDailyBets);
  document.getElementById('btn-clear-tasks-done').addEventListener('click', clearFinishedTasks);
  document.getElementById('btn-clear-goals').addEventListener('click', clearGoals);

  // ── Achievement / Bằng khen ──
  document.getElementById('btn-new-achievement').addEventListener('click', openAchievementModal);
  document.getElementById('btn-cancel-achievement').addEventListener('click', closeAchievementModal);
  document.getElementById('btn-create-achievement').addEventListener('click', createAchievement);
  document.getElementById('achievement-modal').addEventListener('click', e => {
    if (e.target === document.getElementById('achievement-modal')) closeAchievementModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeAchievementModal();
      closeAchievementViewDirect();
    }
  });

  // ── Stat mode toggle ──
  document.querySelectorAll('.stat-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => switchStatMode(btn.dataset.mode));
  });

  // ── Week navigation listeners ──
  const prevWBtn = document.getElementById('btn-prev-week');
  if (prevWBtn) prevWBtn.addEventListener('click', prevWeek);

  const nextWBtn = document.getElementById('btn-next-week');
  if (nextWBtn) nextWBtn.addEventListener('click', nextWeek);

  const wSelect = document.getElementById('stat-week-select');
  if (wSelect) wSelect.addEventListener('change', onWeekSelectChange);

  const qSelect = document.getElementById('stat-quarter-select');
  if (qSelect) qSelect.addEventListener('change', onQuarterSelectChange);

  const curWBtn = document.getElementById('btn-current-week');
  if (curWBtn) curWBtn.addEventListener('click', resetToCurrentWeek);

  [1, 2, 3, 4].forEach(qi => {
    const qp = document.getElementById(`qpanel-${qi}`);
    if (qp) qp.addEventListener('click', () => jumpToQuarterWeeks(qi - 1));
  });

  const prevQY = document.getElementById('btn-prev-qyear');
  if (prevQY) prevQY.addEventListener('click', () => shiftQuarterYear(-1));
  const nextQY = document.getElementById('btn-next-qyear');
  if (nextQY) nextQY.addEventListener('click', () => shiftQuarterYear(1));

  // Expose global helpers
  window.jumpToQuarterWeeks = jumpToQuarterWeeks;
  window.prevWeek = prevWeek;
  window.nextWeek = nextWeek;
  window.resetToCurrentWeek = resetToCurrentWeek;
  window.openTradeModal = openTradeModal;
  window.deleteTradeItem = deleteTradeItem;
  window.redeemTradeItem = redeemTradeItem;
  window.quickAddTradeStarter = quickAddTradeStarter;
  window.toggleTradeHistoryUsed = toggleTradeHistoryUsed;
  window.deleteTradeHistoryItem = deleteTradeHistoryItem;
  window.openRepayModal = openRepayModal;
  window.quickRepayAll = quickRepayAll;

  // ── Reset Data ──
  document.getElementById('btn-reset-data').addEventListener('click', resetData);

  // ── Edit Mode ──
  document.getElementById('btn-open-edit-mode').addEventListener('click', openEditMode);
  document.getElementById('edit-cancel').addEventListener('click', closeEditMode);
  document.getElementById('edit-save').addEventListener('click', saveEditMode);
  document.getElementById('edit-mode-modal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('edit-mode-modal')) closeEditMode();
  });

  // ── Sound Settings ──
  const soundToggleBtn = document.getElementById('sound-toggle-btn');
  const soundSlider = document.getElementById('sound-volume-slider');
  const soundPct = document.getElementById('sound-volume-pct');
  const testSoundBtn = document.getElementById('btn-test-sound');

  if (soundToggleBtn) {
    // Init slider value from saved prefs
    if (soundSlider) {
      soundSlider.value = SoundEngine.getVolume();
      soundPct.textContent = Math.round(SoundEngine.getVolume() * 100) + '%';
    }
    SoundEngine.updateSoundUI();

    soundToggleBtn.addEventListener('click', () => {
      SoundEngine.setEnabled(!SoundEngine.isEnabled());
      if (SoundEngine.isEnabled()) SoundEngine.notify();
    });

    if (soundSlider) {
      soundSlider.addEventListener('input', () => {
        const val = parseFloat(soundSlider.value);
        SoundEngine.setVolume(val);
        soundPct.textContent = Math.round(val * 100) + '%';
      });
      soundSlider.addEventListener('change', () => {
        SoundEngine.coinEarned(); // Preview sound on release
      });
    }
  }

  if (testSoundBtn) {
    testSoundBtn.addEventListener('click', () => {
      SoundEngine.victory();
    });
  }

  // ── Initial Gist pull on startup — run auto-settlements & timer ONLY AFTER pulling latest cloud state ──
  if (GistSync.isConfigured()) {
    const syncTimeout = setTimeout(startRuntimeAfterSync, 6000);
    GistSync.syncFromRemote({ silent: true }).finally(() => {
      clearTimeout(syncTimeout);
      startRuntimeAfterSync();
    });
  } else {
    GistSync.syncFromRemote({ silent: true }).finally(startRuntimeAfterSync);
  }
}

// Start the app
document.addEventListener('DOMContentLoaded', init);
