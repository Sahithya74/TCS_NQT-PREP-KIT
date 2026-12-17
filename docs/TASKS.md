# NQT PrepVerse – Task Checklist

## Phase 1 – Foundation
- [x] Repository, gitignore, env template
- [x] Express + TypeScript server scaffold
- [x] MySQL schema migration (19 tables, FKs, indexes, timestamps)
- [x] Migration runner + idempotent seed loader
- [x] JWT auth (signup, login, me, profile update, forgot-password stub), guest/student/admin guards
- [x] Full syllabus content (7 subjects, ~150 topics)
- [x] Content API: subjects, topics, lessons, lesson progress
- [x] Database migrated and seeded; API smoke-tested end to end
- [x] Client scaffold (Vite, React, TS, Tailwind, Router, Zustand)
- [x] Design system (lavender/violet, light + dark), layout, sidebar + mobile bottom nav
- [x] Landing, auth pages, dashboard, subject cards, subject & topic pages

## Phase 2 – Lesson engine
- [x] Lesson schema (scene types: explain, formula, example, codeTrace, visual, checkpoint)
- [x] LessonPlayer + scene templates, TTS narration, captions, transcript, speed/volume
- [x] Percentages reference lesson end to end

## Phase 3 – Content
- [ ] ~13 more flagship micro-lessons
- [ ] Short text notes for every topic

## Phase 4 – Practice & tests
- [x] Practice engine (MCQ, numeric, fill, match, output prediction) with explanations and retry
- [x] Topic / subject / sectional tests
- [x] Full mock (configurable template, timer, navigator, mark for review, auto-submit, results)

## Phase 5 – Revision
- [ ] Flashcards
- [ ] Revision Centre + bookmarks

## Phase 6 – Coding & analytics
- [ ] Monaco coding lab (clearly labelled simulated preview)
- [ ] Analytics dashboard + recommendations, profile

## Phase 7 – Admin & polish
- [ ] Admin CMS (RBAC)
- [ ] Responsive, security, performance pass; deployment docs; QA
