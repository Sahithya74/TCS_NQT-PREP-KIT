# NQT PrepVerse – API reference

Base path: `/api`. All bodies are JSON.

**Auth.** Send `Authorization: Bearer <token>` (from signup or login; valid for 7 days).
The **Access** column means:
- *public*: guests can call it; a token, if sent, personalises the result.
- *student*: needs any signed-in user.
- *admin*: needs a user with the admin role.

**Errors** always look like this:

```json
{ "error": "Validation failed", "issues": [{ "path": "email", "message": "Invalid email" }] }
```

`issues` appears only on 400 validation errors. Other status codes:

| Status | Meaning |
|---|---|
| 401 | Missing or invalid token |
| 403 | Signed in, but not an admin |
| 404 | Not found |
| 429 | Rate limited |
| 501 | Feature not configured (code execution) |

**Rate limits:**
- 300 requests per minute per IP across `/api`.
- 30 requests per 15 minutes on `/api/auth/*`.

## Auth
| Method | Path | Access | Body / notes |
|---|---|---|---|
| POST | `/auth/signup` | public | `{ name, email, password }` (password ≥ 8) → `{ token, user }` |
| POST | `/auth/login` | public | `{ email, password }` → `{ token, user }` |
| GET | `/auth/me` | student | → `{ user }` |
| PATCH | `/auth/me` | student | `{ name?, dailyGoalMinutes? (5–480), preferences? }` |
| POST | `/auth/forgot-password` | public | `{ email }`. Always returns the same generic message (no email is sent yet). |

## Syllabus and lessons
| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/subjects` | public | All subjects with topic counts (and progress, with a token) |
| GET | `/subjects/:slug` | public | A subject and its topics |
| GET | `/subjects/:subject/topics/:topic` | public | Topic notes, plus its lesson id if it has one |
| GET | `/lessons/:id` | public | Lesson scenes (validated JSON, see `server/src/lib/lessonSchema.ts`) |
| POST | `/lessons/:id/progress` | student | `{ lastScene, completed, secondsSpent? }` |
| GET | `/lessons` | public | Lessons list for the Learn page |
| GET | `/me/summary` | student | Dashboard: streak, today's minutes, continue-learning |

## Practice
| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/practice/:subject/:topic` | public | Query: `difficulty=all\|easy\|medium\|hard`, `count` (1–50). Answers are **not** included. |
| POST | `/questions/:id/check` | public | `{ answer }` → correctness, the correct answer and the explanation. Recorded for signed-in users. |

Answer formats by question type:

| Type | Answer to send |
|---|---|
| `mcq`, `logic` | The option index |
| `numeric` | A number (graded with a small tolerance) |
| `fill`, `output` | A string; several accepted answers are stored with `\|\|` |
| `match` | An array of `"left => right"` pairs |

## Tests
| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/tests/catalog` | public | Subjects, sections and the mock template |
| POST | `/tests/start` | public | Takes one of the request bodies below. Returns the questions and a signed session `token`. |
| POST | `/tests/submit` | public | `{ token, answers: { [questionId]: answer }, coding?: { [problemId]: { language, code } }, secondsTaken }` → score, per-section results, review |
| GET | `/tests/attempts` | student | Your last attempts |
| GET | `/tests/attempts/:id` | student | One attempt with its full review |

`/tests/start` request bodies:
- `{ kind: "topic", subject, topic, count?, difficulty? }`
- `{ kind: "subject", subject, count? }`
- `{ kind: "sectional", section }`
- `{ kind: "mock" }`

Test sessions are stateless. The question ids and timing are signed into the session token. The correct answers are never sent to the client before submission.

## Revision
| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/revision` | student | Weak topics, recent mistakes, unfinished lessons |
| GET | `/revision/mistakes` | student | Query: `topic?`. Questions you answered wrongly. |
| GET | `/revision/notes` | public | Query: `mode=quick\|concept\|formula`, `scope=mine\|all`, `subject?` |
| GET | `/flashcards` | public | Query: `category?`, `mode=all\|revise` |
| POST | `/flashcards/:id/review` | student | `{ known: boolean }` |
| GET | `/bookmarks` | student | Saved lessons, questions and topics |
| POST | `/bookmarks` | student | `{ kind: "lesson"\|"question"\|"topic", refId }` |
| DELETE | `/bookmarks/:kind/:refId` | student | Removes a bookmark |

## Coding lab
| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/coding/config` | public | Which languages can be run server-side |
| GET | `/coding/problems` | public | Problem list |
| GET | `/coding/problems/:slug` | public | Statement, examples, starter code, hints |
| GET | `/coding/problems/:slug/solution` | public | Reference solution and approach |
| POST | `/coding/run` | public | `{ language: "python"\|"java"\|"c"\|"cpp", code, stdin? }`. Forwarded to Judge0 when `JUDGE0_URL` is set; otherwise **501**. |
| POST | `/coding/submissions` | student | `{ slug, language, code, passed, executed }` |

The Express server never executes student code:
- Python runs in the browser (Pyodide in a Web Worker, 5-second limit).
- Other languages need an external Judge0 sandbox. Without one, students compare their code against the reference solution themselves.

## Analytics
| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/me/analytics` | student | Response fields are listed below |

The response contains:
- **Totals:** overall counts for the student.
- **Activity:** a 30-day daily series.
- **Per-subject progress:** topics started, accuracy and lesson minutes.
- **Weak and strong topics:** weak means under 70% accuracy, strong means 80% or more; each needs at least 3 attempts.
- **Tests:** the last 20 attempts.
- **Recommendations.**

## Admin (CMS)
All routes need an admin token. The server enforces this with `requireAuth` and `requireAdmin` on `/admin/*`; hiding the screens in the client is only a convenience.

Content saved here is marked `source = 'admin'`, so re-running the seed never overwrites it.

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/overview` | Content counts, hardest topics, coverage gaps |
| GET | `/admin/subjects` | All subjects |
| PATCH | `/admin/subjects/:id` | `{ title, description }` |
| GET | `/admin/subjects/:id/topics` | Topics of a subject |
| GET / PUT | `/admin/topics/:id` | Read or update a topic and its notes JSON |
| POST | `/admin/topics` | Create a topic |
| DELETE | `/admin/topics/:id` | Only admin-created topics with no lesson or questions |
| GET | `/admin/lessons` | Lesson list |
| GET | `/admin/lessons/:id` | Lesson JSON |
| POST | `/admin/lessons/validate` | Validate lesson JSON without saving |
| PUT | `/admin/lessons` | Create or replace the lesson for a topic |
| DELETE | `/admin/lessons/:id` | Delete a lesson |
| GET | `/admin/questions` | Query: `topicId`, `subjectId`, `search`, `page` (25 per page) |
| GET / PUT / DELETE | `/admin/questions/:id` | Read, update or delete a question |
| POST | `/admin/questions` | Create a question (validated per type) |
| GET / PUT | `/admin/mock-template` | Full-mock sections. Minutes must add up to the total. |
| GET | `/admin/students` | Read-only student list. Query: `search`. |

## Health
`GET /health` → `{ "ok": true }`
