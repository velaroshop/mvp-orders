-- Migration 124: Creative Playbook (superadmin tool, ideas per niche and product, no AI call yet)
-- playbook_niches: a niche (e.g. "Gel de slăbit") with the visual preset used by the image prompt
-- playbook_products: products inside a niche (the same product name may appear in several niches)
-- playbook_ideas: one idea per angle. product_id NULL = niche-level idea (Problemă, General), set = product-level idea (Soluție, Produs, Ofertă)
-- playbook_favorites: favorites per user (email)
-- Access only through the service role (RLS on, no user policies).

CREATE TABLE IF NOT EXISTS playbook_niches (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  preset     JSONB NOT NULL DEFAULT '{}'::jsonb,   -- { en: {person,setting,light,prod}, ro: {person,setting,light,prod}, amb_en, amb_ro }
  ready      BOOLEAN NOT NULL DEFAULT false,
  sort       INTEGER NOT NULL DEFAULT 0,
  archived   BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS playbook_products (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  niche_id   UUID NOT NULL REFERENCES playbook_niches(id) ON DELETE CASCADE,
  slug       TEXT NOT NULL,
  name       TEXT NOT NULL,
  ready      BOOLEAN NOT NULL DEFAULT false,
  archived   BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (niche_id, slug)
);

CREATE TABLE IF NOT EXISTS playbook_ideas (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  niche_id   UUID NOT NULL REFERENCES playbook_niches(id) ON DELETE CASCADE,
  product_id UUID REFERENCES playbook_products(id) ON DELETE CASCADE,
  angle_code TEXT NOT NULL,                        -- V01, V21 ... (stable id of the library angle)
  why        TEXT NOT NULL DEFAULT '',
  hooks      TEXT[] NOT NULL DEFAULT '{}',
  headline   TEXT NOT NULL DEFAULT '',
  body       TEXT NOT NULL DEFAULT '',
  scene      TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS playbook_ideas_unique
  ON playbook_ideas (niche_id, COALESCE(product_id, '00000000-0000-0000-0000-000000000000'::uuid), angle_code);

CREATE TABLE IF NOT EXISTS playbook_favorites (
  user_email TEXT NOT NULL,
  idea_id    UUID NOT NULL REFERENCES playbook_ideas(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_email, idea_id)
);

ALTER TABLE playbook_niches    ENABLE ROW LEVEL SECURITY;
ALTER TABLE playbook_products  ENABLE ROW LEVEL SECURITY;
ALTER TABLE playbook_ideas     ENABLE ROW LEVEL SECURITY;
ALTER TABLE playbook_favorites ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.playbook_niches    TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.playbook_products  TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.playbook_ideas     TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.playbook_favorites TO service_role;
GRANT SELECT ON public.playbook_niches    TO authenticated;
GRANT SELECT ON public.playbook_products  TO authenticated;
GRANT SELECT ON public.playbook_ideas     TO authenticated;
GRANT SELECT ON public.playbook_favorites TO authenticated;
