-- Rows edited or created in the admin CMS become admin-owned: the seed script
-- skips them instead of overwriting the admin's changes with the content files.
ALTER TABLE subjects ADD COLUMN source ENUM('seed','admin') NOT NULL DEFAULT 'admin';
ALTER TABLE topics   ADD COLUMN source ENUM('seed','admin') NOT NULL DEFAULT 'admin';
ALTER TABLE lessons  ADD COLUMN source ENUM('seed','admin') NOT NULL DEFAULT 'admin';
ALTER TABLE tests    ADD COLUMN source ENUM('seed','admin') NOT NULL DEFAULT 'admin';
-- Everything that exists before this migration came from the seed script.
UPDATE subjects SET source = 'seed';
UPDATE topics   SET source = 'seed';
UPDATE lessons  SET source = 'seed';
UPDATE tests    SET source = 'seed';
