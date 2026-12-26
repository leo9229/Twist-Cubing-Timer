CREATE TABLE IF NOT EXISTS twist_accounts (
 uid uuid PRIMARY KEY, credential text NOT NULL UNIQUE, nickname text NOT NULL,
 snapshot jsonb NOT NULL DEFAULT '{"sessions":[],"solves":[]}', rev int NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS twist_rooms (
 code text PRIMARY KEY, data jsonb NOT NULL, expires timestamptz NOT NULL DEFAULT now()+interval '7 days'
);
