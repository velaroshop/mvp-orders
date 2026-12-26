-- Rollback of migration 125
ALTER TABLE playbook_niches   DROP COLUMN IF EXISTS brief;
ALTER TABLE playbook_products DROP COLUMN IF EXISTS brief;
