# Kirill's chess coach site

Game reviews, opponent preparation and questions to the coach. Static site (GitHub Pages).

- `index.html`: home page, list of questions and answers (`answers.json`)
- `review-*.html`, `prep-*.html`: game reviews and opponent prep
- `coach.js`: "try your own move" (engine in the browser) and voice questions
- `engine/`: Stockfish.js (https://github.com/nmrugg/stockfish.js), GPLv3, see `engine/COPYING.txt`
- `vendor/chess.js`: chess.js (https://github.com/jhlywa/chess.js), BSD-2-Clause
- `pieces/`: Staunty piece set by sadsnake1 (from lichess-org/lila), CC BY-NC-SA 4.0
