-- Migration 121: which admin interface an organization sees while the new design is rolled out.
-- 'classic' = the current interface (default for everyone), 'new' = the redesigned one.
-- The code treats a missing column or any other value as 'classic', so deploying before running this is safe.
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS ui_version text NOT NULL DEFAULT 'classic';
ALTER TABLE organizations DROP CONSTRAINT IF EXISTS organizations_ui_version_check;
ALTER TABLE organizations ADD CONSTRAINT organizations_ui_version_check CHECK (ui_version IN ('classic', 'new'));

-- First organization on the new interface: REDUXIO SRL (the owner tests it before the other accounts are moved)
UPDATE organizations SET ui_version = 'new' WHERE slug = 'reduxio-srl';
