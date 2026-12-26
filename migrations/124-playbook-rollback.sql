-- Rollback of migration 124 (drops all Creative Playbook data)
DROP TABLE IF EXISTS playbook_favorites;
DROP TABLE IF EXISTS playbook_ideas;
DROP TABLE IF EXISTS playbook_products;
DROP TABLE IF EXISTS playbook_niches;
