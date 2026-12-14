-- Rollback of migration 119 (drops all UGC generator data)
DROP TABLE IF EXISTS ugc_shots;
DROP TABLE IF EXISTS ugc_projects;
DROP TABLE IF EXISTS ugc_custom_options;
DROP TABLE IF EXISTS ugc_presets;
