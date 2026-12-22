# Open-source mini games

These games are bundled locally in Kievit Go and do not load a game library or game assets from a third-party server at runtime. Both use a small shared Supabase score table; the one-time setup is supplied separately as `Supabase-V1.090-arcade-leaderboards.sql`.

- **Snake** — based on [Snake-Game-JS](https://github.com/heissanjay/Snake-Game-JS), MIT License, upstream commit `5c8a3ed`. Dutch compact embed; touch direction buttons, three speeds, and a top-five board per speed added. The upstream MIT license is kept in `snake/LICENSE.md`.
- **2048** — [Gabriele Cirulli's 2048](https://github.com/gabrielecirulli/2048), MIT License, upstream commit `478b6ec`. Game logic and original styling are retained; visible interface text is translated to Dutch, with a named top-five board added. The upstream MIT license is kept in `2048/LICENSE.txt`.
