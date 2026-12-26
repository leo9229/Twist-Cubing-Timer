-- Run in Cloudflare D1 console for twist-db
CREATE TABLE IF NOT EXISTS twist_accounts (
 uid TEXT PRIMARY KEY,
 credential TEXT NOT NULL UNIQUE,
 nickname TEXT NOT NULL,
 rev INTEGER NOT NULL DEFAULT 0,
 snapshot TEXT NOT NULL DEFAULT '{"sessions":[],"solves":[]}'
);
CREATE TABLE IF NOT EXISTS twist_rooms (
 code TEXT PRIMARY KEY,
 data TEXT NOT NULL,
 expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS twist_rooms_expires ON twist_rooms(expires);
CREATE TABLE IF NOT EXISTS twist_battle_queue (
 uid TEXT PRIMARY KEY REFERENCES twist_accounts(uid) ON DELETE CASCADE,
 mode TEXT NOT NULL CHECK(mode IN ('regular','smart')),
 joined_at INTEGER NOT NULL,
 room_code TEXT
);
CREATE INDEX IF NOT EXISTS twist_battle_waiting ON twist_battle_queue(mode,joined_at) WHERE room_code IS NULL;
