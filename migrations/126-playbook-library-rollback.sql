-- Rollback of migration 126 (drops the library content, marks and saved combinations).
-- The niche/product tables of migrations 124/125 are NOT restored; run 124 and 125 again if the old design is needed.
DROP TABLE IF EXISTS playbook_combos;
DROP TABLE IF EXISTS playbook_marks;
DROP TABLE IF EXISTS playbook_items;
