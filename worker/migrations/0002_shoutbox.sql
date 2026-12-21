-- Persistent public Shoutbox storage for the ITWORLDKL API Worker.
CREATE TABLE IF NOT EXISTS shout_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author TEXT NOT NULL DEFAULT 'Guest' CHECK (length(author) BETWEEN 1 AND 32),
  message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 120),
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_shout_messages_created
  ON shout_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shout_messages_ip_created
  ON shout_messages (ip_hash, created_at DESC);
