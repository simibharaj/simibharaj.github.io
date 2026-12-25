/*
  exercises.js
  The exercise library. Each entry holds the words (setup, cues, what to watch)
  and the drawing (keyframe poses for rig.js).

  Pose fields, side view:
    pelvis [x,y] or shoulder [x,y]   one pinned point
    lo, up, head                     angles of lower torso, rib cage, head
    legN / legF                      near and far leg: {th, sh, ft} angles, or {ankle:[x,y]} / {toe:[x,y], ft} to plant a foot
    armN / armF                      {ua, fa} angles, or {hand:[x,y]} to place a hand
    breath 0..1, belly -1..1         rib cage and waist size
    hot 0..1                         how hard the highlighted muscle is working

  cycle: one rep as a list of moves {to: keyframe, s: seconds, say: label}.
*/
(function (root) {
  'use strict';

  var F = 250, M = 246, AF = 243, AM = 239;   // floor, mat top, ankle height on floor, ankle height on mat

  function tempo(up, hold, down, pause, words) {
    words = words || ['lift', 'hold', 'lower', ''];
    var c = [{ to: 1, s: up, say: words[0] }];
    if (hold) c.push({ to: 1, s: hold, say: words[1] });
    c.push({ to: 0, s: down, say: words[2] });
    if (pause) c.push({ to: 0, s: pause, say: words[3] });
    return c;
  }
  /* how a held position is demonstrated: move in, stay, come out */
  var HOLD = [{ to: 1, s: 2, say: 'get into position' }, { to: 1, s: 4, say: 'hold' }, { to: 0, s: 2, say: 'come out slowly' }, { to: 0, s: 1, say: '' }];
  var CHEST = { ua: 110, fa: -38 };            // hands held at the chest
  var MAT_LONG = { t: 'mat', x0: 96, x1: 322 };

  var quadruped = {
    pelvis: [165, 190], lo: -5, up: -5, head: 8,
    legN: { th: 90, sh: 180, ft: 180 }, legF: { th: 90, sh: 180, ft: 180 },
    armN: { ua: 90, fa: 90 }
  };

  function stepUp(top, high) {
    var ay = top - 7;
    return {
      props: [{ t: 'step', x0: 204, x1: 272, top: top }, { t: 'goblet', when: 'weights', front: true }],
      kf: high ? [
        { pelvis: [186, 158], lo: -72, up: -66, head: -74, legN: { ankle: [224, ay] }, legF: { ankle: [170, AF] }, armN: CHEST, hot: 0.3 },
        { pelvis: [223, top - 103], lo: -90, up: -90, head: -90, legN: { ankle: [224, ay] }, legF: { ankle: [213, ay - 3] }, armN: CHEST, hot: 1 }
      ] : [
        { pelvis: [190, 150], lo: -80, up: -76, head: -80, legN: { ankle: [222, ay] }, legF: { ankle: [176, AF] }, armN: CHEST, hot: 0.3 },
        { pelvis: [221, top - 103], lo: -90, up: -90, head: -90, legN: { ankle: [222, ay] }, legF: { ankle: [212, ay - 3] }, armN: CHEST, hot: 1 }
      ]
    };
  }

  var EX = {

    /* ---------------- knee ---------------- */
    quad_set: {
      name: 'quad set', muscles: 'quadriceps', gear: 'towel', holdNote: '5 sec holds',
      setup: 'lie on your back. roll a towel under the working knee and bend the other knee.',
      cues: ['press the back of the knee down into the towel', 'tighten the thigh until the heel lifts a little', 'hold, then let go slowly'],
      watch: 'keep breathing. the hip and glute stay relaxed.',
      hot: ['quad'], props: [MAT_LONG, { t: 'roll', c: [246, 239], r: 7.4 }],
      base: { pelvis: [196, 233], lo: 180, up: 180, head: 180, legF: { ankle: [266, AM] }, armN: { ua: 6, fa: 0 } },
      kf: [{ legN: { th: -7, sh: 11 }, hot: 0.25 }, { legN: { th: -3.5, sh: -1.5 }, hot: 1 }],
      cycle: tempo(2, 5, 2, 1, ['press', 'hold', 'release', ''])
    },

    slr: {
      name: 'straight leg raise', muscles: 'quadriceps, hip flexors',
      setup: 'lie on your back. bend one knee with the foot flat. keep the working leg straight.',
      cues: ['tighten the thigh first', 'lift the straight leg to the height of the other knee', 'lower slowly. no dropping'],
      watch: 'neck and shoulders stay loose. the lower back stays on the floor.',
      hot: ['quad'], props: [MAT_LONG],
      base: { pelvis: [190, 233], lo: 180, up: 180, head: 180, legF: { ankle: [246, AM] }, armN: { ua: 6, fa: 0 } },
      kf: [{ legN: { th: 4, sh: 4 }, hot: 0.3 }, { legN: { th: -30, sh: -30 }, hot: 1 }],
      cycle: tempo(2, 1, 3, 1)
    },

    knee_ext: {
      name: 'seated knee extension', muscles: 'quadriceps', gear: 'chair',
      setup: 'sit tall on a chair with your thighs supported and feet on the floor.',
      cues: ['straighten one knee until the leg is level', 'pull the toes toward you and squeeze the thigh', 'hold, then lower with control'],
      watch: 'no swinging. the thigh stays on the seat.',
      hot: ['quad'], props: [{ t: 'chair', back: 160, front: 228, seatY: 207, backTop: 126 }],
      base: { pelvis: [186, 196], lo: -93, up: -90, head: -90, legF: { th: 2, sh: 92 }, armN: { ua: 99, fa: 70 } },
      kf: [{ legN: { th: 2, sh: 90 }, hot: 0.25 }, { legN: { th: 0, sh: 6 }, hot: 1 }],
      cycle: tempo(2, 2, 2, 1, ['straighten', 'hold', 'lower', ''])
    },

    bridge: {
      name: 'glute bridge', muscles: 'glutes, hamstrings',
      setup: 'lie on your back with knees bent and feet flat, hip-width apart.',
      cues: ['press through the heels', 'lift the hips until shoulders, hips and knees line up', 'squeeze the glutes at the top, then lower slowly'],
      watch: 'ribs stay down. arching the lower back does not count as going higher.',
      hot: ['glute', 'ham'], props: [MAT_LONG],
      base: { shoulder: [150, 233], head: 180, legN: { ankle: [254, AM] } },
      kf: [{ lo: 180, up: 180, armN: { ua: 8, fa: 2 }, hot: 0.25 }, { lo: 150, up: 154, armN: { ua: 10, fa: 2 }, hot: 1 }],
      cycle: tempo(2, 2, 3, 1)
    },

    sl_bridge: {
      name: 'single-leg bridge', muscles: 'glutes, hamstrings',
      setup: 'lie on your back with knees bent. lift one foot off the floor.',
      cues: ['drive through the planted heel', 'lift until the hips are level with the knee', 'keep both hip bones pointing at the ceiling'],
      watch: 'if the hamstring cramps, bring the planted foot closer.',
      hot: ['glute', 'ham'], props: [MAT_LONG],
      base: { shoulder: [150, 233], head: 180, legN: { ankle: [252, AM] } },
      kf: [{ lo: 180, up: 180, armN: { ua: 8, fa: 2 }, legF: { th: -34, sh: -30 }, hot: 0.25 },
           { lo: 151, up: 155, armN: { ua: 10, fa: 2 }, legF: { th: -18, sh: -16 }, hot: 1 }],
      cycle: tempo(2, 2, 3, 1)
    },

    side_leg_lift: {
      name: 'side-lying leg lift', muscles: 'hip abductors (glute medius)', view: 'front', farSide: true, armsBack: true,
      setup: 'lie on your side with the top leg straight and in line with your body.',
      cues: ['lift the top leg with the toes pointing forward', 'stop at about 45 degrees', 'lower slowly'],
      watch: 'no rolling the hips back or turning the toes up to get higher.',
      hot: ['abdB'], props: [MAT_LONG],
      base: { pelvis: [214, 229], spine: 185, head: 185, legA: { th: 2, sh: 2 }, armA: { ua: 180, fa: 180 }, armB: { ua: 3, fa: 9 } },
      kf: [{ legB: { th: 5, sh: 5 }, hot: 0.3 }, { legB: { th: -30, sh: -30 }, hot: 1 }],
      cycle: tempo(2, 1, 3, 1)
    },

    calf_raise: {
      name: 'calf raise', muscles: 'calves', gear: 'chair',
      setup: 'stand behind a chair with your hands resting on it for balance.',
      cues: ['rise onto the balls of the feet', 'pause at the top', 'lower the heels slowly'],
      watch: 'weight stays over the big toes. no rolling to the outside of the foot.',
      hot: ['calf'], props: [{ t: 'chair', back: 224, front: 278, seatY: 207, backTop: 147 }],
      base: { lo: -88, up: -86, head: -88, armN: { hand: [221, 146] } },
      kf: [{ pelvis: [190, 147], legN: { toe: [212, F], ft: 0 }, hot: 0.25 }, { pelvis: [195, 138], legN: { toe: [212, F], ft: 32 }, hot: 1 }],
      cycle: tempo(2, 1, 3, 1, ['rise', 'hold', 'lower', ''])
    },

    sit_to_stand: {
      name: 'sit to stand', muscles: 'quadriceps, glutes', gear: 'chair',
      setup: 'sit toward the front of a chair with feet under the knees and arms crossed.',
      cues: ['lean forward until your nose is over your toes', 'stand up without using your hands', 'sit back down slowly. touch the seat, no dropping'],
      watch: 'knees track over the feet. they should not fall inward.',
      hot: ['quad', 'glute'], props: [{ t: 'chair', back: 148, front: 206, seatY: 207, backTop: 126 }],
      base: { legN: { ankle: [216, AF] } },
      kf: [{ pelvis: [176, 196], lo: -74, up: -68, head: -76, armN: { ua: 118, fa: -24 }, hot: 0.3 },
           { pelvis: [214, 147], lo: -90, up: -90, head: -90, armN: { ua: 110, fa: -38 }, hot: 1 }],
      cycle: tempo(2, 1, 3, 1, ['stand', 'tall', 'sit', ''])
    },

    mini_squat: {
      name: 'supported mini squat', muscles: 'quadriceps, glutes', gear: 'chair',
      setup: 'stand behind a chair with feet shoulder-width apart and hands resting on it.',
      cues: ['push the hips back and bend the knees a little', 'stop about a third of the way down', 'press through the heels to stand'],
      watch: 'chest stays up. no folding at the waist.',
      hot: ['quad', 'glute'], props: [{ t: 'chair', back: 226, front: 280, seatY: 207, backTop: 147 }],
      base: { legN: { ankle: [192, AF] }, armN: { hand: [222, 146] } },
      kf: [{ pelvis: [190, 147], lo: -88, up: -86, head: -88, hot: 0.3 }, { pelvis: [180, 160], lo: -77, up: -73, head: -80, hot: 1 }],
      cycle: tempo(3, 1, 2, 1, ['lower', 'hold', 'stand', ''])
    },

    step_up: Object.assign({
      name: 'step-up', muscles: 'quadriceps, glutes', gear: 'low step',
      setup: 'stand facing a low step with the working foot fully on it.',
      cues: ['press through the whole foot on the step', 'stand tall and tap the other foot beside it', 'lower back down slowly on the same leg'],
      watch: 'the leg on the step does the work. no pushing off the back foot.',
      hot: ['quad', 'glute'], cycle: tempo(2, 1, 3, 1, ['step up', 'tall', 'lower', ''])
    }, stepUp(230, false)),

    step_down: {
      name: 'slow step-down', muscles: 'quadriceps, glutes', gear: 'low step',
      setup: 'stand on a low step on the working leg, close to the front edge.',
      cues: ['bend the standing knee and reach the other heel toward the floor', 'tap the heel lightly with no weight on it', 'press back up through the standing leg'],
      watch: 'the standing knee points over the second toe. hips stay level.',
      hot: ['quad', 'glute'], props: [{ t: 'step', x0: 194, x1: 262, top: 230 }],
      base: { legN: { ankle: [240, 223] }, armN: CHEST },
      kf: [{ pelvis: [240, 127], lo: -90, up: -90, head: -90, legF: { ankle: [254, 218], ft: -5 }, hot: 0.3 },
           { pelvis: [236, 151], lo: -80, up: -76, head: -80, legF: { ankle: [270, 240], ft: -18 }, hot: 1 }],
      cycle: tempo(4, 1, 2, 1, ['lower', 'tap', 'rise', ''])
    },

    ham_curl: {
      name: 'standing hamstring curl', muscles: 'hamstrings', gear: 'chair',
      setup: 'stand tall holding a chair for balance.',
      cues: ['bend one knee and bring the heel toward the glute', 'keep the knees side by side', 'lower slowly'],
      watch: 'the thigh stays vertical. the hip should not swing forward.',
      hot: ['ham'], props: [{ t: 'chair', back: 226, front: 280, seatY: 207, backTop: 147 }],
      base: { pelvis: [190, 146], lo: -86, up: -84, head: -86, legF: { ankle: [192, AF] }, armN: { hand: [222, 146] } },
      kf: [{ legN: { th: 90, sh: 90 }, hot: 0.3 }, { legN: { th: 93, sh: 196 }, hot: 1 }],
      cycle: tempo(2, 1, 3, 1, ['curl', 'hold', 'lower', ''])
    },

    wall_sit: {
      name: 'wall sit', muscles: 'quadriceps', gear: 'wall', mode: 'hold',
      setup: 'lean your back on a wall with feet about two foot-lengths out, hip-width apart.',
      cues: ['slide down until the knees are bent about halfway', 'shins vertical, weight in the heels', 'hold and keep breathing'],
      watch: 'pain at the front of the knee means come up higher.',
      hot: ['quad'], props: [{ t: 'wall', x: 150 }],
      base: { lo: -90, up: -90, head: -90, legN: { ankle: [212, AF] }, armN: CHEST },
      kf: [{ pelvis: [164, 160], hot: 0.3 }, { pelvis: [164, 186], hot: 1 }]
    },

    split_squat: {
      name: 'split squat', muscles: 'quadriceps, glutes',
      setup: 'stand in a long stride with the back heel lifted and hands at your chest.',
      cues: ['drop straight down until the back knee is just above the floor', 'front foot stays flat', 'press through the front heel to rise'],
      watch: 'the front knee tracks over the toes. it should not cave inward.',
      hot: ['quad', 'glute'], props: [{ t: 'goblet', when: 'weights', front: true }],
      base: { lo: -86, up: -84, head: -86, legN: { ankle: [232, AF] }, legF: { toe: [150, F], ft: 50 }, armN: CHEST },
      kf: [{ pelvis: [194, 155], hot: 0.3 }, { pelvis: [192, 195], hot: 1 }],
      cycle: tempo(3, 1, 2, 1, ['lower', 'hold', 'rise', ''])
    },

    /* ---------------- glutes ---------------- */
    hip_thrust: {
      name: 'hip thrust', muscles: 'glutes', gear: 'bench or sofa',
      setup: 'sit with your shoulder blades against a bench, knees bent, feet flat. with weights, rest one on your hip crease.',
      cues: ['tuck the chin and drive through the heels', 'lift until the hips are level with the shoulders and knees', 'squeeze for a second, then lower under control'],
      watch: 'at the top the shins are vertical and the ribs are down. no arching.',
      hot: ['glute', 'ham'], props: [{ t: 'bench', x0: 96, x1: 151, top: 206 }, { t: 'db', at: 'lap', when: 'weights', front: true }],
      base: { shoulder: [151, 194], legN: { ankle: [255, AF] } },
      kf: [{ lo: 222, up: 218, head: 246, armN: { hand: [204, 214] }, hot: 0.3 }, { lo: 181, up: 179, head: 206, armN: { hand: [215, 181] }, hot: 1 }],
      cycle: tempo(2, 1, 3, 1, ['thrust', 'squeeze', 'lower', ''])
    },

    sl_hip_thrust: {
      name: 'single-leg hip thrust', muscles: 'glutes', gear: 'bench or sofa',
      setup: 'shoulder blades against a bench, one foot planted, the other knee pulled up.',
      cues: ['drive through the planted heel', 'lift until the hips are level', 'keep the hips square. no twisting toward the lifted leg'],
      watch: 'feel it in the glute of the planted leg. hamstring cramp means the foot is too far away.',
      hot: ['glute', 'ham'], props: [{ t: 'bench', x0: 96, x1: 151, top: 206 }],
      base: { shoulder: [151, 194], legN: { ankle: [253, AF] } },
      kf: [{ lo: 222, up: 218, head: 246, armN: { hand: [204, 214] }, legF: { th: -62, sh: 24 }, hot: 0.3 },
           { lo: 181, up: 179, head: 206, armN: { hand: [215, 181] }, legF: { th: -80, sh: 8 }, hot: 1 }],
      cycle: tempo(2, 1, 3, 1, ['thrust', 'squeeze', 'lower', ''])
    },

    bulgarian: {
      name: 'bulgarian split squat', muscles: 'glutes, quadriceps', gear: 'bench or sofa',
      setup: 'stand a stride in front of a bench and rest the top of the back foot on it.',
      cues: ['lean the chest forward a little and sit the hips back', 'lower until the front thigh is about level', 'drive through the front heel'],
      watch: 'most of your weight is on the front leg. the back leg is a kickstand.',
      hot: ['glute', 'quad'], props: [{ t: 'bench', x0: 90, x1: 146, top: 206 }, { t: 'goblet', when: 'weights', front: true }],
      base: { legN: { ankle: [226, AF] }, legF: { ankle: [130, 199], ft: 165 }, armN: CHEST },
      kf: [{ pelvis: [190, 154], lo: -80, up: -76, head: -80, hot: 0.3 }, { pelvis: [184, 190], lo: -70, up: -65, head: -72, hot: 1 }],
      cycle: tempo(3, 1, 2, 1, ['lower', 'hold', 'drive', ''])
    },

    rdl: {
      name: 'romanian deadlift', muscles: 'hamstrings, glutes', gear: 'weights',
      setup: 'stand tall holding weights in front of your thighs with soft knees.',
      cues: ['push the hips straight back', 'let the weights slide down the legs with a flat back', 'stop at mid-shin, then drive the hips forward'],
      watch: 'this is a hinge, so the knees stay soft and the back stays flat.',
      hot: ['ham', 'glute'], props: [{ t: 'db', when: 'weights', front: true }],
      base: { legN: { ankle: [202, AF] } },
      kf: [{ pelvis: [200, 147], lo: -90, up: -90, head: -90, armN: { ua: 89, fa: 89 }, hot: 0.3 },
           { pelvis: [181, 152], lo: -20, up: -13, head: -30, armN: { ua: 90, fa: 90 }, hot: 1 }],
      cycle: tempo(3, 1, 2, 1, ['hinge', 'stretch', 'stand', ''])
    },

    goblet_squat: {
      name: 'goblet squat', muscles: 'glutes, quadriceps', gear: 'one weight',
      setup: 'hold one weight against your chest. feet a little wider than the hips, toes turned out slightly.',
      cues: ['sit down between the heels', 'go as deep as you can with the heels down', 'stand by pushing the floor away'],
      watch: 'chest stays tall. knees follow the toes.',
      hot: ['glute', 'quad'], props: [{ t: 'goblet', when: 'weights', front: true }],
      base: { legN: { ankle: [200, AF] } },
      kf: [{ pelvis: [200, 147], lo: -90, up: -88, head: -90, armN: { hand: [215, 108] }, hot: 0.3 },
           { pelvis: [170, 204], lo: -64, up: -58, head: -66, armN: { hand: [212, 172] }, hot: 1 }],
      cycle: tempo(3, 1, 2, 1, ['sit', 'hold', 'stand', ''])
    },

    high_step_up: Object.assign({
      name: 'high step-up', muscles: 'glutes, quadriceps', gear: 'knee-high step or bench',
      setup: 'stand facing a knee-high step with the working foot fully on it. hold a weight at your chest if you have one.',
      cues: ['lean the chest forward a little', 'drive through the heel on the step until you stand tall', 'take three seconds to lower'],
      watch: 'no bouncing off the floor. the top leg lifts you.',
      hot: ['glute', 'quad'], cycle: tempo(2, 1, 3, 1, ['step up', 'tall', 'lower', ''])
    }, stepUp(210, true)),

    kickback: {
      name: 'quadruped kickback', muscles: 'glutes',
      setup: 'on hands and knees, wrists under shoulders and knees under hips.',
      cues: ['keep the knee bent and press the sole toward the ceiling', 'stop when the thigh is level with your back', 'lower without touching down'],
      watch: 'the lower back stays still. all the movement is at the hip.',
      hot: ['glute'], props: [{ t: 'mat', x0: 96, x1: 262 }],
      base: quadruped,
      kf: [{ hot: 0.3 }, { legN: { th: 176, sh: 266, ft: 176 }, hot: 1 }],
      cycle: tempo(2, 1, 2, 1, ['press', 'squeeze', 'lower', ''])
    },

    band_walk: {
      name: 'lateral band walk', muscles: 'hip abductors (glute medius)', gear: 'loop band', view: 'front',
      setup: 'loop a band around the ankles or above the knees and sit into a quarter squat.',
      cues: ['step sideways against the band', 'follow with the other foot and keep tension on the band', 'stay low the whole time'],
      watch: 'toes point forward. shoulders stay level.',
      hot: ['abdA', 'abdB'], props: [{ t: 'band', front: true }],
      base: { spine: -90, armA: { ua: 128, fa: 30 }, armB: { ua: 52, fa: 150 } },
      kf: [{ pelvis: [186, 156], legA: { ankle: [172, AF], ft: 98 }, legB: { ankle: [200, AF], ft: 82 }, hot: 0.4 },
           { pelvis: [199, 157], legA: { ankle: [172, AF], ft: 98 }, legB: { ankle: [226, AF], ft: 82 }, hot: 1 },
           { pelvis: [212, 156], legA: { ankle: [198, AF], ft: 98 }, legB: { ankle: [226, AF], ft: 82 }, hot: 0.4 }],
      cycle: [{ to: 1, s: 1.4, say: 'step out' }, { to: 2, s: 1.4, say: 'follow' }, { to: 1, s: 1.4, say: 'step back' }, { to: 0, s: 1.4, say: 'follow' }]
    },

    /* ---------------- ribs and deep core ---------------- */
    breathing: {
      name: '90/90 breathing', muscles: 'diaphragm, deep abdominals', gear: 'chair or box', mode: 'breaths', armsBack: true,
      setup: 'lie on your back with your calves on a chair or box, hips and knees at 90 degrees. rest your hands on your lower ribs.',
      cues: ['breathe in through the nose and feel the ribs widen into your hands', 'breathe out slowly through the mouth until the ribs drop down and in', 'pause for a second before the next breath'],
      watch: 'shoulders stay heavy. the lower back stays on the floor.',
      hot: ['ribs', 'belt'], props: [MAT_LONG, { t: 'step', x0: 208, x1: 274, top: 190 }],
      base: { pelvis: [196, 233], lo: 180, up: 180, head: 180, legN: { th: -90, sh: 0 }, armN: { hand: [171, 213] } },
      kf: [{ breath: 0, belly: -0.45, hot: 1 }, { breath: 1, belly: 0.35, hot: 0.35 }],
      cycle: [{ to: 1, s: 4, say: 'in through the nose' }, { to: 0, s: 7, say: 'long breath out' }, { to: 0, s: 2, say: 'wait' }]
    },

    dead_bug: {
      name: 'dead bug', muscles: 'deep abdominals, obliques',
      setup: 'lie on your back with arms straight up and hips and knees at 90 degrees.',
      cues: ['breathe out and lower one arm and the opposite leg', 'stop before the lower back lifts off the floor', 'bring them back, then switch sides'],
      watch: 'if the ribs pop up, shorten the reach.',
      hot: ['abs'], props: [MAT_LONG],
      base: { pelvis: [200, 233], lo: 180, up: 180, head: 180,
              legN: { th: -90, sh: 0 }, legF: { th: -90, sh: 0 }, armN: { ua: -90, fa: -90 }, armF: { ua: -90, fa: -90 } },
      kf: [{ hot: 0.4, breath: 0.8 },
           { armN: { ua: -168, fa: -168 }, legF: { th: -14, sh: -10 }, hot: 1, breath: 0 },
           { armF: { ua: -168, fa: -168 }, legN: { th: -14, sh: -10 }, hot: 1, breath: 0 }],
      cycle: [{ to: 1, s: 3, say: 'reach and breathe out' }, { to: 0, s: 2.5, say: 'return' }, { to: 2, s: 3, say: 'other side' }, { to: 0, s: 2.5, say: 'return' }]
    },

    draw_in: {
      name: 'draw-in hold', muscles: 'transverse abdominis', holdNote: '10 sec holds',
      setup: 'on hands and knees with a flat back.',
      cues: ['breathe all the way out', 'pull the navel up toward the spine without moving the back', 'hold, then let the belly go and breathe in'],
      watch: 'small sips of air are fine during the hold. stop if you feel lightheaded.',
      hot: ['belt'], props: [{ t: 'mat', x0: 96, x1: 262 }],
      base: quadruped,
      kf: [{ belly: 0.55, breath: 0.7, hot: 0.3 }, { belly: -1, breath: 0, hot: 1 }],
      cycle: [{ to: 1, s: 3, say: 'breathe out' }, { to: 1, s: 10, say: 'draw in and hold' }, { to: 0, s: 3, say: 'release' }, { to: 0, s: 2, say: 'breathe' }]
    },

    bear_hold: {
      name: 'bear hold', muscles: 'deep abdominals, obliques', mode: 'hold', breathe: true,
      setup: 'on hands and knees with toes tucked under.',
      cues: ['lift the knees an inch off the floor', 'keep the back flat like a table', 'breathe out long and slow while you hold'],
      watch: 'hips stay level with the shoulders. no piking up.',
      hot: ['abs'], props: [{ t: 'mat', x0: 96, x1: 262 }],
      base: { head: 8, armN: { ua: 90, fa: 90 } },
      kf: [{ pelvis: [165, 190], lo: -5, up: -5, legN: { th: 90, sh: 193, ft: 100 }, hot: 0.3 },
           { pelvis: [166, 183], lo: 2, up: 2, legN: { th: 88, sh: 185, ft: 100 }, hot: 1 }]
    },

    plank: {
      name: 'forearm plank', muscles: 'abdominals, glutes', mode: 'hold', breathe: true,
      setup: 'forearms on the floor, elbows under shoulders, legs straight behind you.',
      cues: ['squeeze the glutes and tuck the tailbone slightly', 'pull the ribs down toward the hips', 'breathe out slowly and hold the line'],
      watch: 'a sagging lower back means the set is over.',
      hot: ['abs', 'glute'], props: [{ t: 'mat', x0: 62, x1: 290 }],
      base: { shoulder: [238, 210], head: 4, legN: { th: 172, sh: 172, ft: 100 }, armN: { ua: 90, fa: 0 } },
      kf: [{ lo: -3, up: -9, hot: 0.5 }, { lo: -7, up: -5, hot: 1 }]
    },

    wall_reach: {
      name: 'wall reach', muscles: 'abdominals, serratus', gear: 'wall',
      setup: 'stand with your back and head on a wall, feet a step forward, knees soft.',
      cues: ['breathe out and feel the lower ribs settle against the wall', 'raise both arms overhead without the ribs leaving the wall', 'lower and breathe in'],
      watch: 'go only as high as you can with the ribs down.',
      hot: ['ribs', 'abs'], props: [{ t: 'wall', x: 150 }],
      base: { pelvis: [164, 150], lo: -90, up: -90, head: -90, legN: { ankle: [186, AF] } },
      kf: [{ armN: { ua: 16, fa: 6 }, breath: 0.8, hot: 0.3 }, { armN: { ua: -84, fa: -92 }, breath: 0, hot: 1 }],
      cycle: tempo(3, 1, 3, 1, ['reach and breathe out', 'hold', 'lower', ''])
    }
  };

  /* Two standing figures for the rib track: flared ribs next to stacked ribs. */
  var STACK = {
    flared: { hot: ['ribs'], kf: [{ pelvis: [0, 147], lo: -73, up: -109, head: -86, legN: { ankle: [-2, AF] }, armN: { ua: 104, fa: 86 }, breath: 0.9, hot: 1 }] },
    stacked: { hot: ['ribs', 'belt'], kf: [{ pelvis: [0, 147], lo: -90, up: -90, head: -90, legN: { ankle: [2, AF] }, armN: { ua: 94, fa: 86 }, breath: 0.2, hot: 1 }] }
  };

  /* The standing figure on the home screen. */
  var MAP = {
    view: 'front',
    kf: [{ pelvis: [200, 150], spine: -90, legA: { ankle: [186, AF], ft: 100 }, legB: { ankle: [214, AF], ft: 80 },
           armA: { ua: 101, fa: 95 }, armB: { ua: 79, fa: 85 } }]
  };

  Object.keys(EX).forEach(function (id) {
    var e = EX[id];
    e.id = id;
    e.mode = e.mode || 'reps';
    if (!e.cycle) e.cycle = HOLD;
  });

  root.EXERCISES = EX;
  root.FIGURES = { stack: STACK, map: MAP };
})(typeof window !== 'undefined' ? window : globalThis);
