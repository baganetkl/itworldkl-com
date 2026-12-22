CREATE TABLE IF NOT EXISTS shout_messages (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 1 AND 32),
  message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 500),
  likes INTEGER NOT NULL DEFAULT 0 CHECK(likes >= 0),
  status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('published','hidden')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_shout_messages_status_created ON shout_messages(status, created_at DESC);