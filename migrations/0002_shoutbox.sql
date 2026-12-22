-- Extend the legacy Shoutbox table without dropping existing messages.
ALTER TABLE shout_messages ADD COLUMN display_name TEXT;
ALTER TABLE shout_messages ADD COLUMN likes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE shout_messages ADD COLUMN status TEXT NOT NULL DEFAULT 'published';

UPDATE shout_messages
SET display_name = COALESCE(NULLIF(author, ''), 'Guest')
WHERE display_name IS NULL;

CREATE INDEX IF NOT EXISTS idx_shout_messages_status_created
ON shout_messages(status, created_at DESC);
