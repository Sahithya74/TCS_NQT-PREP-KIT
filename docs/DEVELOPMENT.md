# NQT PrepVerse – Development Guide

A free TCS NQT preparation platform.

Lessons are short, scene-based **micro-lessons**: 4–8 scenes, about 2–3 minutes each. One reusable player renders them all, and there are no video files. This keeps the app light, and new lessons can be added as JSON.

## Layout
```
client/    React + Vite + TS frontend (src/pages, src/components, src/store, src/lib)
server/    Express + TS API (src/routes, src/middleware, src/lib, src/db, db/migrations)
content/   Educational content as JSON (syllabus, notes, lessons, questions, flashcards, coding)
docs/      DEVELOPMENT.md, TASKS.md, API.md, DEPLOYMENT.md
```

## Prerequisites
- Node.js 20+
- MySQL 8: MySQL Community Server, XAMPP, or a hosted instance

## First run
```bash
cp .env.example server/.env     # then set DB_PASSWORD and a long JWT_SECRET
cd server
npm install
npm run migrate                 # creates the database and tables
npm run seed                    # loads /content (safe to re-run)
npm run dev                     # API on http://localhost:4000

cd ../client
npm install
npm run dev                     # app on http://localhost:5173 (proxies /api to :4000)
```

**Admin account:** set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env`, then run `npm run seed` again. The admin CMS is at `/admin`.

### Local database on this machine
The project runs its own MySQL 8.0 instance as a normal user process, so no admin rights are needed.
- Config: `%LOCALAPPDATA%\nqt-prepverse\my.ini`
- Data: `%LOCALAPPDATA%\nqt-prepverse\mysql-data`. This is kept outside OneDrive on purpose.
- The root password is in `%LOCALAPPDATA%\nqt-prepverse\root-password.txt`.
- The app connects as `nqt_app`, which only has rights on `nqt_prepverse`. Its credentials are in `server/.env`.

Start the database with `cd server && npm run db:start` and keep that terminal open.

The local `nqt_app` user uses `mysql_native_password`, because the default `caching_sha2_password` needs TLS or RSA key retrieval to work with the Node driver. For a hosted database, use `DB_SSL=true` instead (see DEPLOYMENT.md).

## Scripts
| Where | Command | What it does |
|---|---|---|
| server | `npm run dev` | API with auto-reload |
| server | `npm test` | Unit tests: grading, content schemas, analytics helpers |
| server | `npm run typecheck` | TypeScript check |
| server | `npm run migrate` / `npm run seed` | Apply schema changes / load content |
| client | `npm run dev` | Vite dev server |
| client | `npm run build` | Type-check and production build |

## Content
Every content file is validated by the seed. A bad file stops the seed with an error that names the file and topic.

| File(s) | Contents | Validated by |
|---|---|---|
| `content/syllabus.json` | Subjects and topics; slugs are the stable keys | — |
| `content/notes/<subject>.json` | A notes card for each topic: intro, formula, example, mistakes, recap | `notesSchema` in `server/src/lib/contentSchemas.ts` |
| `content/lessons/*.json` | One micro-lesson per file, linked by `subject` + `topic` slug | `server/src/lib/lessonSchema.ts` |
| `content/questions/<subject>.json` | Questions keyed by topic slug | `questionInput` |

Lesson rules:
- Each narration segment is one caption line.
- An element with `at: n` appears when segment `n` starts.
- In a code scene, `frames[n]` belongs to segment `n`.

Questions are matched across re-seeds by `key`, or by a hash of the statement if there is no key. Editing a statement therefore creates a new question unless it has a `key`.

**Admin-owned content.** Rows created or edited in the admin CMS get `source = 'admin'`, and the seed never overwrites them. To hand a row back to the seed files, set `source = 'seed'` in the database.

## Content principles
- The syllabus is *recommended preparation coverage*. It is not a list of officially tested topics.
- All questions are original practice questions and are labelled that way. None are previous-year or official questions.
- The mock-test pattern is an editable template (Admin → Mock template). Check it against the latest official TCS notification.

## Security notes
- **Student code is never executed by the Express server.**
  - Python runs in the browser: Pyodide in a Web Worker, with a 5-second limit.
  - Java and C/C++ run only if an isolated Judge0 sandbox is configured (`JUDGE0_URL`). Otherwise students compare their code with the reference solution.
- **Admin routes:** RBAC is enforced on the server for every `/api/admin/*` route.
- **Secrets** live only in `server/.env`, which is git-ignored. The server will not start without a `JWT_SECRET` of at least 16 characters.
- **Forgot-password** returns a generic response. Sending real reset emails needs an SMTP provider.
