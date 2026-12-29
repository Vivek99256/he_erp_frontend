# HE ERP (target system) audit

Date 2026-12-28. Read-only: no artisan, migrations, servers, builds, tests, DB or API calls.

**Snapshot.** Both repos were pulled (`origin main`, fast-forward) at about 15:20 **during this audit**.
Backend `zeel_dev` a4eb7cf -> **682d3e3**; frontend `zeel_he` a001bb5 -> **35bd5ee**. The pull added the ERP AI Assistant
(plus small dashboard/fees/student changes). The assistant is included below; other counts were taken around the pull. Re-check the HEADs before planning against this.

Paths: FE = `C:\vivek work\HE\he_erp_frontend`, BE = `C:\vivek work\HE\he_erp_new`.

## 1. Headline findings
1. HE already has a **manual** LMS (course, chapter, topic, content, syllabus, curriculum plan, units, learning outcomes, lesson plan document, question bank/paper, blueprints, OBE).
2. The **content-generation pipeline is absent**: no document ingestion, PDF text/OCR/image extraction, curriculum or textbook extraction, concept entities, concept intelligence, automatic lesson plans, or PPT/notes/video generation.
3. There is no async infrastructure: `QUEUE_CONNECTION=sync`, one job class, no worker evidence.
4. The Next proxy forwards **JSON only** and the v1 LMS content API accepts **links only**, so there is no real file upload path for LMS content.
5. `lms_curriculum` (central to curriculum plans, units, syllabus plans) has **no migration**. `lms_units` declares a foreign key to it, so a fresh `migrate` should fail or be incomplete (not run).
6. The configured DB host is **remote** (with `APP_ENV=local`, `APP_DEBUG=true`).
7. Serious pre-existing security holes in legacy web routes (section 9).

## 2. Stack
| Item | Value |
|---|---|
| Frontend | Next 16.5.1 (installed), React ^19.3, TypeScript ^5.9, Tailwind 3.4, Radix UI, TanStack Query/Table, react-hook-form, zod 4, zustand, recharts, framer-motion. No test framework. (`package.json`) |
| Backend | PHP ^8.0 (local CLI 8.2.12), Laravel 9.52.21, Sanctum, `generationtux/jwt-artisan`, dompdf, maatwebsite/excel (PhpSpreadsheet), Flysystem S3, Guzzle, livewire 2, `google/cloud-language` (installed; no use found), PHPUnit 9 (`composer.json`) |

`AGENTS.md` requires reading `node_modules/next/dist/docs/` before writing Next code. I did not read those docs (no code written). Next 16 uses `proxy.ts` instead of middleware.

## 3. Auth, API layer, navigation, UI, adding a page
**Auth**
- `POST api/v1/auth/login` -> JWT. Next keeps it in an httpOnly `erp-token` cookie (`app/api/auth/login/route.ts`, `lib/backend.ts`).
- `api.jwt` (`app/Http/Middleware/ApiJwtAuth.php`): validates token and expiry, supports revocation through `token_valid_after`, derives institute scope server-side (`X-Institute-Id` must belong to the user). `X-Academic-Year` / `X-Term-Id` are taken from the client.
- `api.rights` (`ApiRights.php` + `config/api_rights.php`): default deny; maps each endpoint to legacy menu rights (`tblindividual_rights`, `tblgroupwise_rights`); blocks writes in "all institutes" scope; Super Admin bypasses.
- `LegacyBridge` copies the API context into the session so legacy logic can be reused.
- `proxy.ts` only checks that the `erp-session` cookie exists (UX guard).
- Demo mode: without `BACKEND_URL`, login accepts any password of 6+ characters and screens use mock data. Production falls back to a hard-coded backend URL (`lib/backend.ts`).

**API layer**
- Browser -> `/api/backend/[...path]` (`app/api/backend/[...path]/route.ts`): explicit path+method allow-list, adds bearer token, forwards `req.json()` only. No multipart, streaming or binary.
- Files currently travel as base64 inside JSON (`LmsAssessmentApiController::download`, `Concerns/OfficeFiles.php`).
- The assistant has its own streaming route `app/api/assistant/route.ts` (a precedent for long responses).
- Client helpers: `lib/api/live.ts`, `services/*.ts`.

**Menu**
- Live: DB driven (`tblmenumaster`, filtered by rights, returned by `auth/me`, mapped in `lib/live-menu.ts`). Legacy route name -> screen operation id via `liveScreens` / `lib/screen-modules/*`. Unmapped pages show "not built yet".
- Demo: static `config/navigation.ts`.

**UI kit:** in-house Radix + Tailwind (`components/ui/*`), `components/tables/enterprise-data-table.tsx`, a screen DSL engine (`features/engine/*`).

**To add a module page**
1. Backend: migration(s) (tables + `tblmenumaster` row + rights rows), controller under `api/v1`, route in `routes/api_v1.php` inside the `api.jwt`,`api.rights` group, rule in `config/api_rights.php`.
2. Frontend: `services/x.ts`, component in `features/<m>/`, register in `features/<m>/screens.tsx` (and `features/registry.ts` for a new module), map the menu link in `lib/live-menu.ts` or `lib/screen-modules/`, add proxy allow-list entries.

## 4. Multi-tenancy and academic structure
Tenant key: `sub_institute_id` = `school_setup.Id` (grouped by `client_id`). Year key: `syear` (integer). There are essentially no enforced tenant FKs/global scopes; each query filters by hand.

| Concept | Table (model) | Key columns | Migration |
|---|---|---|---|
| Institute | `school_setup` (`school_setupModel`) | `Id`, `SchoolName`, `ShortCode`, `client_id`, `institute_type`, `is_lms`, `syear` | yes |
| Academic year and term | `academic_year` | `id`, `syear`, `term_id`, `sub_institute_id`, `title`, `start_date`, `end_date`, `sort_order` | yes. One row per term (`ApiSession::termId`) |
| Programme | `academic_section` | `id`, `sub_institute_id`, `title`, `short_name`, `shift`, `medium` | yes. UI calls it programme (`ObeApiController`: "Choose a programme") |
| Semester / class | `standard` | `id`, `grade_id` (-> academic_section.id), `name`, `short_name`, `sort_order`, `sub_institute_id`, `course_duration`, `next_standard_id`, `marking_period_id` (term) | yes (`marking_period_id` added by `2023_07_07_160745`) |
| Division | `division`, `std_div_map(standard_id, division_id)` | | yes |
| Subject (course) | `subject` | `subject_name`, `subject_code`, `subject_type`, `sub_institute_id`, `standard_id` (added 2026_08_05), `marking_period_id` | yes |
| Subject per semester | `sub_std_map` | `subject_id`, `standard_id`, `display_name`, `elective_subject`, `allow_content` ('Yes' = appears as LMS course), `add_content`, `subject_category`, `status`, `sub_institute_id` | yes. This is the effective "course offering" |
| Department | `hrms_departments`; `tbluser.department_id` | `id`, `department`, `status` | yes. HR only. **Not linked to programme or subject in the schema** |
| Chapter | `chapter_master` (`chapterModel`) | `syear`, `sub_institute_id`, `grade_id`, `standard_id`, `subject_id`, `chapter_name`, `chapter_desc`, `sort_order`, `show_hide`, `availability` | yes |
| Unit | `lms_units` | `curriculum_id`, `unit_number`, `name`, `total_marks`, `planned_periods`, `chapter_ids` (JSON) | yes (FK to `lms_curriculum`) |
| Topic / subtopic | `topic_master` (`topicModel`) | `chapter_id`, `main_topic_id` (0 = topic, else subtopic), `name`, `description`, `sub_institute_id`, `syear` | yes |
| Topic links (coherence) | `lms_topic_links` | `topic_id`, `requires_topic_id`, `relation_type`, `status` | yes |
| Concept | **no table** | only text columns `lms_question_master.concept`, `.subconcept` | n/a |
| Content | `content_master` | grade/standard/subject/chapter/topic/sub_topic ids, `title`, `file_type`, `filename`, `url`, `content_category` | yes |
| Curriculum plan | `lms_curriculum` | from code: `sub_institute_id`, `grade_id`, `standard_id`, `subject_id`, `board_id`, `curriculum_name`, `objective`, `chapter`, `outcome`, `curriculum_alignment`, `holistic_curriculum`, `model_integration`, `assessment_tool` (`LmsPlanningApiController::curriculumFields`) | **NO migration** |
| Learning outcomes | `lms_learning_outcomes(chapter_id, outcome, bloom_level, sort_order)`; legacy `learning_outcome_*` | | yes |
| OBE | `lo_master` (PO), `lo_category` (CO), `lo_indicator`, `tbladd_course_co` (semester/course stored as **strings**), `tblco_po_mapping` | | yes |
| Students | `tblstudent`, `tblstudent_enrollment(syear, student_id, grade_id, standard_id, section_id, term_id, sub_institute_id)`; `student_optional_subject` | `section_id` = division | yes |
| Staff | `tbluser` (`user_profile_id` -> `tbluserprofilemaster`, `sub_institute_id`, `department_id`); teaching = `timetable(teacher_id, standard_id, division_id, subject_id, syear)`; `class_teacher` | | yes |

Caveats: several `down()`/naming quirks exist (e.g. `tblco_po_mapping` drops a different name). Columns that exist in the live DB but not in migrations were not checkable.

## 5. Database
- Connections in `config/database.php`: sqlite, mysql, pgsql, sqlsrv; `.env` uses **mysql**.
- About 452 migration files, mostly a 2023-03-05 dump of the legacy schema plus 2026 module additions. Raw query-builder usage dominates over Eloquent.
- Some referenced tables have no `create` migration (heuristic scan of `DB::table`/join names; may include typos or dynamic names): `lms_curriculum` (academically relevant), `tblprofilewise_menu`, `staff_document`, `period_details`, `master_compliance`, `naac_part_a`, others. Tables accessed only through Eloquent `$table` were not scanned.
- **Sharing:** code states the API uses the "same tables as the old ERP" and the legacy rights tables, so the schema is shared with the legacy ERP by design. Whether another running application points at this same database instance is **not verified**.
- `DB_HOST` is remote (value not printed). Treat it as potentially live; do not run migrations or seeders against it.
- Env names (BE): APP_NAME APP_ENV CAPTCHA APP_KEY APP_DEBUG APP_URL LOG_CHANNEL DB_CONNECTION DB_HOST DB_PORT DB_DATABASE DB_USERNAME DB_PASSWORD SYEAR BROADCAST_DRIVER CACHE_DRIVER QUEUE_CONNECTION SESSION_DRIVER SESSION_LIFETIME REDIS_HOST REDIS_PASSWORD REDIS_PORT MAIL_* AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY PUSHER_* MIX_PUSHER_* JWT_SECRET JWT_ALGO JWT_LEEWAY JWT_INPUT JWT_HEADER GOOGLE_API_KEY DO_SPACES_KEY DO_SPACES_SECRET DO_SPACES_ENDPOINT DO_SPACES_REGION DO_SPACES_BUCKET DO_PATH. New `services.ollama.url/model` config (env names in `config/services.php` not listed here).
- Env names (FE): BACKEND_URL; code also reads WEB_PROXY_SECRET, WEB_IP_HEADER, VERCEL, VERCEL_ENV.

## 6. Queue, scheduler, storage, libraries, AI
- **Queue:** `sync`. `failed_jobs` and a `jobs` migration exist (`2026_10_16_100008`). Only job: `app/Jobs/Placement/SendPlacementNotification.php`. No supervisor/worker config seen.
- **Scheduler:** `app/Console/Kernel.php`: two placement commands only. Whether cron runs `schedule:run` is unverified.
- **Storage:** disks `local` (default), `public`, `books`, `s3`, `digitalocean` (Spaces). API v1 uses `public` and `digitalocean`; assignment/homework files go through default-disk `Storage::put`. Local CLI `post_max_size`/`upload_max_filesize` = 40M (production unknown).
- **PDF:** dompdf installed; legacy code shells out to `/usr/local/bin/wkhtmltopdf` via `exec` (Linux path; `Helper.php` ~1620-1665).
- **PDF parsing / OCR / PPT / Word / video libraries:** none found in `vendor/` (no smalot, tesseract, phppresentation, phpword, ffmpeg wrapper). No Python code in the backend repo.
- **AI:**
  - ERP Assistant (new): `AssistantApiController`, `app/Support/Assistant{Intent,Data,Guides,Chat}.php`, `resources/assistant_guides/*.json`; local **Ollama** `/api/chat`, streamed, `throttle:20,1`. It is a help/figures bot, not a content generator. Reusable as an LLM client pattern, but there is no provider abstraction, prompt/template store, usage log or job handling.
  - Legacy `AJAXController::chat` calls OpenAI (gpt-3.5-turbo) to tag questions with depth/Bloom/outcome.
  - Legacy `contentController::ajax_getYouTubeSuggestion` uses `GOOGLE_API_KEY`.
  - FE `features/platform/ai-*.tsx` screens are mock ("No model is connected").

## 7. Feature status
I = implemented (real code), P = partial, M = missing. "Code exists" was verified by reading; nothing was executed.

| Capability | Frontend | Backend | Evidence / notes |
|---|---|---|---|
| Document upload / library | **M** (mock) | **P** | FE `features/platform/documents.tsx` is generated data; `ingestion.tsx` is a simulated student-import wizard; `AiKnowledgeScreen` is a sample. BE: scattered per-module uploads only, legacy `lms/contentController` upload; no document library/ingestion tables |
| LMS content library (files/links) | **P** | **P** | FE `curriculum-screens.tsx` ContentScreen, `course-chapters.tsx`; BE `LmsCurriculumApiController::content*` accepts a URL link only. Legacy web controller stores files |
| PDF text / OCR / image extraction | **M** | **M** | no library or code |
| Curriculum extraction (from documents) | **M** | **M** | |
| Curriculum plan (manual) | **I** | **I** (schema gap) | `planning-screens.tsx` CurriculumPlanScreen, `teach-learn/course-curriculum.tsx`; `LmsPlanningApiController`, `LmsUnitApiController`; `lms_curriculum` unmigrated |
| Curricular goals / competencies / learning outcomes | **P** | **P** | PO/CO/CO-PO/attainment real (`features/obe/*`, `ObeApiController`); chapter learning outcomes with Bloom level (`lms_learning_outcomes`). No "curricular goal" or "competency" entities |
| Textbook extraction | **M** | **M** | only a manual book list (`lms/book-list`) |
| Chapter / topic / subtopic | **I** | **I** | manual CRUD + bulk rows (`lms/bulk/{kind}`) |
| Concept | **M** | **M** | text columns on questions only |
| Concept intelligence | **M** | **M** | no matches. PAL "pedagogy engine" is static config (`config/pal_pedagogy.php`); misconception library is manual CRUD |
| Lesson plan, manual | **I** | **I** | `planning-screens.tsx`, `course-lesson-doc.tsx`, `LmsPlanningApiController`, `LmsLessonDocApiController` (`lms_lesson_plan` + `lms_lessonplan_dayswise`, ~40 pedagogy fields) |
| Lesson plan, automatic | **M** | **M** | |
| Classroom activities | **P** | **P** | text fields in lesson plan (`classroomactivity` etc.); no activity entity or generator. LMS "activity stream" is a task feed, unrelated |
| Revision notes | **M** | **M** | only possible as manually added content |
| Remedial classes | **M** | **M** | "remedial" hits are exam types/marks and UI category text |
| Classroom PPT | **M** | **M** | ppt is only an accepted attachment type |
| Other teaching/learning resources | **P** | **P** | homework, assignments, worksheets, projects, virtual classroom links, doubts, portfolio, counselling, leaderboard are real. Flashcards: legacy BE only; FE `learning.lms.flashcards` is mock |
| Teacher training (content) | **M** | **M** | `PeopleTraining*` is an industrial training/placement register; `tbluser_training_details` is a staff record |
| Video generation | **M** | **M** | |
| Question bank / papers / assessment | **I** | **I** | `exam-screens.tsx`, `assessment-blueprints.tsx`, `paper-templates.tsx`; `LmsAssessmentApiController`, `LmsBlueprintApiController`, `LmsPaperTemplateApiController`. All manual. Generated PDFs and question mappings of the old ERP are not in the API (class docblock) |
| AI assistant | **I** | **I** | see section 6 |
| LMS in general | **I** for `lmsLive.*` (38 screens, `features/lms/screens.tsx`) | **I** | `features/learning/screens.tsx` `learning.lms.*` are **mock** duplicates used by the demo menu |

Legacy note: `routes/lms.php` + `app/Http/Controllers/lms/*` (session + Blade, `resources/views/lms`) coexist with `api/v1`. I did not check that each legacy view/controller works.

## 8. Tests
- BE `tests/Feature/{Admission,Attendance,Pbas,Security}` plus `tests/Feature/Assistant/{run.php,data.php,questions.tsv}` (a standalone script, not PHPUnit).
- `phpunit.xml` forces `sqlite :memory:`, fakes storage keys and points HTTP proxies at a dead port. `TestIsolationTest.php` exists. `pdo_sqlite` is available locally. So tests **can** run isolated; I did not run them.
- Tests hand-build their own tables (e.g. `AdmissionTestCase`) because the full migrations are not relied on for SQLite. New LMS tests would need the same. No LMS/OBE tests exist.
- The proxy variables do not stop raw cURL calls that ignore them, or `exec`.
- FE: no tests; only `typecheck` and `scripts/coverage.mjs` (screen coverage).

## 9. Security issues that matter for new upload/generation endpoints
Verified by reading code; not exploited or tested.

1. **Hard-coded OpenAI API key** in `app/Http/Controllers/AJAXController.php:2718`, reachable through `Route::any('chat')` (`routes/web.php:544`), which is outside any auth group (GET avoids CSRF). Key should be rotated and the route removed.
2. **Anonymous file upload into the web root:** `Route::post('ckeditor')` -> `CkeditorFileUploadController::store` keeps the original name (including extension) in `public/lms_editor_upload/`, no validation. CSRF applies, but an anonymous visitor can obtain a token. Possible remote code execution depending on server config.
3. **Anonymous directory export:** `POST transferDocs` (`oldDocumentTransfer`) takes `directory` from the request (under `public/` or `storage/app/public/`) and copies its files to Spaces as public; no path sanitising.
4. `?type=API` (or `JSON`) **skips** `session`, `menu` and `check_permissions` middleware (`SessionMiddleware`, `MenuMiddleware`, `checkPermission`), including on the `/lms/*` resource routes. CSRF still applies to non-`api/*` POSTs.
5. **Tenant id from the request:** 361 occurrences, heavily in `api/adminapiController`, `api/teacherapiController`, `lms/lms_apiController` (17). `lms_apiController` routes validate a JWT but then trust `sub_institute_id`/`student_id`/`syear`.
6. **SQL injection pattern:** e.g. `api/teacherapiController.php:648` concatenates `$request->get('sub_institute_id')` into `whereRaw`. About 22 direct matches of raw SQL with request input; more may be indirect.
7. Legacy LMS upload (`contentController`) trusts the client extension and stores on the public disk; filename is timestamp based.
8. `routes/api.php` `whats-send-app`, `whats-comming-app`, `update-message`, `incoming-message` are unauthenticated.
9. CSRF exemptions include `api/*` and `fees/*`.
10. `APP_DEBUG=true` locally with a remote DB.

**Rule for new endpoints:** put them only in the `api/v1` `api.jwt`+`api.rights` group; take tenant from `$request->attributes->get('api')`; validate that every chapter/topic/subject id belongs to that institute; validate MIME from content; store outside the web root with generated names; add throttles; restrict any fetch of user-supplied URLs (SSRF). The v1 LMS code already follows the scoping pattern.

## 10. Implications for migration planning
- Needed foundations: real queue + worker (plus job status table), binary upload path (Next route + Laravel multipart or direct-to-Spaces), document store tables, extraction tooling or an external service, concept and concept-intelligence schema, an LLM client with usage logging, PPT/PDF output.
- Mapping LMS-K12 hierarchy: standard -> HE semester (`standard`) under programme (`academic_section`); subject -> `sub_std_map`; no department link exists.
- Add a migration (or confirmed schema dump) for `lms_curriculum` before extending it. Get the live schema to reconcile.

## 11. Not verified
Live DB schema/data and which menus/rights are enabled; whether the legacy or production server runs these routes; runtime behaviour of any screen or endpoint; test results; server PHP/web configuration, cron and workers; Ollama availability; the contents of root `*.md` audit docs (not relied upon); a full diff review of the mid-audit pull; Next 16 docs.
