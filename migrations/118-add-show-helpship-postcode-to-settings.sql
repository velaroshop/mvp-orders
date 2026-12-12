-- Per organization choice: show the post code suggested by Helpship in the order confirm modal (off by default)
ALTER TABLE settings ADD COLUMN IF NOT EXISTS show_helpship_postcode BOOLEAN NOT NULL DEFAULT FALSE;
