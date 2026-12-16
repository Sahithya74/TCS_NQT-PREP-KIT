# NQT PrepVerse – Development Guide

A free TCS NQT preparation platform. Lessons are short, scene-based **micro-lessons**
(4–6 scenes, about 2–3 minutes) rendered by one reusable player. There are no video files.
That keeps the app light and lets new lessons be added as JSON.

## Layout
```
client/    React + Vite + TS frontend
server/    Express + TS API (src/routes, src/middleware, src/db, db/migrations)
content/   Educational content as JSON (syllabus, lessons, questions, flashcards, coding)
docs/      TASKS.md, DEVELOPMENT.md, API.md
```

## Prerequisites
- Node.js 20+
- MySQL 8 running locally (MySQL Community Server or XAMPP)

## Local database (this machine)
The project uses its own MySQL 8.0 instance, run as a normal user process, so no admin rights are needed.
- Config: `%LOCALAPPDATA%
qt-prepversemy.ini`
- Data: `%LOCALAPPDATA%
qt-prepversemysql-data` (kept outside OneDrive on purpose)
- Root password: `%LOCALAPPDATA%
qt-prepverseoot-password.txt`
- The app connects as `nqt_app`, which only has rights on `nqt_prepverse`. Credentials are in `server/.env`.

Start it with `cd server && npm run db:start` and keep that terminal open.

The local `nqt_app` user uses `mysql_native_password`, because the default `caching_sha2_password` requires TLS or RSA key retrieval for the Node driver. For a hosted database, use TLS instead.

## First run
```bash
cp .env.example server/.env     # then set DB_PASSWORD and a long JWT_SECRET
cd server
npm install
npm run migrate                 # creates the database and tables
npm run seed                    # loads /content (safe to re-run)
npm run dev                     # API on http://localhost:4000
```
To create an admin, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env` and re-run `npm run seed`.

## Content principles
- The syllabus is *recommended preparation coverage*. It is not a list of officially tested topics.
- All questions are original practice questions and are labelled that way. None are previous-year or official questions.
- The mock-test pattern is an editable template. Check it against the latest official TCS notification.

## Security notes
- Student code is **never** executed by the Express server. The coding lab shows a clearly labelled simulated preview until an isolated runner is integrated.
- Secrets live only in `server/.env`, which is git-ignored.
- Forgot-password returns a generic response; sending real reset emails needs an SMTP provider.
