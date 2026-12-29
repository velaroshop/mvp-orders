-- Migration 126: Creative Playbook becomes an inspiration library (no niches, products or AI generation)
-- Drops the tables of migrations 124/125 and creates:
--   playbook_items:  the library content (angles, formats, hooks, fears, techniques, steps, effects, tests, rules), loaded from code on first open
--   playbook_marks:  favorites and "tested" marks per user (email)
--   playbook_combos: the saved combinations of each user ("Lista mea")
-- Access only through the service role (RLS on, no user policies).

DROP TABLE IF EXISTS playbook_favorites;
DROP TABLE IF EXISTS playbook_ideas;
DROP TABLE IF EXISTS playbook_products;
DROP TABLE IF EXISTS playbook_niches;

CREATE TABLE IF NOT EXISTS playbook_items (
  kind       TEXT NOT NULL,
  code       TEXT NOT NULL,
  sort       INTEGER NOT NULL DEFAULT 0,
  data       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, code)
);

CREATE TABLE IF NOT EXISTS playbook_marks (
  user_email TEXT NOT NULL,
  mark       TEXT NOT NULL CHECK (mark IN ('fav', 'done')),
  code       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_email, mark, code)
);

CREATE TABLE IF NOT EXISTS playbook_combos (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email  TEXT NOT NULL,
  angle_code  TEXT NOT NULL,
  format_code TEXT NOT NULL,
  hook_code   TEXT NOT NULL,
  level       INTEGER NOT NULL CHECK (level BETWEEN 1 AND 5),
  note        TEXT NOT NULL DEFAULT '',
  done        BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS playbook_combos_user ON playbook_combos (user_email, created_at);

ALTER TABLE playbook_items  ENABLE ROW LEVEL SECURITY;
ALTER TABLE playbook_marks  ENABLE ROW LEVEL SECURITY;
ALTER TABLE playbook_combos ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.playbook_items  TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.playbook_marks  TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.playbook_combos TO service_role;
GRANT SELECT ON public.playbook_items  TO authenticated;
GRANT SELECT ON public.playbook_marks  TO authenticated;
GRANT SELECT ON public.playbook_combos TO authenticated;
