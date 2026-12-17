-- Re-seeding must not destroy student history. Seeded questions/flashcards get a
-- stable key so the seed updates them in place instead of delete + re-insert
-- (which cascaded to question_attempts, bookmarks and flashcard_reviews).
-- `source` separates seeded rows from admin-created ones; the seed never touches admin rows.
ALTER TABLE questions
  ADD COLUMN content_key VARCHAR(64) NULL AFTER topic_id,
  ADD COLUMN source ENUM('seed','admin') NOT NULL DEFAULT 'admin',
  ADD UNIQUE KEY uq_q_key (topic_id, content_key);
ALTER TABLE flashcards
  ADD COLUMN source ENUM('seed','admin') NOT NULL DEFAULT 'admin',
  ADD UNIQUE KEY uq_fc (category, front(190));
-- Everything that exists before this migration came from the seed script.
UPDATE questions SET source = 'seed';
UPDATE flashcards SET source = 'seed';
