# Touchline

A football manager game for Android phones: four divisions, a cup and a Champions League, training, academy, auctions and transfers, facilities, finances, your own colours and badge, and matches in 3D. No ads, no purchases, works offline. Play: https://alecfleurs.github.io/touchline/

No build step: serve the folder and open `index.html`. `npm test` runs the checks. `node tools/bench.js 200` compares match averages with real football (LV=9.6 sets the level), `node tools/plans.js 120` plays tactics against each other, `node tools/switch.js 150` tests one tactical switch at a time, `node tools/career.js 6 2` simulates whole careers.

Idea by Aleksandar Cvetković. Built together by him and Claude (Anthropic). All clubs, players and sponsors are invented. Three.js is MIT licensed (see `lib/three-LICENSE`), the Saira fonts are under the SIL Open Font License.

Players move by motion matching: `src/moves.js` holds five and a half minutes of real movement from the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, created with funding from NSF EIA-0196217), via the BVH conversion by B. Hahne. `tools/mocap/db.py` builds it, `src/plan.js` smooths the paths, `src/motion.js` picks and joins the movements and keeps standing feet still.
