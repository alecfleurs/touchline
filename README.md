# Touchline

A football manager for Android phones, tablets and Folds. Formation, style, instructions, player duties, training, tired legs, injuries, bans and substitutions decide the result, and the game shows how much each of them counted. Matches are seen from above: shapes and passes between chances, the real move at every chance. Four divisions, promotion and relegation, buying and selling. No ads, no purchases, works offline. Play: https://alecfleurs.github.io/touchline/

No build step: serve the folder and open `index.html`. `src/ui.js` holds the screens, `src/view.js` the 2D match, `src/game.js` the rules and the league, `src/sim.js` the match engine, `src/plan.js` smooth paths, `src/why.js` the reasons for a result.

`npm test` runs the checks. `node tools/season.js 12` lets a careful, an average and a careless manager play whole seasons, `node tools/tactics.js 240` measures how much plans decide, `node tools/orders.js` whether men obey their orders, `node tools/balance.js` whether an order is too strong.

Idea by Aleksandar Cvetković. Built together by him and Claude (Anthropic). All clubs and players are invented. The Saira fonts are under the SIL Open Font License.
