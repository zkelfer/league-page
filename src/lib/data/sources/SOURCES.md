Source: Kaggle — engrrizwan/fantasy-football-draft-rankings-2026
Expert consensus 2026 draft rankings (BEST/WORST/AVG/STD over expert boards).
Used as the 3rd blended ranking source (inverted AVG rank) in the projection engine.
Refresh: re-download the dataset and replace this CSV, then run `npm run projection:generate`.

Source: Kaggle — flynn28/madden-26-week-15-player-ratings
Madden NFL 26 player ratings (2015 players). We use the `injury` rating (higher =
more durable; range 74-99), plus age/position/stamina/toughness, to drive the
per-player injury model in the Monte Carlo season simulation. Mapped by name.
Refresh: re-download the dataset and replace this CSV, then `npm run projection:generate`.
