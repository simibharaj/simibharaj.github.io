# rebuild

guided rehab and strength sessions in the browser. pick a goal and follow an animated figure while it counts your reps and your rest.

live at [simibharaj.me/rebuild](https://simibharaj.me/rebuild/)

no accounts, no tracking, no build step. it installs to a phone home screen and runs offline.

## why

in a 2026 ohio state survey of 1,006 americans, 76% said they did not finish all of their at-home physical therapy exercises. the top reasons were forgetting and not having time. ([medical economics](https://www.medicaleconomics.com/view/patients-aren-t-doing-their-physical-therapy-homework))

a printed handout cannot show tempo and cannot count. rebuild does both, so the only job left is the exercise.

## what it does

- **goal picker.** a standing figure with each goal pinned to the body.
- **animated form diagrams.** 28 moves. the working muscle is the only thing in color, and it brightens as it loads.
- **guided sessions.** countdown, rep count at a set tempo, hold timers, rest timers and leg switches. one tap per move.
- **hands-free.** optional voice counting and beeps. the screen stays awake during a session.
- **honest evidence labels.** each track shows how much proof stands behind it and links its sources.
- **progress.** sessions per week, the level you are on, and the loads you used last time. saved in the browser only.
- **light enough for an old phone.** the first visit loads about 140 kb with no images and no libraries. after that it opens from a saved copy, even with no signal. the figure runs at 30 frames a second and redraws only when the pose changes.

## the three tracks

| track | what it is | evidence |
| --- | --- | --- |
| knee strength | three levels, from floor work to single-leg control | strong |
| glute growth | two alternating sessions, with or without weights | strong |
| rib flare + core | a 12 minute breathing and deep core session | thin |

the rib track says so up front: no exercise makes the rib cage smaller, and no trial has shown that breathing drills change how the ribs sit at rest. it trains breathing and core control, and it says what it cannot promise.

## how the figure works

there are no images and no libraries. every diagram is drawn from numbers.

- a pose is a small object: a pinned point, some joint angles, and optional foot or hand targets.
- `rig.js` turns a pose into joints, then into svg. planted feet and placed hands use a two-bone reach, so a foot stays on the floor while the hips move.
- an exercise is two or three poses plus a tempo. the app blends between them, which is why one definition gives the thumbnail, the demo and the guided set.
- each body layer is drawn outline first and fill second, so overlapping limb segments merge into one clean silhouette.

a move looks like this:

```js
bridge: {
  name: 'glute bridge', muscles: 'glutes, hamstrings',
  hot: ['glute', 'ham'],                       // what to highlight
  base: { shoulder: [150, 233], head: 180, legN: { ankle: [254, 239] } },
  kf: [
    { lo: 180, up: 180, hot: 0.25 },           // down
    { lo: 150, up: 154, hot: 1 }               // up
  ],
  cycle: tempo(2, 2, 3, 1)                     // lift, hold, lower, pause
}
```

## files

```
index.html
css/app.css          look and layout. the tokens at the top change the whole look
js/rig.js            the posable figure: pose in, svg out
js/exercises.js      the 28 moves: words and poses
js/programs.js       the tracks, session plans and sources
js/app.js            screens, the guided session, sound, saved progress
sw.js                offline copy
manifest.webmanifest home screen install
og.png               the picture shown when the link is shared
fonts/               jost, under the sil open font license
```

## run it

it is static files. open `index.html`, or serve the folder:

```
python3 -m http.server 8000
```

it is hosted from the `rebuild/` folder of the simibharaj.github.io repo. phones keep a saved copy and refresh it in the background, so a change shows up the second time the app is opened after it goes live.

## change it

- **look.** edit the tokens at the top of `css/app.css`: paper, ink, accent and the figure colors. the in-app look panel switches the accent and the figure style.
- **add a move.** add an entry to `js/exercises.js`, then reference it from a plan in `js/programs.js`. `#library` shows every move so you can check the pose.
- **add a track.** add a block to `js/programs.js` with its plans and sources, and a pin for it in `app.js`.

## sources

- american academy of orthopaedic surgeons, [knee conditioning program](https://www.orthoinfo.org/bodypart/kneelower-leg/knee-conditioning-program) and [knee exercises](https://www.orthoinfo.org/staying-healthy/knee-exercises)
- university hospitals of derby and burton nhs, [intermediate stage knee rehabilitation](https://uhdb.nhs.uk/knee-rehabilitation--stage)
- wrightington, wigan and leigh nhs, [knee loading program](https://www.wwl.nhs.uk/pdfreader/accessiblePDF/cnv-wwl-68ca8bce90c486.76092565)
- plotkin et al. 2023, [hip thrust and back squat training elicit similar gluteus muscle hypertrophy](https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2023.1279170/full)
- american college of sports medicine, [2026 resistance training guidelines](https://acsm.org/resistance-training-guidelines-update-2026/)
- brookbush institute, [rib flare assessment](https://brookbushinstitute.com/articles/rib-flare-assessment-the-myth-of-flared-ribs)
- fitcraft, [rib flare guide](https://getfitcraft.com/guides/rib-flare)

## safety

this is general exercise guidance. it is not medical care and it does not know your history. after an injury or surgery, have a doctor or physical therapist confirm the plan. if something hurts, stop.
