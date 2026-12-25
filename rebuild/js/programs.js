/*
  programs.js
  The three tracks, their session plans, and the sources behind them.
  A plan item: { ex, sets, reps | hold (seconds), each (per leg), rest (seconds), load (track weight) }
*/
(function (root) {
  'use strict';

  var SOURCES = {
    aaos: {
      title: 'Knee Conditioning Program',
      by: 'American Academy of Orthopaedic Surgeons, OrthoInfo',
      url: 'https://www.orthoinfo.org/bodypart/kneelower-leg/knee-conditioning-program',
      used: 'which muscles and exercise types to train, the warm-up, the 4 to 6 week run and 2 to 3 days a week after that'
    },
    aaosPain: {
      title: 'Knee Exercises',
      by: 'American Academy of Orthopaedic Surgeons, OrthoInfo',
      url: 'https://www.orthoinfo.org/staying-healthy/knee-exercises',
      used: 'the pain rule: effort can be uncomfortable, pain means stop'
    },
    uhdb: {
      title: 'Intermediate stage knee rehabilitation',
      by: 'University Hospitals of Derby and Burton NHS Foundation Trust',
      url: 'https://uhdb.nhs.uk/knee-rehabilitation--stage',
      used: 'sets and reps for weight-bearing strength work'
    },
    wwl: {
      title: 'Knee Loading Program',
      by: 'Wrightington, Wigan and Leigh NHS, MSK Physiotherapy Services',
      url: 'https://www.wwl.nhs.uk/pdfreader/accessiblePDF/cnv-wwl-68ca8bce90c486.76092565',
      used: 'the 2-hour soreness check and cutting reps when soreness lingers'
    },
    plotkin: {
      title: 'Hip thrust and back squat training elicit similar gluteus muscle hypertrophy and transfer similarly to the deadlift',
      by: 'Plotkin et al., Frontiers in Physiology, 2023',
      url: 'https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2023.1279170/full',
      used: 'thrusts and squats grew the glutes about equally over 9 weeks'
    },
    acsm: {
      title: '2026 resistance training guidelines',
      by: 'American College of Sports Medicine, position stand summary',
      url: 'https://acsm.org/resistance-training-guidelines-update-2026/',
      used: 'about 10 sets per muscle group a week for growth, each muscle trained at least twice a week, home and bodyweight training counts'
    },
    brookbush: {
      title: 'Rib flare assessment: the myth of flared ribs',
      by: 'Brookbush Institute, evidence review',
      url: 'https://brookbushinstitute.com/articles/rib-flare-assessment-the-myth-of-flared-ribs',
      used: 'judging rib flare by eye is unreliable and has not been tied to injury'
    },
    fitcraft: {
      title: 'Rib flare guide',
      by: 'FitCraft',
      url: 'https://getfitcraft.com/guides/rib-flare',
      used: 'no trial has shown breathing drills change resting rib angle, and when to see a clinician'
    }
  };

  var PROGRAMS = {

    knee: {
      id: 'knee', name: 'knee strength', kind: 'rehab', meta: '3 levels, under 30 minutes',
      line: 'stronger quads, hamstrings, glutes and calves take load off the joint.',
      evidence: 3,
      evidenceNote: 'built from the exercise types in orthopedic and nhs physiotherapy knee programs.',
      about: [
        'the muscles around the knee are its shock absorbers. as they get stronger, the joint itself takes less stress.',
        'start at level 1 even if it feels easy. move up when every set feels controlled and any soreness settles within 2 hours, two sessions in a row.'
      ],
      rule: 'effort can feel uncomfortable. pain is different. if a move hurts, stop it. if soreness lasts more than 2 hours after you finish, do fewer reps next time.',
      first: 'after an injury or surgery, or if the knee swells, locks or gives way, have a doctor or physical therapist confirm the plan first.',
      schedule: '3 sessions a week with a rest day between. run it for 4 to 6 weeks, then keep 2 or 3 a week to hold the strength.',
      warmup: '5 to 10 minutes of walking or easy cycling.',
      rest: 30,
      choice: { key: 'level', label: 'level', options: [
        { id: 'l1', name: '1', note: 'foundation. floor and chair work, low load on the joint.' },
        { id: 'l2', name: '2', note: 'weight-bearing. standing work with support nearby.' },
        { id: 'l3', name: '3', note: 'load and control. single-leg strength and slow lowering.' }
      ] },
      plans: {
        l1: [
          { ex: 'quad_set', sets: 1, reps: 8, each: true },
          { ex: 'slr', sets: 2, reps: 10, each: true },
          { ex: 'knee_ext', sets: 2, reps: 10, each: true },
          { ex: 'bridge', sets: 2, reps: 10 },
          { ex: 'side_leg_lift', sets: 2, reps: 10, each: true },
          { ex: 'calf_raise', sets: 2, reps: 10 }
        ],
        l2: [
          { ex: 'sit_to_stand', sets: 3, reps: 10 },
          { ex: 'mini_squat', sets: 2, reps: 10 },
          { ex: 'step_up', sets: 2, reps: 8, each: true },
          { ex: 'ham_curl', sets: 2, reps: 8, each: true },
          { ex: 'bridge', sets: 2, reps: 10 },
          { ex: 'calf_raise', sets: 2, reps: 10 },
          { ex: 'wall_sit', sets: 3, hold: 20 }
        ],
        l3: [
          { ex: 'split_squat', sets: 3, reps: 8, each: true },
          { ex: 'step_down', sets: 2, reps: 8, each: true },
          { ex: 'sl_bridge', sets: 2, reps: 8, each: true },
          { ex: 'band_walk', sets: 2, reps: 10 },
          { ex: 'wall_sit', sets: 3, hold: 40 },
          { ex: 'calf_raise', sets: 2, reps: 12 }
        ]
      },
      sources: ['aaos', 'aaosPain', 'uhdb', 'wwl']
    },

    glutes: {
      id: 'glutes', name: 'glute growth', kind: 'build', meta: '2 sessions, with or without weights',
      line: 'two sessions built around hip thrusts and squats, the lifts with trial evidence.',
      evidence: 3,
      evidenceNote: 'exercise choice follows a randomized trial. weekly volume follows the 2026 acsm position stand.',
      about: [
        'glutes grow from hard sets repeated every week. pick a load or a variation that makes the last 2 reps of each set slow.',
        'in a 9-week trial, hip thrusts and squats grew the glutes about equally. this plan alternates both and adds single-leg and hinge work.',
        'when every set reaches the target reps, add weight or reps next time. that progression is the program.'
      ],
      rule: 'growth also needs enough protein and enough sleep.',
      schedule: '2 sessions a week to start, a then b, with at least a day between. the 2026 acsm guidance points to about 10 sets per muscle a week, trained at least twice. two sessions here clear that.',
      warmup: '5 minutes of brisk walking, then one easy set of glute bridges.',
      rest: 75,
      choice: { key: 'gear', label: 'equipment', options: [
        { id: 'body', name: 'no weights', note: 'single-leg versions make bodyweight hard enough.' },
        { id: 'weights', name: 'weights', note: 'dumbbells, a kettlebell or a barbell. the app remembers your loads.' }
      ] },
      days: ['A', 'B'],
      plans: {
        'body-A': [
          { ex: 'sl_hip_thrust', sets: 3, reps: 10, each: true, rest: 60 },
          { ex: 'bulgarian', sets: 3, reps: 10, each: true, rest: 60 },
          { ex: 'side_leg_lift', sets: 2, reps: 12, each: true, rest: 30 },
          { ex: 'bridge', sets: 1, reps: 20 }
        ],
        'body-B': [
          { ex: 'high_step_up', sets: 3, reps: 10, each: true, rest: 60 },
          { ex: 'split_squat', sets: 2, reps: 10, each: true, rest: 60 },
          { ex: 'kickback', sets: 2, reps: 15, each: true, rest: 30 },
          { ex: 'sl_bridge', sets: 2, reps: 10, each: true, rest: 45 }
        ],
        'weights-A': [
          { ex: 'hip_thrust', sets: 3, reps: 10, load: true, rest: 90 },
          { ex: 'bulgarian', sets: 2, reps: 8, each: true, load: true, rest: 75 },
          { ex: 'rdl', sets: 3, reps: 10, load: true, rest: 75 },
          { ex: 'side_leg_lift', sets: 2, reps: 15, each: true, rest: 30 }
        ],
        'weights-B': [
          { ex: 'goblet_squat', sets: 3, reps: 10, load: true, rest: 90 },
          { ex: 'high_step_up', sets: 2, reps: 10, each: true, load: true, rest: 75 },
          { ex: 'sl_hip_thrust', sets: 2, reps: 10, each: true, rest: 60 },
          { ex: 'kickback', sets: 2, reps: 15, each: true, rest: 30 }
        ]
      },
      sources: ['plotkin', 'acsm']
    },

    ribs: {
      id: 'ribs', name: 'rib flare + core', kind: 'control', meta: 'daily, about 12 minutes',
      line: 'breathing and deep core work for ribs that sit down, not out.',
      evidence: 1,
      evidenceNote: 'no trial has shown these drills change how the ribs sit at rest, and judging rib flare by eye is unreliable. the drills are low risk and do train breathing and core control.',
      about: [
        'no exercise makes the rib cage smaller. bone does not shrink.',
        'what you can train is position. a full breath out and a stronger deep core help the lower ribs sit down over the pelvis, where a flared rib cage tips up at the front.',
        'the bigger visual lever is proportion. building the glutes changes how the waist and ribs read, so pair this with the glute plan.'
      ],
      first: 'see a clinician if only one side flares, if it hurts, or if the breastbone looks sunken.',
      schedule: 'about 12 minutes. do it daily, or straight after a strength session.',
      rest: 20,
      plans: {
        daily: [
          { ex: 'breathing', sets: 1, reps: 6 },
          { ex: 'dead_bug', sets: 2, reps: 5 },
          { ex: 'draw_in', sets: 1, reps: 5 },
          { ex: 'bear_hold', sets: 3, hold: 20 },
          { ex: 'plank', sets: 2, hold: 25 },
          { ex: 'wall_reach', sets: 2, reps: 8 }
        ]
      },
      sources: ['brookbush', 'fitcraft']
    }
  };

  root.PROGRAMS = PROGRAMS;
  root.SOURCES = SOURCES;
  root.PROGRAM_ORDER = ['ribs', 'glutes', 'knee'];   // top to bottom on the body
})(typeof window !== 'undefined' ? window : globalThis);
