CREATE TABLE rooms (
  id TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL,
  yy TEXT NOT NULL DEFAULT '',
  host TEXT NOT NULL,
  heat INTEGER NOT NULL DEFAULT 0 CHECK (heat >= 0),
  players INTEGER NOT NULL DEFAULT 1 CHECK (players BETWEEN 1 AND 10),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  closed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX rooms_expiration ON rooms (expires_at);
CREATE INDEX rooms_code_expiration ON rooms (code, expires_at);
CREATE INDEX rooms_host_expiration ON rooms (host, expires_at);
