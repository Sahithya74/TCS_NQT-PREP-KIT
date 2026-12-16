-- Track study time in seconds: lesson progress is saved every scene (~20 s),
-- and rounding each save to whole minutes lost almost all of it.
ALTER TABLE student_analytics CHANGE minutes_spent seconds_spent INT UNSIGNED NOT NULL DEFAULT 0;
UPDATE student_analytics SET seconds_spent = seconds_spent * 60;
