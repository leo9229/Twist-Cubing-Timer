CREATE TABLE IF NOT EXISTS twist_battle_queue (
 uid UUID PRIMARY KEY REFERENCES twist_accounts(uid) ON DELETE CASCADE,
 mode TEXT NOT NULL CHECK (mode IN ('regular','smart')),
 joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 room_code TEXT
);
CREATE INDEX IF NOT EXISTS twist_battle_queue_waiting ON twist_battle_queue (mode,joined_at) WHERE room_code IS NULL;
