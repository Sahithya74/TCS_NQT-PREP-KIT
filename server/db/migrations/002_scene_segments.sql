-- Narration is stored as newline-separated segments (one caption / visual step each).
-- Optional recorded audio lives in the scene payload as one URL per segment,
-- so the separate audio_url and caption columns are no longer needed.
ALTER TABLE lesson_scenes DROP COLUMN audio_url, DROP COLUMN caption;
