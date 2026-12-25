-- Migration 123: light or dark theme of the new admin interface, chosen by each user (for now only offered to the owner of the superadmin organization).
-- NULL = dark (the default). The code treats a missing column as "dark", so deploying before running this is safe
-- (until it is run, saving the choice answers with an error that says so).
ALTER TABLE users ADD COLUMN IF NOT EXISTS ui_theme text;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_ui_theme_check;
ALTER TABLE users ADD CONSTRAINT users_ui_theme_check CHECK (ui_theme IS NULL OR ui_theme IN ('dark', 'light'));
