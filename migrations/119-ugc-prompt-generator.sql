-- Migration 119: UGC prompt generator (superadmin only, deterministic, no AI)
-- ugc_projects: one product/avatar setup + global settings (4 shots each)
-- ugc_shots: the shots (clips) of a project, with the line, computed duration and all settings
-- ugc_custom_options: the user's own library options, merged over the built-in library
-- ugc_presets: saved sets of shot settings, reusable across projects
-- Access only through the service role (RLS on, no user policies). created_by = email text, no FK.

CREATE TABLE IF NOT EXISTS ugc_projects (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name           TEXT NOT NULL,
  product_name   TEXT NOT NULL DEFAULT '',
  packaging_name TEXT,
  landing_url    TEXT,
  model_key      TEXT NOT NULL DEFAULT 'omniflash_1_2',
  global         JSONB NOT NULL DEFAULT '{}'::jsonb,   -- GlobalSettings
  archived       BOOLEAN NOT NULL DEFAULT false,
  created_by     TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ugc_shots (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES ugc_projects(id) ON DELETE CASCADE,
  idx         INTEGER NOT NULL CHECK (idx >= 1 AND idx <= 12),
  line_text   TEXT NOT NULL DEFAULT '',
  duration_s  INTEGER NOT NULL DEFAULT 8 CHECK (duration_s >= 1 AND duration_s <= 30),
  settings    JSONB NOT NULL DEFAULT '{}'::jsonb,      -- ShotSettings
  touched     JSONB NOT NULL DEFAULT '{}'::jsonb,      -- fields edited by hand: suggestions never overwrite them
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, idx)
);

CREATE TABLE IF NOT EXISTS ugc_custom_options (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category   TEXT NOT NULL,
  label_ro   TEXT NOT NULL,
  prompt_en  TEXT NOT NULL,
  tags       TEXT[] NOT NULL DEFAULT '{}',
  meta       JSONB NOT NULL DEFAULT '{}'::jsonb,       -- OptionMeta
  archived   BOOLEAN NOT NULL DEFAULT false,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ugc_presets (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  beat       TEXT CHECK (beat IS NULL OR beat IN ('hook', 'pain', 'demo', 'cta')),
  settings   JSONB NOT NULL DEFAULT '{}'::jsonb,       -- partial ShotSettings
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ugc_projects_updated ON ugc_projects (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ugc_shots_project ON ugc_shots (project_id, idx);
CREATE INDEX IF NOT EXISTS idx_ugc_custom_options_category ON ugc_custom_options (category) WHERE NOT archived;

ALTER TABLE ugc_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE ugc_shots ENABLE ROW LEVEL SECURITY;
ALTER TABLE ugc_custom_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE ugc_presets ENABLE ROW LEVEL SECURITY;

-- New tables need an explicit grant (used by supabaseAdmin)
GRANT ALL ON ugc_projects, ugc_shots, ugc_custom_options, ugc_presets TO service_role;
