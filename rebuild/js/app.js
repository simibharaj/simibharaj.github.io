/*
  app.js
  Screens, the guided session, sound, and saved progress.
  Everything renders from the data in exercises.js and programs.js.
*/
(function () {
  'use strict';

  var RIG = window.RIG, EX = window.EXERCISES, FIG = window.FIGURES;
  var PROG = window.PROGRAMS, SRC = window.SOURCES, ORDER = window.PROGRAM_ORDER;

  var KEY = 'rebuild.v1';
  var READY = 3;                          // seconds of countdown before each set
  var SWITCH = 6;                         // seconds to change legs
  var CAMERA = [24, 6, 352, 258];         // one camera for every move, so the floor never jumps
  var app = document.getElementById('app');
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- saved state (this browser only) ---------- */
  function fresh() {
    return { sound: false, accent: 'pink', fig: 'line', level: 'l1', dose: 'full', gear: 'body', day: 'A', last: '', loads: {}, log: [] };
  }
  var mem = fresh();
  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) mem = Object.assign(fresh(), JSON.parse(raw)); } catch (e) { /* private mode: run without saving */ }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* same */ } }
  function paint() { var r = document.documentElement; r.dataset.accent = mem.accent; r.dataset.fig = mem.fig; }

  /* ---------- helpers ---------- */
  function $(sel, el) { return (el || document).querySelector(sel); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function setText(id, v) { var e = document.getElementById(id); if (e && e.textContent !== String(v)) e.textContent = v; }

  /* ---------- motion ---------- */
  function ease(x) {
    if (reduced) return x < 0.5 ? 0 : 1;                  // reduced motion: show start and end, skip the glide
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }
  function cycleLen(ex) { return ex.cycle.reduce(function (a, c) { return a + c.s; }, 0); }

  /* Where is the figure, t seconds into its looping rep? */
  function poseAt(ex, t) {
    var kf = RIG.normalise(ex).kf, c = ex.cycle, L = cycleLen(ex), u = ((t % L) + L) % L, frac = u / L;
    var from = c[c.length - 1].to;
    for (var i = 0; i < c.length; i++) {
      if (u < c[i].s || i === c.length - 1) {
        var spec = from === c[i].to ? kf[from] : RIG.mix(kf[from], kf[c[i].to], ease(clamp(u / c[i].s)));
        return { spec: spec, say: c[i].say, part: i, frac: frac, held: from === c[i].to && c[i].to !== c[c.length - 1].to };
      }
      u -= c[i].s; from = c[i].to;
    }
  }
  function breathing(ex, spec, t) {
    if (!ex.breathe) return spec;
    var o = Object.assign({}, spec);
    o.breath = 0.1 + 0.8 * (0.5 - 0.5 * Math.cos(t * 2 * Math.PI / 5));
    return o;
  }

  /* ---------- plans ---------- */
  function variant(id) { return id === 'knee' ? mem.level : id === 'glutes' ? mem.gear + '-' + mem.day : 'daily'; }
  function weights(id) { return id === 'glutes' && mem.gear === 'weights'; }
  function plan(id) {
    var p = PROG[id];
    return p.plans[variant(id)].map(function (it) {
      var o = Object.assign({ rest: p.rest }, it);
      if (id === 'knee' && mem.dose === 'light') {
        if (o.reps) o.reps = Math.max(4, Math.round(o.reps * 0.7));
        if (o.hold) o.hold = Math.max(10, Math.round(o.hold * 0.7));
      }
      return o;
    });
  }
  function doseText(it) {
    var per = it.hold ? it.hold + ' sec' : it.reps + (EX[it.ex].mode === 'breaths' ? ' breaths' : it.sets > 1 ? '' : ' reps');
    return (it.sets > 1 ? it.sets + ' × ' : '') + per;
  }
  /* the second line of a dose: hold length and "each leg" */
  function doseSmall(it, open, close) {
    var bits = [];
    if (EX[it.ex].holdNote) bits.push(EX[it.ex].holdNote);
    if (it.each) bits.push('each leg');
    return bits.length ? open + bits.join(', ') + close : '';
  }
  function minutes(list) {
    var s = 0;
    list.forEach(function (it) {
      var work = it.hold ? it.hold : it.reps * cycleLen(EX[it.ex]), sides = it.each ? 2 : 1;
      s += 15 + it.sets * sides * (READY + work) + (it.sets - 1) * it.rest + (it.each ? it.sets * SWITCH : 0);
    });
    return Math.round(s / 60);
  }
  /* The stage camera frames each move as large as it can, and holds still for the whole move. */
  var cams = {};
  function camera(ex, ratio) {
    if (!ex || !ex.id) return CAMERA;
    ratio = ratio || CAMERA[2] / CAMERA[3];               // width / height of the box the figure is drawn in
    var key = ex.id + '@' + ratio.toFixed(2);
    if (!cams[key]) {
      var b = RIG.bounds(ex, ratio, 14), minW = CAMERA[2] / 1.7;
      if (b[2] < minW) b = [b[0] + b[2] / 2 - minW / 2, b[1] + b[3] - minW / ratio, minW, minW / ratio];
      cams[key] = b;
    }
    return cams[key];
  }
  /* the session stage changes shape with the screen, so the camera is fitted to the shape it has right now */
  function stageRatio() {
    var r = els.stage ? els.stage.getBoundingClientRect() : null;
    return r && r.height > 60 ? Math.max(0.8, Math.min(2.6, r.width / r.height)) : CAMERA[2] / CAMERA[3];
  }

  function thumb(ex, progId) {
    var kf = RIG.normalise(ex).kf;
    return RIG.svg(ex, kf[1] || kf[0], { ghost: kf[1] ? kf[0] : null, box: RIG.bounds(ex, 4 / 3), weights: weights(progId), label: ex.name + ' diagram' });
  }

  /* ---------- screens ---------- */
  function header() {
    return '<header class="top"><a class="brand" href="#"><i class="dot"></i>rebuild</a>' +
      '<nav><button class="link" data-act="look">look</button><button class="link" data-act="sources">sources</button></nav></header>';
  }

  /* android offers an install prompt. hold it and show our own button, so the app lands on the home screen in one tap */
  var installEvt = null;
  function installBar() {
    if (!installEvt || mem.noInstall) return '';
    return '<div class="install"><span>keep rebuild on your home screen. it works offline.</span>' +
      '<span><button class="btn sm" data-act="install">install</button><button class="link" data-act="no-install">not now</button></span></div>';
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); installEvt = e;
    if (!S || !inSession()) render();
  });
  window.addEventListener('appinstalled', function () { installEvt = null; if (!S || !inSession()) render(); });

  /* home: a standing figure with the three goals pinned to the body */
  var PINS = { ribs: { at: [211, 118], y: 86 }, glutes: { at: [210, 152], y: 157 }, knee: { at: [211.4, 198], y: 228 } };

  function viewHome() {
    var k = RIG.normalise(FIG.map).kf[0], marks = '', goals = '';
    ORDER.forEach(function (id) {
      var p = PINS[id], a = p.at;
      marks += '<path class="lead" d="M' + a[0] + ' ' + a[1] + 'L' + (a[0] + 18) + ' ' + p.y + 'L271 ' + p.y + '"/>' +
        '<circle class="pin-ring" cx="' + a[0] + '" cy="' + a[1] + '" r="7"/><circle class="pin" cx="' + a[0] + '" cy="' + a[1] + '" r="3.3"/>';
      goals += '<a class="goal" href="#' + id + '" style="top:calc(' + ((p.y - 48) * 1.381).toFixed(1) + 'px * var(--k))"><b>' + PROG[id].name + '</b><span>' + PROG[id].meta + '</span></a>';
    });
    var again = PROG[mem.last] ? '<a class="btn again" href="#' + mem.last + '"><i class="dot"></i>continue ' + PROG[mem.last].name + '</a>' : '';
    return '<div class="wrap">' + header() + installBar() + '<main class="home">' +
      '<section class="hero"><h1>what are you working on?</h1><p>pick a goal and follow the figure. it counts the reps and the rest for you.</p>' + again + '</section>' +
      '<section class="map" aria-label="goals"><svg viewBox="150 48 121 210" role="img" aria-label="standing figure with ribs, glutes and knee marked">' +
      RIG.inner(FIG.map, k, { floor: false }) + marks + '</svg>' + goals + '</section>' + week() + '</main>' +
      '<footer class="foot"><a class="link" href="#library">all ' + Object.keys(EX).length + ' moves</a>' +
      '<button class="link" data-act="sources">sources and safety</button></footer></div>';
  }

  function week() {
    var now = new Date(), mon = new Date(now), names = ['m', 't', 'w', 't', 'f', 's', 's'], today = ymd(now), count = 0, li = '';
    mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    for (var i = 0; i < 7; i++) {
      var d = new Date(mon); d.setDate(mon.getDate() + i);
      var key = ymd(d), n = mem.log.filter(function (l) { return l.d === key; }).length;
      count += n;
      li += '<li class="' + (n ? 'done ' : '') + (key === today ? 'today' : '') + '"><i></i>' + names[i] + '</li>';
    }
    var text = count ? count + (count === 1 ? ' session this week' : ' sessions this week') : 'no sessions yet this week';
    return '<section class="week"><p>' + text + '</p><ol class="days" aria-hidden="true">' + li + '</ol></section>';
  }
  function weekCount() {
    var now = new Date(), mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    var from = ymd(mon);
    return mem.log.filter(function (l) { return l.d >= from; }).length;
  }

  function pick(label, key, options, hint) {
    var sel = options.filter(function (o) { return o.id === mem[key]; })[0] || options[0];
    return '<div class="pick"><span class="label">' + label + '</span><div class="seg" role="group" aria-label="' + label + '">' +
      options.map(function (o) {
        return '<button data-act="set" data-key="' + key + '" data-val="' + o.id + '" aria-pressed="' + (o.id === sel.id) + '">' + o.name + '</button>';
      }).join('') + '</div>' + (sel.note || hint ? '<span class="hint">' + (sel.note || hint) + '</span>' : '') + '</div>';
  }
  function note(label, text) { return '<p class="note"><span class="label">' + label + '</span>' + text + '</p>'; }

  function evidence(p) {
    var words = ['', 'thin', 'moderate', 'strong'];
    return '<div class="evi"><span class="evi-dots" aria-hidden="true">' +
      [1, 2, 3].map(function (i) { return '<i class="' + (i <= p.evidence ? 'on' : '') + '"></i>'; }).join('') +
      '</span><span>evidence: ' + words[p.evidence] + '</span><button class="link" data-act="sources">sources</button></div>' +
      '<p class="mute" style="font-size:15px;max-width:54ch;margin-top:2px">' + p.evidenceNote + '</p>';
  }

  /* two standing figures for the rib track */
  function stackFigure() {
    var one = function (key, cap, sub) {
      var ex = FIG.stack[key], k = RIG.normalise(ex).kf[0];
      return '<figure><svg viewBox="-54 46 108 212" role="img" aria-label="' + cap + ' rib position">' + RIG.inner(ex, k, {}) +
        '</svg><figcaption>' + cap + '<span>' + sub + '</span></figcaption></figure>';
    };
    return '<div class="stack">' + one('flared', 'flared', 'ribs tip up, lower back arches') + one('stacked', 'stacked', 'ribs sit over the pelvis') + '</div>';
  }

  function viewProgram(id) {
    var p = PROG[id], list = plan(id), rows = '', picks = '', notes = '', resume = '';
    list.forEach(function (it, i) {
      var ex = EX[it.ex];
      rows += '<li><button class="move" data-act="move" data-ex="' + it.ex + '" data-prog="' + id + '">' +
        '<span class="ix num">' + (i + 1) + '</span>' + thumb(ex, id) +
        '<span><span class="nm">' + ex.name + '</span><span class="mu">' + ex.muscles + '</span></span>' +
        '<span class="dose num">' + doseText(it) + doseSmall(it, '<small>', '</small>') + '</span></button></li>';
    });
    if (p.choice) picks += pick(p.choice.label, p.choice.key, p.choice.options);
    if (p.days) picks += pick('session', 'day', p.days.map(function (d) { return { id: d, name: d.toLowerCase() }; }), 'the app switches to the other one after each session.');
    if (id === 'knee') {
      picks += pick('volume', 'dose', [{ id: 'full', name: 'full', note: 'the standard reps.' },
        { id: 'light', name: 'lighter day', note: 'about a third fewer reps. use it when soreness lasted past 2 hours.' }]);
    }
    if (p.rule) notes += note(id === 'knee' ? 'the rule' : 'also', p.rule);
    if (p.first) notes += note('check first', p.first);
    if (S && S.prog === id && !S.done) {
      var at = step().item === undefined ? 1 : step().item + 1;
      resume = '<div class="resume"><span>session paused at move ' + at + ' of ' + S.items.length + '</span>' +
        '<span><button class="btn sm" data-act="resume">resume</button> &nbsp;<button class="link" data-act="discard">end it</button></span></div>';
    }
    return '<div class="wrap has-cta">' + header() + installBar() + '<main class="prog"><a class="link back" href="#">all goals</a><div class="prog-grid">' +
      '<section class="p-head"><h1>' + p.name + '</h1><p class="lede">' + p.line + '</p>' + evidence(p) + '</section>' +
      '<section class="p-plan">' + resume + picks + '<div class="plan-head"><h2>' + (id === 'ribs' ? 'the daily session' : 'this session') + '</h2>' +
      '<span class="mute num" style="font-size:15px">about ' + minutes(list) + ' min</span></div>' +
      '<ol class="moves">' + rows + '</ol><p class="sched">' + p.schedule + '</p>' +
      '<div class="cta"><button class="btn wide" data-act="start" data-prog="' + id + '"><i class="dot"></i>start session</button></div></section>' +
      '<section class="p-about"><h2>how it works</h2><div class="about">' + p.about.map(function (t) { return '<p>' + t + '</p>'; }).join('') + '</div>' +
      (id === 'ribs' ? stackFigure() : '') + '<div class="notes">' + notes + '</div></section>' +
      '</div></main></div>';
  }

  function viewLibrary() {
    var cells = Object.keys(EX).map(function (id) {
      return '<button data-act="move" data-ex="' + id + '">' + thumb(EX[id]) + EX[id].name + '</button>';
    }).join('');
    return '<div class="wrap">' + header() + '<main class="prog"><a class="link back" href="#">all goals</a><h1>all moves</h1>' +
      '<p class="lede">tap a move to watch it and read the cues.</p><div class="lib">' + cells + '</div></main></div>';
  }

  /* ---------- sheets ---------- */
  var sheet = null;
  function openSheet(html, after) {
    closeSheet();
    var v = document.createElement('div');
    v.className = 'veil';
    v.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(v);
    sheet = { el: v };
    if (after) after(v);
    var x = $('.x', v); if (x) x.focus();
  }
  function closeSheet() { if (sheet) { sheet.el.remove(); sheet = null; } }
  var X = '<button class="x" data-act="close" aria-label="close">×</button>';
  function stageTag(label, ex) { return '<div class="stage"><svg viewBox="' + camera(ex).join(' ') + '" role="img" aria-label="' + label + '"></svg></div>'; }

  function sheetMove(exId, progId) {
    var ex = EX[exId];
    openSheet('<div class="sheet-top"><div><h2>' + ex.name + '</h2><p class="mute">' + ex.muscles + (ex.gear ? '. needs: ' + ex.gear : '') + '</p></div>' + X + '</div>' +
      stageTag(ex.name + ' animation', ex) + '<p>' + ex.setup + '</p>' +
      '<ol class="steps">' + ex.cues.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ol>' + note('watch for', ex.watch),
      function (v) { sheet.ex = ex; sheet.svg = $('svg', v); sheet.t = 0; sheet.w = weights(progId); });
  }

  function sheetSources() {
    var html = '<div class="sheet-top"><h2>sources and safety</h2>' + X + '</div>' +
      '<p>this is general exercise guidance. it is not medical care and it does not know your history. if something hurts, stop and ask a doctor or physical therapist.</p>';
    ['knee', 'glutes', 'ribs'].forEach(function (id) {
      html += '<h3>' + PROG[id].name + '</h3><ul class="src">' + PROG[id].sources.map(function (key) {
        var s = SRC[key];
        return '<li><a href="' + s.url + '" target="_blank" rel="noopener">' + esc(s.title) + '</a><small>' + esc(s.by) + '</small><small>used for: ' + esc(s.used) + '</small></li>';
      }).join('') + '</ul>';
    });
    openSheet(html);
  }

  function sheetLook() {
    var colors = [['pink', '#f0468f'], ['blush', '#f58db9'], ['berry', '#c2185b'], ['graphite', '#3b3b40']];
    var seg = function (key, opts) {
      return '<div class="seg">' + opts.map(function (o) {
        return '<button data-act="look-set" data-key="' + key + '" data-val="' + o[0] + '" aria-pressed="' + (String(mem[key]) === o[0]) + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    };
    openSheet('<div class="sheet-top"><h2>look and sound</h2>' + X + '</div>' + stageTag('preview', EX.hip_thrust) +
      '<h3>accent</h3><div class="swatches">' + colors.map(function (c) {
        return '<button data-act="look-set" data-key="accent" data-val="' + c[0] + '" aria-pressed="' + (mem.accent === c[0]) + '" aria-label="' + c[0] + '"><i style="background:' + c[1] + '"></i></button>';
      }).join('') + '</div>' +
      '<h3>figure</h3>' + seg('fig', [['line', 'line'], ['solid', 'solid']]) +
      '<h3>sound</h3><div class="row"><p class="mute" style="max-width:34ch;font-size:15px">counts reps out loud and beeps before each set, so your eyes can leave the screen.</p>' +
      seg('sound', [['true', 'on'], ['false', 'off']]) + '</div>',
      function (v) { sheet.ex = EX.hip_thrust; sheet.svg = $('svg', v); sheet.t = 0; sheet.look = true; });
  }

  /* ---------- sound ---------- */
  var actx = null;
  function beep(freq, dur) {
    if (!mem.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime, d = dur || 0.13;
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.2, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + d + 0.03);
    } catch (e) { /* no audio here */ }
  }
  function speak(text) {
    if (!mem.sound || !('speechSynthesis' in window)) return;
    try {
      var ss = window.speechSynthesis;
      if (ss.speaking || ss.pending) ss.cancel();        // some android phones drop the next word after a cancel, so only cut in when talking
      var u = new SpeechSynthesisUtterance(text);
      u.rate = 1.02; u.lang = 'en-US';
      ss.speak(u);
    } catch (e) { /* no speech here */ }
  }

  /* keep the screen awake during a session, where the browser allows it (not inside an embedded frame) */
  var lock = null;
  function wake(on) {
    try {
      if (on && navigator.wakeLock && !lock && window.top === window) navigator.wakeLock.request('screen').then(function (l) { lock = l; l.addEventListener('release', function () { lock = null; }); }).catch(function () {});
      if (!on && lock) { lock.release(); lock = null; }
    } catch (e) { /* not supported */ }
  }

  /* ---------- the guided session ---------- */
  var S = null, els = {}, demoT = 0, last = 0;

  function build(id) {
    var list = plan(id), steps = [];
    if (PROG[id].warmup) steps.push({ kind: 'warm' });
    list.forEach(function (it, i) {
      steps.push({ kind: 'intro', item: i });
      for (var s = 1; s <= it.sets; s++) {
        if (it.each) {
          steps.push({ kind: 'work', item: i, set: s, side: 'left' });
          steps.push({ kind: 'switch', item: i, set: s, secs: SWITCH });
          steps.push({ kind: 'work', item: i, set: s, side: 'right', closes: true });
        } else steps.push({ kind: 'work', item: i, set: s, closes: true });
        if (s < it.sets) steps.push({ kind: 'rest', item: i, set: s, secs: it.rest });
      }
    });
    steps.push({ kind: 'finish' });
    return { prog: id, variant: variant(id), items: list, steps: steps, i: 0, t: 0, paused: false, active: 0, sets: 0, last: {}, done: false };
  }
  function step() { return S.steps[S.i]; }
  function inSession() { return /-session$/.test(location.hash); }
  function introOf(item) {
    for (var i = 0; i < S.steps.length; i++) if (S.steps[i].kind === 'intro' && S.steps[i].item === item) return i;
    return S.steps.length - 1;
  }
  function go(i) { S.i = Math.max(0, Math.min(S.steps.length - 1, i)); enter(); }

  function viewSession() {
    app.innerHTML = '<div class="sess" id="sess"><div class="sess-top">' +
      '<button class="x" style="margin:0" data-act="leave" aria-label="pause and leave the session">×</button>' +
      '<div class="track" id="track" aria-hidden="true"></div>' +
      '<button class="snd" data-act="sound" aria-pressed="' + mem.sound + '">sound ' + (mem.sound ? 'on' : 'off') + '</button></div>' +
      '<div class="stage"><svg id="stage" viewBox="' + CAMERA.join(' ') + '" preserveAspectRatio="xMidYMax meet" role="img" aria-label="exercise animation"></svg></div>' +
      '<div class="hud" id="hud"></div><div class="ctl" id="ctl"></div></div>';
    els = { sess: $('#sess'), stage: $('#stage'), svg: $('#stage'), hud: $('#hud'), ctl: $('#ctl'), track: $('#track') };
    enter();
  }

  /* point the camera at the current move, sized for the stage as it is on this screen */
  function fitStage() {
    if (!S || !els.stage) return;
    var st = step(), ex = st.kind === 'finish' ? FIG.map : EX[S.items[st.item === undefined ? 0 : st.item].ex];
    els.ratio = stageRatio();
    els.stage.setAttribute('viewBox', camera(ex, els.ratio).join(' '));
    els.shown = null;
  }

  function btn(act, text, cls) { return '<button class="btn ' + (cls || '') + '" data-act="' + act + '">' + text + '</button>'; }

  /* Build the words and buttons for the current step. The frame loop fills in the numbers. */
  function enter() {
    var st = step(), it = st.item === undefined ? null : S.items[st.item], ex = it ? EX[it.ex] : null, p = PROG[S.prog], hud = '', ctl = '';
    S.t = 0; S.last = {}; S.paused = false; demoT = 0;
    els.sess.classList.remove('paused');
    els.track.innerHTML = S.items.map(function (x, i) {
      var cls = st.kind === 'finish' || (it && i < st.item) ? 'done' : (it && i === st.item ? 'now' : '');
      return '<i class="' + cls + '"></i>';
    }).join('');

    if (st.kind === 'warm') {
      hud = '<div class="intro"><p class="label">before the first move</p><h2>warm up</h2><p class="setup" style="margin:8px 0 0">' + p.warmup + '</p>' +
        '<div class="row voice"><span>count my reps out loud</span><div class="seg"><button data-act="voice" data-val="on" aria-pressed="' + mem.sound +
        '">on</button><button data-act="voice" data-val="off" aria-pressed="' + !mem.sound + '">off</button></div></div>' +
        (S.prog === 'knee' ? note('the rule', p.rule) : '') + (p.first ? note('check first', p.first) : '') + '</div>';
      ctl = btn('next', 'warmed up. first move', 'wide');
    }
    if (st.kind === 'intro') {
      var loadbar = '';
      if (it.load) {
        var lb = mem.loads[it.ex] || 0;
        loadbar = '<div class="loadbar"><span class="label">load</span><button class="round" data-act="load" data-d="-5" aria-label="5 pounds less">−</button>' +
          '<output id="load" class="num">' + (lb ? lb + ' lb' : 'set it') + '</output>' +
          '<button class="round" data-act="load" data-d="5" aria-label="5 pounds more">+</button></div>';
      }
      hud = '<div class="intro"><p class="label">move ' + (st.item + 1) + ' of ' + S.items.length + '</p><h2>' + ex.name + '</h2>' +
        '<p class="dose-line num">' + doseText(it) + doseSmall(it, ', ', '') + '<span class="mute">. ' + ex.muscles + '</span></p>' +
        '<p class="setup">' + ex.setup + '</p><ol class="steps">' + ex.cues.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ol>' +
        '<p class="watch">' + ex.watch + '</p>' + loadbar + '</div>';
      ctl = (st.item > 0 ? btn('prev-move', 'back', 'line sm') : '') + btn('next', 'start set 1', 'wide') + btn('skip-move', 'skip', 'line sm');
      speak(ex.name);
    }
    if (st.kind === 'work') {
      hud = '<div class="hud-row"><h2>' + ex.name + '</h2><span class="set num">set ' + st.set + ' of ' + it.sets + (st.side ? ', ' + st.side + ' leg' : '') + '</span></div>' +
        '<div class="big"><b id="n" class="num">' + READY + '</b><span id="of">get ready</span></div><p class="say" id="say">&nbsp;</p><p class="cue" id="cue">' + ex.setup + '</p>';
      ctl = btn('restart', 'restart set', 'line sm') + '<button class="btn wide" data-act="pause" id="pp">pause</button>' + btn('next', 'skip', 'line sm');
    }
    if (st.kind === 'rest' || st.kind === 'switch') {
      var isRest = st.kind === 'rest';
      hud = '<div class="hud-row"><h2>' + (isRest ? 'rest' : 'switch legs') + '</h2><span class="set num">' +
        (isRest ? 'next: set ' + (st.set + 1) + ' of ' + it.sets : 'right leg next') + '</span></div>' +
        '<div class="big"><b id="n" class="num">' + st.secs + '</b><span id="of">seconds</span></div><p class="say">&nbsp;</p><p class="cue">' + ex.watch + '</p>';
      ctl = (isRest ? btn('more-rest', '+15 sec', 'line sm') : '') + btn('next', isRest ? 'skip rest' : 'go now', 'wide');
      speak(isRest ? 'rest' : 'switch legs');
    }
    if (st.kind === 'finish') {
      if (!S.done) {
        S.done = true;
        if (S.sets > 0) {                               // a session with no finished sets is not logged
          mem.log.push({ d: ymd(new Date()), p: S.prog, v: S.variant, m: Math.max(1, Math.round(S.active / 60)), s: S.sets });
          if (mem.log.length > 400) mem.log = mem.log.slice(-400);
          if (S.prog === 'glutes') mem.day = mem.day === 'A' ? 'B' : 'A';
          save();
        }
      }
      var tail = !S.sets ? 'no sets finished, so nothing was logged.'
        : S.prog === 'knee' ? 'check in 2 hours. if the knee is still sore then, pick the lighter day next time.'
        : S.prog === 'glutes' ? 'next time is session ' + mem.day.toLowerCase() + '. if every set hit its reps today, add load or reps.'
        : 'same again tomorrow. it works by repetition.';
      hud = '<div class="fin"><p class="label">' + p.name + '</p><h2>' + (S.sets ? 'session complete' : 'session ended') + '</h2><div class="stats">' +
        '<div><b class="num">' + Math.max(1, Math.round(S.active / 60)) + '</b><span>minutes</span></div>' +
        '<div><b class="num">' + S.sets + '</b><span>sets</span></div>' +
        '<div><b class="num">' + weekCount() + '</b><span>this week</span></div></div><p style="max-width:44ch">' + tail + '</p></div>';
      ctl = btn('done', 'done', 'wide');
      if (S.sets) { speak('session complete'); beep(660, 0.3); }
    }
    els.hud.innerHTML = hud; els.hud.scrollTop = 0;
    els.ctl.innerHTML = ctl;
    fitStage();
    draw(st);
  }

  /* Write the figure only when it has changed, and move the progress line on its own. Cheap on slow phones. */
  function paintStage(target, ex, spec, progress, w) {
    var cam = camera(ex, target.ratio), html = RIG.inner(ex, spec, { weights: w, progress: progress === null ? null : 0, box: cam });
    if (html !== target.shown) {
      target.svg.innerHTML = html; target.shown = html;
      target.prog = progress === null ? null : target.svg.querySelector('.floor-prog');
    }
    if (target.prog && progress !== null) target.prog.setAttribute('x2', (cam[0] + cam[2] * clamp(progress)).toFixed(1));
  }
  function stage(ex, spec, progress) { paintStage(els, ex, spec, progress, weights(S.prog)); }

  function finishSet(st) {
    if (st.closes) S.sets++;
    beep(990, 0.18);
    go(S.i + 1);
  }

  /* One frame of the current step. */
  function draw(st) {
    var it = st.item === undefined ? null : S.items[st.item], ex = it ? EX[it.ex] : null, kf = ex ? RIG.normalise(ex).kf : null, c, pa;

    if (st.kind === 'warm') { ex = EX[S.items[0].ex]; stage(ex, RIG.normalise(ex).kf[0], null); return; }
    if (st.kind === 'finish') {
      if (els.shown !== 'finish') { els.svg.innerHTML = RIG.inner(FIG.map, RIG.normalise(FIG.map).kf[0], { box: camera(FIG.map, els.ratio) }); els.shown = 'finish'; }
      return;
    }

    if (st.kind === 'intro') {
      pa = poseAt(ex, demoT);
      stage(ex, pa.held ? breathing(ex, pa.spec, demoT) : pa.spec, null);
      return;
    }

    if (st.kind === 'rest' || st.kind === 'switch') {
      var left = st.secs - S.t;
      if (left <= 0) { go(S.i + 1); return; }
      c = Math.ceil(left);
      if (c !== S.last.c) { S.last.c = c; setText('n', c); if (c <= 3) beep(440); }
      stage(ex, kf[ex.cycle[ex.cycle.length - 1].to], 1 - left / st.secs);
      return;
    }

    /* work */
    var tw = S.t - READY;
    if (tw < 0) {
      c = Math.ceil(-tw);
      if (c !== S.last.c) { S.last.c = c; setText('n', c); beep(440); }
      stage(ex, ex.mode === 'hold' ? RIG.mix(kf[0], kf[1], ease(clamp((S.t - (READY - 1.6)) / 1.6))) : kf[ex.cycle[ex.cycle.length - 1].to], 0);
      return;
    }
    if (ex.mode === 'hold') {
      var remain = it.hold - tw;
      if (remain <= 0) { finishSet(st); return; }
      if (!S.last.go) { S.last.go = true; setText('of', 'seconds'); setText('say', 'hold'); beep(880, 0.2); speak('hold'); }
      c = Math.ceil(remain);
      if (c !== S.last.h) { S.last.h = c; setText('n', c); if (c <= 3) beep(440); }
      var ci = Math.floor(tw / 7) % ex.cues.length;
      if (ci !== S.last.cue) { S.last.cue = ci; setText('cue', ex.cues[ci]); }
      stage(ex, breathing(ex, kf[1], tw), tw / it.hold);
      return;
    }
    var L = cycleLen(ex), rep = Math.floor(tw / L);
    if (rep >= it.reps) { finishSet(st); return; }
    pa = poseAt(ex, tw);
    if (rep !== S.last.rep) {
      S.last.rep = rep;
      setText('n', rep + 1); setText('of', 'of ' + it.reps);
      setText('cue', ex.cues[rep % ex.cues.length]);
      if (rep === 0) beep(880, 0.2);
      speak(rep + 1 === it.reps && it.reps > 1 ? 'last one' : String(rep + 1));
    }
    if (pa.part !== S.last.part) { S.last.part = pa.part; setText('say', pa.say || '\u00a0'); }
    stage(ex, pa.spec, pa.frac);
  }

  var FRAME_MS = 1000 / 30;                      // 30 pictures a second is plenty for slow, controlled moves
  function frame(now) {
    window.requestAnimationFrame(frame);
    if (now - last < FRAME_MS - 2) return;
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (sheet) {
      if (sheet.ex) {
        sheet.t += dt;
        var pa = poseAt(sheet.ex, sheet.t);
        paintStage(sheet, sheet.ex, pa.held ? breathing(sheet.ex, pa.spec, sheet.t) : pa.spec, null, sheet.w || sheet.look);
      }
      return;                                  // a session waits while a sheet is open
    }
    if (!S || !els.stage || S.paused) return;
    var st = step();
    demoT += dt;
    if (st.kind === 'work' || st.kind === 'rest' || st.kind === 'switch') { S.t += dt; S.active += dt; }
    draw(st);
  }

  /* ---------- routing ---------- */
  function route() {
    var h = location.hash.replace(/^#/, ''), m = /^([a-z]+)-session$/.exec(h);
    closeSheet();
    els = {};
    if (m) {
      if (S && S.prog === m[1] && !S.done) { viewSession(); wake(true); return; }
      location.replace('#' + (PROG[m[1]] ? m[1] : ''));
      return;
    }
    if (S) S.paused = true;
    wake(false);
    render(h);
    window.scrollTo(0, 0);
  }
  function render(h) {
    h = h === undefined ? location.hash.replace(/^#/, '') : h;
    if (PROG[h] && mem.last !== h) { mem.last = h; save(); }
    app.innerHTML = PROG[h] ? viewProgram(h) : h === 'library' ? viewLibrary() : viewHome();
  }

  /* ---------- actions ---------- */
  var acts = {
    look: sheetLook,
    sources: sheetSources,
    close: closeSheet,
    move: function (d) { sheetMove(d.ex, d.prog); },
    set: function (d) {
      mem[d.key] = d.val; save();
      if (S && d.key !== 'accent') S = null;            // the plan changed, so a paused session no longer matches
      render();
    },
    'look-set': function (d) {
      mem[d.key] = d.key === 'sound' ? d.val === 'true' : d.val;
      save(); paint();
      if (d.key === 'sound' && mem.sound) { beep(880, 0.15); speak('sound on'); }
      sheetLook();
    },
    start: function (d) {
      S = build(d.prog);
      if (mem.sound) beep(880, 0.01);                   // unlocks audio on the tap
      location.hash = d.prog + '-session';
    },
    resume: function () { location.hash = S.prog + '-session'; },
    discard: function () { S = null; render(); },
    leave: function () { S.paused = true; location.hash = S.prog; },
    done: function () { var id = S.prog; S = null; location.hash = id; },
    next: function () { go(S.i + 1); },
    restart: function () { enter(); },
    'prev-move': function () { go(introOf(step().item - 1)); },
    'skip-move': function () { go(introOf(step().item + 1)); },
    'more-rest': function () { step().secs += 15; S.last = {}; },
    pause: function () {
      S.paused = !S.paused;
      els.sess.classList.toggle('paused', S.paused);
      setText('pp', S.paused ? 'resume' : 'pause');
      if (S.paused && 'speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (e) { /* fine */ } }
    },
    sound: function (d, el) {
      mem.sound = !mem.sound; save();
      el.setAttribute('aria-pressed', mem.sound); el.textContent = 'sound ' + (mem.sound ? 'on' : 'off');
      if (mem.sound) { beep(880, 0.15); speak('sound on'); }
    },
    install: function () {
      if (!installEvt) return;
      var e = installEvt; installEvt = null;
      try { e.prompt(); } catch (err) { /* the browser changed its mind */ }
      render();
    },
    'no-install': function () { mem.noInstall = true; save(); render(); },
    voice: function (d) {
      mem.sound = d.val === 'on'; save();
      var b = $('.snd'); if (b) { b.setAttribute('aria-pressed', mem.sound); b.textContent = 'sound ' + (mem.sound ? 'on' : 'off'); }
      var seg = document.querySelectorAll('.voice [data-act="voice"]');
      for (var i = 0; i < seg.length; i++) seg[i].setAttribute('aria-pressed', (seg[i].dataset.val === 'on') === mem.sound);
      if (mem.sound) { beep(880, 0.15); speak('voice counting is on'); }
    },
    load: function (d) {
      var id = S.items[step().item].ex, v = Math.max(0, (mem.loads[id] || 0) + Number(d.d));
      mem.loads[id] = v; save();
      setText('load', v ? v + ' lb' : 'set it');
    }
  };

  document.addEventListener('click', function (e) {
    if (sheet && e.target === sheet.el) { closeSheet(); return; }
    var el = e.target.closest('[data-act]');
    if (el && acts[el.dataset.act]) acts[el.dataset.act](el.dataset, el);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sheet) closeSheet();
    if (e.key === ' ' && e.target === document.body && S && inSession() && step().kind === 'work') { e.preventDefault(); acts.pause(); }
  });
  document.addEventListener('visibilitychange', function () {
    if (!S || !inSession()) return;
    if (document.hidden) { if (!S.paused && step().kind === 'work') acts.pause(); }
    else wake(true);
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('resize', function () { if (S && inSession() && els.stage) { fitStage(); if (S.paused) draw(step()); } });

  /* ---------- boot ---------- */
  FIG.map.id = 'map';
  window.REBUILD = {
    /* optional saved position, for hosts that reload the page in place */
    start: function (data) {
      load(); paint();
      if (data && data.s && PROG[data.s.prog]) {
        S = build(data.s.prog);
        S.i = Math.min(data.s.i || 0, S.steps.length - 2);
        while (S.i > 0 && S.steps[S.i].kind !== 'intro' && S.steps[S.i].kind !== 'warm') S.i--;
      }
      route();
      last = performance.now();
      window.requestAnimationFrame(frame);
    },
    snapshot: function () { return { s: S && !S.done ? { prog: S.prog, i: S.i } : null }; }
  };
  if (!window.REBUILD_DEFER) window.REBUILD.start();

  /* installed from the home screen, it works offline */
  /* older browsers ignore gap in a flex row. measure once and let the stylesheet fall back to margins */
  (function () {
    var f = document.createElement('div');
    f.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
    f.appendChild(document.createElement('div')); f.appendChild(document.createElement('div'));
    document.body.appendChild(f);
    if (f.scrollHeight !== 1) document.documentElement.className += ' no-gap';
    document.body.removeChild(f);
  })();

  if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* not available here */ });
  }
})();
