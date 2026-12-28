# Touchline

A simple football manager for Android phones: pick a formation, a style and three instructions, see in plain words why they suit the opponent or not, and watch the match from above. Four divisions, promotion and relegation, buying and selling. No ads, no purchases, works offline. Play: https://alecfleurs.github.io/touchline/

The game is `index.html` with `src/two-ui.js` (screens), `src/two.js` (2D match), `src/g2.js` (rules) and `two.css`. The older, bigger game with 3D matches is kept as `classic.html` with its own save. Both use the match engine in `src/sim.js`.

No build step: serve the folder and open `index.html`. `npm test` runs the checks. `node tools/two.js 240` measures how much tactics decide in the new game, `node tools/bench.js 200` compares match averages with real football (LV=9.6 sets the level), `node tools/plans.js 120` plays tactics against each other, `node tools/switch.js 150` tests one tactical switch at a time, `node tools/career.js 6 2` simulates whole careers.

Idea by Aleksandar Cvetković. Built together by him and Claude (Anthropic). All clubs, players and sponsors are invented. Three.js is MIT licensed (see `lib/three-LICENSE`), the Saira fonts are under the SIL Open Font License.

In the older game players move by motion matching: `src/moves.js` holds five and a half minutes of real movement from the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, created with funding from NSF EIA-0196217), via the BVH conversion by B. Hahne. `tools/mocap/db.py` builds it, `src/plan.js` smooths the paths, `src/motion.js` picks and joins the movements and keeps standing feet still.
