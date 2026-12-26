-- Migration 125: Creative Playbook briefs (the facts the AI may use for a niche / a product)
ALTER TABLE playbook_niches   ADD COLUMN IF NOT EXISTS brief JSONB;
ALTER TABLE playbook_products ADD COLUMN IF NOT EXISTS brief JSONB;
