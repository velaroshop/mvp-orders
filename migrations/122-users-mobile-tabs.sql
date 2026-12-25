-- Migration 122: each user's own shortcuts in the bottom bar of the phone (new admin interface only).
-- jsonb array of page addresses, at most 4, in the order shown. NULL = the default shortcuts of the role.
-- The code treats a missing column as "no saved shortcuts", so deploying before running this is safe
-- (until it is run, saving shortcuts answers with an error that says so).
ALTER TABLE users ADD COLUMN IF NOT EXISTS mobile_tabs jsonb;
