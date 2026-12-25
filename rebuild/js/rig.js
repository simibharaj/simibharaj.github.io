/*
  rig.js
  A small posable figure drawn as SVG. A pose is a plain object of numbers
  (joint angles in degrees, a few pinned points), so two poses can be blended
  to animate a movement. No dependencies, no DOM: every function returns a string.

  Angles use screen coordinates: 0 points right, 90 points down, -90 points up.
  Side-view figures always face right. Lying on the back puts the head on the left.
*/
(function (root) {
  'use strict';

  var RAD = Math.PI / 180;
  var FLOOR = 250;            // y of the floor line
  var MAT = 246;              // y of the top of an exercise mat
  var VIEW = [0, 0, 400, 290];

  var BODY = {
    headR: 11.8, neck: 9, shoulderDrop: 5,
    upper: 30, lower: 25,     // rib cage, then abdomen and pelvis
    thigh: 50, shin: 47,
    upperArm: 31, foreArm: 28,
    r: { hip: 13.2, waist: 12.6, ribs: 14.6, top: 8.6,
         thigh: 9.6, knee: 7, ankle: 4.8,
         shoulder: 5.7, elbow: 4.6, wrist: 3.7, hand: 4.7 }
  };

  /* ---------- small vector helpers ---------- */
  function dir(a) { return [Math.cos(a * RAD), Math.sin(a * RAD)]; }
  function add(p, v, s) { s = s === undefined ? 1 : s; return [p[0] + v[0] * s, p[1] + v[1] * s]; }
  function along(p, a, d) { return add(p, dir(a), d); }
  function dist(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]); }
  function angle(a, b) { return Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD; }
  function lerpPt(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function rot(v, a) { var c = Math.cos(a * RAD), s = Math.sin(a * RAD); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; }
  function n(x) { return String(Math.round(x * 10) / 10); }
  function pt(p) { return n(p[0]) + ' ' + n(p[1]); }

  /* Blend two poses. Numbers interpolate, everything else switches at the midpoint. */
  function mix(a, b, t) {
    if (b === undefined) return a;
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
    if (Array.isArray(a) && Array.isArray(b)) return a.map(function (v, i) { return mix(v, b[i], t); });
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      var o = {};
      Object.keys(a).forEach(function (k) { o[k] = mix(a[k], b[k], t); });
      Object.keys(b).forEach(function (k) { if (!(k in o)) o[k] = b[k]; });
      return o;
    }
    return t < 0.5 ? a : b;
  }

  /*
    Two-bone reach: where does the middle joint go so the end lands on a target?
    side -1 bends the way knees bend, +1 the way elbows bend (for a figure facing right).
  */
  function reach(from, target, l1, l2, side) {
    var d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(dist(from, target), l1 + l2 - 0.01));
    var base = angle(from, target);
    var inner = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) / RAD;
    var a1 = base + side * inner;
    var mid = along(from, a1, l1);
    var end = along(from, base, d);
    return { mid: mid, end: end, a1: a1, a2: angle(mid, end) };
  }

  /* ---------- shapes ---------- */
  function circle(c, r) {
    return 'M' + n(c[0] + r) + ' ' + n(c[1]) +
      'A' + n(r) + ' ' + n(r) + ' 0 1 0 ' + n(c[0] - r) + ' ' + n(c[1]) +
      'A' + n(r) + ' ' + n(r) + ' 0 1 0 ' + n(c[0] + r) + ' ' + n(c[1]) + 'Z';
  }

  /* A capsule with a different radius at each end: the outline of a limb segment. */
  function capsule(c1, r1, c2, r2) {
    var d = dist(c1, c2);
    if (d < 0.5 || d <= Math.abs(r1 - r2)) return circle(r1 >= r2 ? c1 : c2, Math.max(r1, r2));
    var th = angle(c1, c2);
    var beta = Math.acos((r1 - r2) / d) / RAD;
    var a1 = along(c1, th + beta, r1), b1 = along(c1, th - beta, r1);
    var a2 = along(c2, th + beta, r2), b2 = along(c2, th - beta, r2);
    var big2 = 2 * beta > 180 ? 1 : 0, big1 = 360 - 2 * beta > 180 ? 1 : 0;
    return 'M' + pt(a1) + 'L' + pt(a2) +
      'A' + n(r2) + ' ' + n(r2) + ' 0 ' + big2 + ' 0 ' + pt(b2) +
      'L' + pt(b1) +
      'A' + n(r1) + ' ' + n(r1) + ' 0 ' + big1 + ' 0 ' + pt(a1) + 'Z';
  }

  /* One layer of the figure: outline pass, then fill pass, so overlaps merge into one silhouette. */
  function layer(kind, d) {
    return '<path class="o o-' + kind + '" d="' + d + '"/><path class="f f-' + kind + '" d="' + d + '"/>';
  }

  /* A muscle belly: a narrower capsule riding one side of a limb segment. */
  function belly(c1, r1, c2, r2, sideAngle, t0, t1, fat) {
    var a = angle(c1, c2);
    var q0 = lerpPt(c1, c2, t0), q1 = lerpPt(c1, c2, t1);
    var k0 = r1 + (r2 - r1) * t0, k1 = r1 + (r2 - r1) * t1;
    fat = fat || 0.44;
    return capsule(along(q0, a + sideAngle, k0 * (1 - fat) * 0.86), k0 * fat,
                   along(q1, a + sideAngle, k1 * (1 - fat) * 0.86), k1 * fat);
  }

  /* ---------- side view ---------- */
  var HEEL = [-6, 7], TOE = [20, 7];

  function solveLeg(P, leg) {
    var K, A, ft, th, sh;
    if (leg.toe || leg.ankle) {
      ft = leg.ft || 0;
      A = leg.ankle || add(leg.toe, rot(TOE, ft), -1);
      var r = reach(P, A, BODY.thigh, BODY.shin, -1);
      K = r.mid; A = r.end; th = r.a1; sh = r.a2;
    } else {
      th = leg.th; sh = leg.sh === undefined ? th : leg.sh;
      K = along(P, th, BODY.thigh); A = along(K, sh, BODY.shin);
      ft = leg.ft === undefined ? sh - 90 : leg.ft;
    }
    return { hip: P, knee: K, ankle: A, th: th, sh: sh, ft: ft,
             heel: add(A, rot(HEEL, ft)), toe: add(A, rot(TOE, ft)) };
  }

  function solveArm(S, arm, up) {
    var E, W, ua, fa;
    if (!arm) arm = { ua: up + 180, fa: up + 180 };
    if (arm.hand) {
      var r = reach(S, arm.hand, BODY.upperArm, BODY.foreArm, 1);
      E = r.mid; W = r.end; ua = r.a1; fa = r.a2;
    } else {
      ua = arm.ua; fa = arm.fa === undefined ? ua : arm.fa;
      E = along(S, ua, BODY.upperArm); W = along(E, fa, BODY.foreArm);
    }
    return { shoulder: S, elbow: E, wrist: W, hand: along(W, fa, 4.2), ua: ua, fa: fa };
  }

  function solveSide(s) {
    var lo = s.lo === undefined ? -90 : s.lo;
    var up = s.up === undefined ? lo : s.up;
    var hd = s.head === undefined ? up : s.head;
    var P = s.pelvis || along(along(s.shoulder, up, -BODY.upper), lo, -BODY.lower);
    var R = along(P, lo, BODY.lower), S = along(R, up, BODY.upper);
    return {
      view: 'side', P: P, R: R, S: S, lo: lo, up: up,
      H: along(S, hd, BODY.neck + BODY.headR), hd: hd,
      legN: solveLeg(P, s.legN), legF: solveLeg(P, s.legF || s.legN),
      armN: solveArm(along(S, up, -BODY.shoulderDrop), s.armN, up),
      armF: solveArm(along(S, up, -BODY.shoulderDrop), s.armF || s.armN, up)
    };
  }

  function legPath(l) {
    var r = BODY.r, ft = l.ft, A = l.ankle;
    var heel = add(A, rot([-3.4, 3.7], ft)), ball = add(A, rot([11, 4.1], ft)), toe = add(A, rot([17.6, 4.7], ft));
    return capsule(l.hip, r.thigh, l.knee, r.knee) +
      capsule(l.knee, r.knee - 0.5, A, r.ankle) +
      capsule(A, r.ankle - 0.4, add(A, rot([3, 3], ft)), 3.5) +
      capsule(heel, 3.3, ball, 3) + capsule(ball, 3, toe, 2.3);
  }

  function armPath(a) {
    var r = BODY.r;
    return capsule(a.shoulder, r.shoulder, a.elbow, r.elbow) +
      capsule(a.elbow, r.elbow - 0.3, a.wrist, r.wrist) + circle(a.hand, r.hand);
  }

  /*
    Torso sizes for a pose. Breathing and drawing the belly in only move the front
    of the body: the back stays where it is, which is what you see against a floor or wall.
  */
  function torsoGeom(j, s) {
    var r = BODY.r, br = s.breath === undefined ? 0.3 : s.breath, be = s.belly || 0;
    var dRibs = 4.2 * (br - 0.3), dWaist = 1.4 * (br - 0.3) + 3.6 * be;
    return {
      hip: r.hip, top: r.top,
      waistR: r.waist + dWaist / 2, waistC: along(j.R, j.lo + 90, dWaist / 2),
      ribsR: r.ribs + dRibs / 2, chestC: along(lerpPt(j.R, j.S, 0.52), j.up + 90, dRibs / 2)
    };
  }

  function torsoPath(j, s) {
    var t = torsoGeom(j, s);
    return capsule(j.P, t.hip, t.waistC, t.waistR) + capsule(t.waistC, t.waistR, t.chestC, t.ribsR) +
      capsule(t.chestC, t.ribsR, j.S, t.top) +
      capsule(j.S, 5.2, along(j.S, j.hd, BODY.neck), 4.8) + circle(j.H, BODY.headR);
  }

  function hotSide(j, s, zones) {
    var r = BODY.r, t = torsoGeom(j, s), torso = '', legs = '', i;
    zones.forEach(function (z) {
      var l = j.legN;
      if (z === 'quad') legs += fill(belly(l.hip, r.thigh, l.knee, r.knee, -90, 0.16, 0.86));
      if (z === 'ham') legs += fill(belly(l.hip, r.thigh, l.knee, r.knee, 90, 0.2, 0.86));
      if (z === 'calf') legs += fill(belly(l.knee, r.knee, l.ankle, r.ankle, 90, 0.08, 0.6, 0.6));
      if (z === 'glute') {
        var c = add(along(j.P, j.lo - 90, 4.6), dir(l.th), 1.5);
        legs += '<ellipse class="h" cx="' + n(c[0]) + '" cy="' + n(c[1]) + '" rx="8.8" ry="7.6" transform="rotate(' + n(j.lo) + ' ' + pt(c) + ')"/>';
      }
      if (z === 'abs') torso += fill(belly(j.P, t.hip, t.waistC, t.waistR, 90, 0.22, 1.1, 0.34));
      if (z === 'belt') {                          // the deep core, drawn as a corset around the waist
        torso += fill(capsule(lerpPt(j.P, t.waistC, 0.5), t.waistR - 3.2, lerpPt(j.P, t.waistC, 0.9), t.waistR - 3));
      }
      if (z === 'ribs') {
        var br = s.breath === undefined ? 0.3 : s.breath;
        for (i = 0; i < 3; i++) {
          var q = lerpPt(t.waistC, j.S, 0.2 + i * 0.22), w = t.ribsR - 3.4 - i * 1.3;
          torso += stroke(along(along(q, j.up, 4 - br * 3.4), j.up - 90, w), along(along(q, j.up, -4 + br * 3.4), j.up + 90, w), 2.6);
        }
      }
    });
    return { torso: torso, legs: legs };
  }
  function fill(d) { return '<path class="h" d="' + d + '"/>'; }
  function stroke(a, b, w) {
    return '<line class="hs" x1="' + n(a[0]) + '" y1="' + n(a[1]) + '" x2="' + n(b[0]) + '" y2="' + n(b[1]) + '" stroke-width="' + w + '"/>';
  }

  /* armsBack tucks the near arm behind the torso, for moves where the torso is the point. */
  function drawSide(j, s, zones, bare, armsBack) {
    var hot = bare ? { torso: '', legs: '' } : hotSide(j, s, zones);
    var lvl = s.hot === undefined ? 1 : s.hot;
    var g = function (inner) { return inner ? '<g opacity="' + n(lvl) + '">' + inner + '</g>' : ''; };
    var arm = layer('near', armPath(j.armN));
    return layer('far', armPath(j.armF)) + layer('far', legPath(j.legF)) + (armsBack ? arm : '') +
      layer('near', torsoPath(j, s)) + g(hot.torso) +
      layer('near', legPath(j.legN)) + g(hot.legs) + (armsBack ? '' : arm);
  }

  /* ---------- front view (also used lying on the side) ---------- */
  function solveFront(s) {
    var sp = s.spine === undefined ? -90 : s.spine;
    var v = dir(sp + 90);                          // across the body
    var P = s.pelvis, C = along(P, sp, 56);
    var j = { view: 'front', P: P, C: C, sp: sp, v: v,
              H: along(C, s.head === undefined ? sp : s.head, 6 + BODY.headR + 2) };
    [['A', -1], ['B', 1]].forEach(function (k) {
      var hip = add(P, v, 8.6 * k[1]), sh = add(C, v, 16.5 * k[1]);
      var leg = s['leg' + k[0]], arm = s['arm' + k[0]], K, A, E, W;
      if (leg.ankle) { A = leg.ankle; K = lerpPt(hip, A, 0.515); }
      else { K = along(hip, leg.th, BODY.thigh); A = along(K, leg.sh === undefined ? leg.th : leg.sh, BODY.shin); }
      E = along(sh, arm.ua, BODY.upperArm); W = along(E, arm.fa === undefined ? arm.ua : arm.fa, BODY.foreArm);
      j['leg' + k[0]] = { hip: hip, knee: K, ankle: A, ft: leg.ft, sh: angle(K, A) };
      j['arm' + k[0]] = { shoulder: sh, elbow: E, wrist: W, hand: along(W, angle(E, W), 4.2) };
    });
    return j;
  }

  function frontLeg(l) {
    var r = BODY.r, foot;
    if (l.ft === undefined) foot = circle(along(l.ankle, l.sh, 3.4), 5.3);
    else foot = capsule(l.ankle, 4.6, along(l.ankle, l.ft, 10), 3.9);
    return capsule(l.hip, 9.2, l.knee, r.knee - 0.2) + capsule(l.knee, r.knee - 0.6, l.ankle, r.ankle) + foot;
  }

  function frontTorso(j) {
    var u = dir(j.sp), v = j.v, P = j.P, C = j.C;
    var p = function (o, a, b) { return add(add(o, u, a), v, b); };
    var pts = [p(C, -1, -15), p(C, 3.5, -7), p(C, 3.5, 7), p(C, -1, 15), p(P, 24, 11.5), p(P, 2, 14), p(P, -7, 8),
               p(P, -7, -8), p(P, 2, -14), p(P, 24, -11.5)];
    var d = 'M' + pts.reverse().map(pt).join('L') + 'Z';   // same winding as the capsules, so overlaps fill solid
    return d + circle(add(C, v, -16.5), 6.2) + circle(add(C, v, 16.5), 6.2) +
      capsule(C, 5.4, along(C, angle(C, j.H), 7), 4.9) + circle(j.H, BODY.headR);
  }

  function drawFront(j, s, zones, bare, farSide, armsBack) {
    var lvl = s.hot === undefined ? 1 : s.hot, hot = '';
    if (!bare) zones.forEach(function (z) {
      var k = z === 'abdA' ? -1 : z === 'abdB' ? 1 : 0;
      if (!k) return;
      var c = add(add(j.P, j.v, 10.6 * k), dir(j.sp), 4);
      hot += '<ellipse class="h" cx="' + n(c[0]) + '" cy="' + n(c[1]) + '" rx="8.6" ry="5.4" transform="rotate(' + n(j.sp) + ' ' + pt(c) + ')"/>';
    });
    var glow = hot ? '<g opacity="' + n(lvl) + '">' + hot + '</g>' : '', arm = layer('near', armPath(j.armB));
    if (!farSide) {                                 // standing, seen from the front: both sides drawn alike
      return layer('near', frontLeg(j.legA) + frontLeg(j.legB)) + layer('near', frontTorso(j)) + glow +
        layer('near', armPath(j.armA)) + arm;
    }
    return layer('far', armPath(j.armA)) + layer('far', frontLeg(j.legA)) + (armsBack ? arm : '') +
      layer('near', frontTorso(j)) + layer('near', frontLeg(j.legB)) + glow + (armsBack ? '' : arm);
  }

  /* ---------- props ---------- */
  function rect(x0, y0, x1, y1, cls, rx) {
    return '<rect class="' + cls + '" x="' + n(x0) + '" y="' + n(y0) + '" width="' + n(x1 - x0) + '" height="' + n(y1 - y0) + '" rx="' + (rx || 0) + '"/>';
  }
  function seg(a, b, cls) { return '<line class="' + cls + '" x1="' + n(a[0]) + '" y1="' + n(a[1]) + '" x2="' + n(b[0]) + '" y2="' + n(b[1]) + '"/>'; }

  function drawProp(p, j, weights) {
    if (p.when === 'weights' && !weights) return '';
    switch (p.t) {
      case 'mat': return rect(p.x0, MAT, p.x1, FLOOR, 'p-fill', 2);
      case 'wall': return rect(p.x - 12, 28, p.x, FLOOR, 'p-fill');
      case 'step': return rect(p.x0, p.top, p.x1, FLOOR, 'p-fill', 2);
      case 'bench':
        return seg([p.x0 + 7, p.top + 9], [p.x0 + 7, FLOOR], 'p-line') + seg([p.x1 - 7, p.top + 9], [p.x1 - 7, FLOOR], 'p-line') +
          rect(p.x0, p.top, p.x1, p.top + 9, 'p-fill', 4);
      case 'chair':
        var s = p.back < p.front ? 1 : -1;
        return seg([p.back, p.backTop], [p.back, FLOOR], 'p-line') + seg([p.front - 3 * s, p.seatY], [p.front - 3 * s, FLOOR], 'p-line') +
          seg([p.back, p.seatY], [p.front, p.seatY], 'p-line p-thick');
      case 'roll': return '<circle class="p-fill" cx="' + n(p.c[0]) + '" cy="' + n(p.c[1]) + '" r="' + p.r + '"/>';
      case 'db':                                    // a hex dumbbell seen end-on
        var c = p.at === 'lap' ? add(along(j.P, j.lo + 90, 15), dir(j.lo), 3) : j.armN.hand, hex = [], k;
        for (k = 0; k < 6; k++) hex.push(pt(along(c, 30 + k * 60, 8.2)));
        return '<polygon class="p-solid" points="' + hex.join(' ') + '"/><circle class="p-dot" cx="' + n(c[0]) + '" cy="' + n(c[1]) + '" r="1.8"/>';
      case 'goblet':
        var h = j.armN.hand;
        return rect(h[0] - 6.5, h[1] - 14, h[0] + 6.5, h[1] - 5, 'p-solid', 3) + rect(h[0] - 2.2, h[1] - 6, h[0] + 2.2, h[1] + 5, 'p-solid', 1) +
          rect(h[0] - 6.5, h[1] + 4, h[0] + 6.5, h[1] + 13, 'p-solid', 3);
      case 'band':
        var a = lerpPt(j.legA.ankle, j.legA.knee, 0.16), b = lerpPt(j.legB.ankle, j.legB.knee, 0.16);
        return seg(a, b, 'p-band');
    }
    return '';
  }

  /* ---------- public ---------- */
  function solve(ex, s) { return ex.view === 'front' ? solveFront(s) : solveSide(s); }

  /* Fill in the far-side limbs so every keyframe of an exercise has the same keys. */
  function normalise(ex) {
    if (ex._ready) return ex;
    ex.kf = ex.kf.map(function (k) {
      var base = ex.base ? mix(ex.base, {}, 0) : {};
      var s = JSON.parse(JSON.stringify(Object.assign(base, k)));
      if (ex.view !== 'front') {
        if (!s.legF) s.legF = JSON.parse(JSON.stringify(s.legN));
        if (!s.armF && s.armN) s.armF = JSON.parse(JSON.stringify(s.armN));
      }
      return s;
    });
    ex._ready = true;
    return ex;
  }

  /* The drawing for one pose, without the <svg> wrapper. */
  function inner(ex, s, o) {
    o = o || {};
    normalise(ex);
    var j = solve(ex, s), zones = ex.hot || [], out = '', props = ex.props || [];
    var draw = function (jj, ss, bare) {
      return ex.view === 'front' ? drawFront(jj, ss, zones, bare, ex.farSide, ex.armsBack) : drawSide(jj, ss, zones, bare, ex.armsBack);
    };
    props.forEach(function (p) { if (!p.front) out += drawProp(p, j, o.weights); });
    if (o.floor !== false) out += '<line class="floor" x1="-200" y1="' + FLOOR + '" x2="600" y2="' + FLOOR + '"/>';
    if (o.progress !== undefined && o.progress !== null) {
      var b = o.box || VIEW;
      out += '<line class="floor-prog" x1="' + n(b[0]) + '" y1="' + FLOOR + '" x2="' + n(b[0] + b[2] * o.progress) + '" y2="' + FLOOR + '"/>';
    }
    if (o.ghost) out += '<g class="ghost">' + draw(solve(ex, o.ghost), o.ghost, true) + '</g>';
    out += '<g class="body">' + draw(j, s, false) + '</g>';
    props.forEach(function (p) { if (p.front) out += drawProp(p, j, o.weights); });
    return out;
  }

  /* A box that fits every keyframe of an exercise, widened to a given aspect ratio. */
  function bounds(ex, aspect, pad) {
    normalise(ex);
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    var eat = function (p, r) {
      x0 = Math.min(x0, p[0] - r); y0 = Math.min(y0, p[1] - r); x1 = Math.max(x1, p[0] + r); y1 = Math.max(y1, p[1] + r);
    };
    ex.kf.forEach(function (s) {
      var j = solve(ex, s);
      eat(j.H, BODY.headR + 2); eat(j.P, 14);
      if (j.S) { eat(j.S, 14); eat(j.R, 16); } else eat(j.C, 20);
      Object.keys(j).forEach(function (k) {
        var q = j[k];
        if (!q || typeof q !== 'object' || Array.isArray(q)) return;
        ['knee', 'ankle', 'toe', 'heel', 'elbow', 'wrist', 'hand'].forEach(function (m) { if (q[m]) eat(q[m], 8); });
      });
    });
    (ex.props || []).forEach(function (p) {
      if (p.t === 'mat' || p.t === 'bench' || p.t === 'step') { eat([p.x0, FLOOR], 0); eat([p.x1, p.top || MAT], 0); }
      if (p.t === 'chair') { eat([p.back, p.backTop], 3); eat([p.front, FLOOR], 3); }
      if (p.t === 'wall') eat([p.x - 12, y0], 0);
    });
    pad = pad === undefined ? 10 : pad;
    x0 -= pad; x1 += pad; y0 -= pad; y1 = Math.max(y1, FLOOR) + pad;
    var w = x1 - x0, h = y1 - y0;
    if (aspect) {
      if (w / h < aspect) { var nw = h * aspect; x0 -= (nw - w) / 2; w = nw; }
      else { var nh = w / aspect; y0 -= (nh - h); h = nh; }
    }
    return [x0, y0, w, h];
  }

  /* A complete, static <svg> for one pose. */
  function svg(ex, s, o) {
    o = o || {};
    var box = o.box || VIEW;
    return '<svg class="fig" viewBox="' + box.map(n).join(' ') + '" role="img" aria-label="' + (o.label || ex.name || 'exercise diagram') +
      '" preserveAspectRatio="xMidYMax meet">' + inner(ex, s, o) + '</svg>';
  }

  root.RIG = {
    FLOOR: FLOOR, MAT: MAT, VIEW: VIEW, BODY: BODY,
    mix: mix, normalise: normalise, inner: inner, svg: svg, bounds: bounds, solve: solve
  };
})(typeof window !== 'undefined' ? window : globalThis);
