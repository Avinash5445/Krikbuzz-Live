CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  email         VARCHAR(254) NOT NULL UNIQUE,
  name          VARCHAR(80)  NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  role          VARCHAR(10)  NOT NULL CHECK (role IN ('fan','admin'))
);

CREATE TABLE IF NOT EXISTS matches (
  id     VARCHAR(40) PRIMARY KEY,
  team_a VARCHAR(60) NOT NULL,
  team_b VARCHAR(60) NOT NULL
);
CREATE TABLE IF NOT EXISTS deliveries (
  id           BIGSERIAL PRIMARY KEY,
  match_id     VARCHAR(40) NOT NULL REFERENCES matches(id),
  seq          BIGINT  NOT NULL,
  game         INT     NOT NULL,
  innings      INT     NOT NULL,
  over_no      INT     NOT NULL,
  batting_team VARCHAR(60) NOT NULL,
  runs         INT     NOT NULL,
  extra        VARCHAR(8),
  wicket       BOOLEAN NOT NULL,
  score        INT     NOT NULL,
  wickets      INT     NOT NULL,
  legal_balls  INT     NOT NULL,
  target       INT,
  UNIQUE (match_id, seq)
);
INSERT INTO matches VALUES ('demo', 'Comets', 'Falcons') ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS predictions (
  id       BIGSERIAL PRIMARY KEY,
  user_id  BIGINT NOT NULL REFERENCES users(id),
  match_id VARCHAR(40) NOT NULL REFERENCES matches(id),
  game     INT NOT NULL,
  innings  INT NOT NULL,
  over_no  INT NOT NULL,
  bucket   VARCHAR(5) NOT NULL CHECK (bucket IN ('0-5','6-10','11+')),
  points   INT,
  UNIQUE (user_id, match_id, game, innings, over_no)
);

ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS commentary VARCHAR(300);
