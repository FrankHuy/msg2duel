-- Existing codes remain duel rooms, including four-digit ones.
ALTER TABLE rooms ADD COLUMN kind TEXT NOT NULL DEFAULT 'duel'
  CHECK (kind IN ('duel', 'match') AND (
    kind = 'duel' OR (players <= 5 AND code GLOB '[0-9][0-9][0-9][0-9]')
  ));
