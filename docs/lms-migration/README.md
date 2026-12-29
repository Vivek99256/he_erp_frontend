# LMS-K12 to HE migration: gap analysis and implementation plan

Audit date: 2026-12-28. Status: **proposal, no code changed.**

## How this was checked

Static reading of the four codebases. Nothing was run, and no database or external service was contacted.
"Complete" means the code path exists from screen to table. It does **not** mean it was tested or is switched on in production.

| Repo | Commit audited |
|---|---|
| LMS-K12 frontend (`lms_k12`) | `f0ee75dc`, plus 7 uncommitted paths |
| LMS-K12 backend (`next_lms_erp`) | `8e87ec83a`, plus 23 uncommitted paths |
| HE frontend (`he_erp_frontend`) | `35bd5ee` |
| HE backend (`he_erp_new`) | `682d3e3` |

Detailed appendices (files, endpoints, tables, environment variable names):

- [Documents, extraction, curriculum, textbook, Concept Intelligence](appendix-lms-extraction.md)
- [Lesson plans, classroom resources, presentations, teacher training](appendix-lms-lesson-resources.md)
- [Video and all other content features](appendix-lms-video-other.md)
- [HE current state](appendix-he-current-state.md)

## 1. Bottom line

1. **HE has a manual LMS. It has no content-generation pipeline.** Courses, chapters, topics, lesson plan forms, question bank and papers, and outcome-based education (PO/CO) screens work from hand-entered data. Document ingestion, extraction, concepts, Concept Intelligence, automatic lesson plans, notes, PPT, teacher training and video are absent.
2. **Code cannot be copied across as it is.** LMS-K12 is Laravel 12 / PHP 8.2 / Tailwind 4. HE is Laravel 9 / PHP 8.0+ / Tailwind 3.
3. **The data model is a good match.** HE uses the same core tables (`standard`, `subject`, `sub_std_map`, `chapter_master`, `topic_master`), with `standard` acting as the semester.
4. **The work has a strict dependency order.** AI provider layer, then documents, then extraction and Concept Intelligence, then everything else. An automatic lesson plan is only built when every concept has all 18 intelligence sections.
5. **Extraction is tuned to Indian school books.** Running it on university syllabi and textbooks needs new rules, and its accuracy there is unknown.
6. **Some things in the request do not exist in LMS-K12** (section 3). Those are new development, not migration.

## 2. Decisions needed before implementation

| # | Question | Recommendation |
|---|---|---|
| D1 | How to bridge Laravel 9 and 12? | **A separate Laravel 12 "content service"** inside HE, using the HE database and accepting the same JWT. Source code ports with far less rewriting and existing HE code is untouched. Costs: a second deployment, and permission rules must stay consistent. Alternatives: upgrade HE to Laravel 12 (large regression surface, very few tests) or back-port everything to Laravel 9 (rewrite cost, permanent drift). |
| D2 | What is in scope beyond your sections A to G? | Include the assessment features (AI question bank, question-paper extraction, answer-sheet marking, H5P). Treat PAL/adaptive learning, simulations, career tools and G2G corporate course AI as separate later decisions. PAL is the largest single area. |
| D3 | Which paid services are acceptable? | LMS-K12 generation already depends on paid model APIs (Gemini, Claude, DeepSeek, OpenRouter) and, for one PPT method, Gamma. Keeping the same quality means keeping at least one. Drop Gamma unless you need it. The video renderer (Remotion) needs a paid company licence for for-profit organisations with more than 3 employees; the voice engine is local and free but needs attribution and a licence review. |
| D4 | What does "course" mean in HE? | Programme = `academic_section`, semester = `standard`, course = subject offered in a semester (`sub_std_map`). Departments exist only for HR today. Say if courses must be linked to departments. |
| D5 | Three lesson-plan systems plus a legacy daily planner exist. Which ones? | Port the automatic chapter plan and the period-level planning. Drop the two legacy Blade versions. |
| D6 | Where is a safe development database? | The configured HE database host is remote. I need a local or disposable copy, or at least a schema-only dump. |
| D7 | Can you supply sample HE material? | Several syllabi and textbooks from real programmes, in the languages you need. Without these, extraction cannot be tuned or accepted. |

## 3. Where the request goes beyond what LMS-K12 does

| Requested | What LMS-K12 actually has |
|---|---|
| Image extraction | Only the position of figures is recorded. No image files, and textbook concepts carry no pictures. New development. |
| Offline video generation | Rendering and voice run on the server. The script is written by Gemini. A no-AI mode exists but is off by default, and its hand-built drafts cannot be rendered. |
| Manual video plan creation | Editing narration and key points of a generated plan, or the offline draft studio above. |
| Lesson plan fields | 12 or so fields (values, SEL, STEM, games, marks and others) are never filled automatically unless AI enrichment is switched on. |
| Presentation formats | The "course presentation" flow lists 7 formats; only 2 generate. |
| Teacher training | A slide deck generator plus a manual resource library. No separate activities, methodology or certification module was found. |
| Practice materials, mind maps, posters | No dedicated generator. Practice comes from the question bank and study documents; mind maps and posters are uploads. |

Also note that several source features are switched off by default (timetable scheduling, AI intelligence fill, offline video) or limited to hard-coded chapter lists. Please confirm which ones are live for your schools, so "same as LMS-K12" has a clear meaning.

## 4. Comparison

Status in HE: **Present**, **Partial**, **Missing**.

| Area | LMS-K12 | HE | What HE has today |
|---|---|---|---|
| Upload, classification, library, versions, trash, audit | Complete (auto-purge not scheduled) | Missing | Mock screens; scattered per-module uploads |
| PDF text, tables, offline OCR, batching, retry | Complete | Missing | Nothing |
| Image extraction | Largely missing | Missing | Nothing |
| Curriculum extraction, review, store | Complete | Missing | Nothing |
| Curricular goals, competencies, learning outcomes | Complete | Partial | PO/CO mapping and chapter outcomes; no goals or competencies |
| Curriculum plan (manual) | Present | Present | `lms_curriculum` has no migration |
| Textbook extraction | Complete | Missing | Nothing |
| Chapters and topics | Complete | Present (manual) | Manual and bulk entry |
| Concepts and Concept Intelligence (18 sections) | Complete | Missing | No concept table |
| Lesson plan, manual | Present | Present | Large pedagogy form |
| Lesson plan, automatic, and alignment | Complete | Missing | Nothing |
| Timetable scheduling and execution tracking | Built, off by default | Missing | Nothing |
| Revision notes, remedial, activity documents | Complete | Missing | Text fields for activities only |
| Classroom PPT (several methods) | Complete | Missing | PPT only as an attachment type |
| Teacher training content | Complete | Missing | Nothing |
| Video generation | Complete (AI mode) | Missing | Nothing |
| Coherence map | Present | Partial | Manual topic links; no generated graph |
| Question bank, papers, blueprints | Complete, with AI | Partial | All manual |
| Question-paper PDF extraction | Complete | Missing | Nothing |
| Online exam, quiz, proctoring | Complete | Partial | Some back-end references, no screens; no proctoring |
| AI answer-sheet marking | Complete | Missing | Manual exam office screens |
| Homework and assignments | Complete, with AI marking | Partial | Manual |
| H5P authoring (about 15 types) | Complete | Missing | Nothing |
| PAL / adaptive learning | Mostly complete | Partial (very small) | Misconception library, pedagogy settings |
| Virtual lab activities, simulations | Complete | Missing | Nothing |
| Image library | Complete | Missing | Nothing |
| AI provider settings, usage, governance | Complete | Missing | Nothing |
| AI assistant / tutor | Complete | Partial | Local Ollama help assistant |
| Leaderboard, engagement, career | Mostly complete | Present or partial | Not compared screen by screen |

## 5. Required changes

### Backend
- **AI layer:** providers, encrypted keys, per-module model choice, fallback, usage and cost log, rate limits. Prerequisite for every generator.
- **Background processing:** HE runs jobs inline (`QUEUE_CONNECTION=sync`). Add a database or Redis queue, supervised workers per queue (extraction, lesson plans, documents, presentations, video), scheduler cron, job status and recovery.
- **Services to port:** documents, curriculum, textbook, lesson planning, study documents and decks, teacher training, video, question generation, then the later-phase features.
- **APIs:** new routes under the guarded `api/v1` pattern (or the content service), tenant taken only from the token, menu rights for each new screen.
- **Tools:** `pdf-engine` (Node 20.16+), `video-engine`, `voice-engine`, `edu-core`. The last three have no school-specific logic as far as checked and can be shared between both products.

### Frontend
- **File upload and download path.** The HE proxy forwards JSON only, so uploads, PDFs, PPTX and video cannot pass through it. Needs multipart upload (or direct-to-storage) and binary/streaming download.
- Replace the mock document and AI screens with real ones.
- Port about 18k lines of document screens plus lesson plan, study deck, presentation and video screens into HE's `features/` structure and UI kit, converting Tailwind 4 styling to 3.
- Split the 7,000-line LMS chapters page into HE components instead of copying it.
- Move generation prompts out of the browser (`sideDrawer.tsx` builds them there) into the backend.
- Register menus in the database-driven menu, the screen registry and the proxy allow-list.
- Read the Next.js guides in `node_modules/next/dist/docs/` before writing code, as `AGENTS.md` requires.

### Database
Additive migrations only, after comparing against the real HE schema.

| Group | Tables |
|---|---|
| AI | `ai_api_keys`, `ai_models`, `ai_generation_runs`, usage and policy tables |
| Documents | `document_master`, `document_history`, `document_extractions`, `document_pdf_extractions`, `document_pdf_extraction_batches` |
| Curriculum | `curricular_goals`, `curriculum_theme_references`, `curriculum_learning_outcomes`, `curriculum_competencies`, `curriculum_goal_lo_mapping`, `curriculum_competency_lo_links`, `curriculum_chapter_links`; a migration for the existing `lms_curriculum` |
| Concepts | `lms_concept`, `semantic_intelligence`, `lms_concept_intelligence_index`, tab labels, `lms_concept_outcome` (no migration in the source either) |
| Lesson plans | generation runs, revisions, healing, schedules and links, period tables |
| Content and video | new columns on `content_master`, `study_deck_images`, `lms_video_projects` |
| Later phases | question extraction, evaluation, H5P, PAL, simulation and image library tables |

The source migrations are not a reliable record: its own code notes at least one that was never applied to the live database. Source schema should be confirmed from a dump.

### Integrations and configuration
- At least one model provider, object storage for HE (the source video default publishes to the **LMS bucket** and must be changed), and a shared cache.
- Server software: PHP 8.2 (for option D1), Node 20.16+, Python 3.10+ for voice, headless Chrome for rendering. A fresh video engine is about 575 MB and the English voice model 87 MB.
- Environment variable groups: `PDF_ENGINE_*`, `TEXTBOOK_*`, `LESSON_PLAN_*`, `CLAUDE_*` and other provider keys, `AI_*`, `COURSE_PRESENTATION_*`, `STUDY_DECK_*`, `VIDEO_*`, `DO_SPACES_*`. Full lists are in the appendices.

## 6. Academic mapping (school to HE)

| School concept | HE equivalent | Change needed |
|---|---|---|
| School `sub_institute_id` | Institute | Same column. Remove the "institute 1 is the shared library" assumption. |
| `syear`, term | Academic year, term | Source rejects requests when no term is current; check HE calendars. |
| `grade_id` | Programme (`academic_section`) | Relabel |
| `standard_id` | Semester (`standard`) | Remove parsing of "Class 1 to 12" from names |
| Subject in a standard | Course in a semester (`sub_std_map`) | Add credits and L-T-P if required |
| Division | Division / batch | Same |
| Chapter, topic, concept | Unit, chapter, topic, concept | `lms_units` already groups chapters |
| Goals, competencies, outcomes | PO, CO and chapter outcomes | Define the mapping and connect to HE attainment |
| Board, NCERT, NEP school wording | University, regulation, AICTE/UGC style | Rewrite detectors and prompts |
| Period (default 40 min), weekly timetable | Lecture, tutorial, practical hours | Adapt duration and scheduling |

**Fix before anything generates content:** video and other writers take the reading level from digits in the standard name. "Semester 3" would be written for a grade 3 child. Level must become an explicit setting.

## 7. Implementation phases

Each phase ends with passing tests and your review before the next starts. Nothing is committed or deployed without your approval.

| Phase | Content | Exit check |
|---|---|---|
| 0. Preparation | Decisions above, freeze a source commit, isolated database, schema comparison, HE security fixes | Environment runs locally; no remote writes possible |
| 1. Foundations | Service or upgrade, AI layer, queues and workers, file upload and storage, permissions | A test job runs end to end with a fake model |
| 2. Documents | Upload, classification, library, PDF engine, OCR, progress, retry | Sample HE PDFs processed |
| 3. Curriculum | Extraction, review, store, goals and outcomes mapped to CO/PO, chapter mapping | An HE syllabus stored under the right course and semester |
| 4. Textbook | Chapters, topics, concepts, 18 intelligence sections, images (new) | A textbook chapter passes the completeness gate |
| 5. Lesson plans | Automatic plan, alignment, revisions, manual edit, then scheduling and execution | Plan generated automatically after store |
| 6. Classroom resources | Revision notes, remedial, activities, PPT methods, viewer and downloads | Each type generated and downloaded |
| 7. Teacher training and automation | Training decks, resource library, auto-generation agents (off by default) | Deck generated; spend limits enforced |
| 8. Video | Plan, review, voice, render, publish | An HE topic rendered at the correct level |
| 9. Assessment | Question generation, papers, extraction, evaluation, homework marking, H5P | Per-feature acceptance |
| 10. Optional | PAL, virtual labs, simulations, image library, tutor | Scoped separately |

Scale, to set expectations: the document area alone is about 41,000 lines of backend and 18,000 of frontend code; lesson plans and classroom resources are roughly as large again or larger. This is a multi-phase programme, not a single change.

## 8. Compatibility risks

1. Framework versions (D1), including `dompdf` 2 versus 3.
2. Extraction accuracy on university material; heuristics assume school books.
3. Scheduling depends on source table names for timetable, homework and calendar. A mismatch would make triggers stop silently.
4. Workers, scheduler and long renders must be supported by the HE hosting. The source also starts a queue worker from a web request, which is fragile in production.
5. Automated agents default to generating content unattended, which spends money. Ship them off.
6. Video files are also stored inside the database (`content_master.video_data`), which needs large packet and memory limits and grows backups. Store them in object storage only in HE.
7. The LMS-K12 source is still changing; without a frozen commit, parity is a moving target.

## 9. Security findings

Found by reading code. None were exploited or tested.

### HE, existing today (fix in phase 0, independent of this migration)
1. **A hard-coded OpenAI key** is in `AJAXController.php` near line 2718, reachable through an unauthenticated `chat` route. **Please rotate the key now.**
2. An anonymous file upload (`ckeditor`) keeps the original extension inside `public/`, which can allow code execution depending on server setup.
3. An unauthenticated `transferDocs` route copies a caller-chosen folder to public storage.
4. Adding `type=API` to a request skips session, menu and permission checks on legacy routes.
5. Legacy APIs trust the institute id sent by the caller; some build SQL by joining request input.

### LMS-K12, must not be carried over (and worth fixing at source)
1. **Document routes check for a valid token but not for staff.** A student's id is looked up in the staff table, so a student could upload and approve curriculum or textbook content, and on an id clash inherit a staff member's rights.
2. Concept Intelligence list and detail are not filtered by institute, so one school can read another's.
3. Some generation routes take the user and institute from the request body.

## 10. Testing strategy

- **Isolation:** a local MySQL/MariaDB copy. SQLite is not enough, because the source uses MySQL-only functions. Block outbound calls; use a fake model provider and recorded responses; use separate test storage.
- **Port the source tests** (about 15,000 lines for documents alone, plus the PDF engine's).
- **Parity tests:** run the same files through both systems and compare the output of the deterministic steps.
- **HE acceptance:** your sample syllabi and textbooks, with expected chapters, topics and outcomes agreed in advance.
- **End to end:** upload, extract, review, approve, lesson plan, resources, PPT, video, download, per role.
- **Access tests:** students blocked from staff actions; no cross-institute reads or writes.
- **Regression:** existing HE screens and APIs, frontend type check, screen coverage script. HE has no frontend tests and no LMS tests today, so baselines must be written first.

## 11. Migration checklist

Phase numbers match section 7. "New" marks work that is not a straight port.

### Foundations
- [ ] F1 Service or framework decision implemented (1)
- [ ] F2 AI providers, keys, models, fallback, usage log, limits, governance screens (1)
- [ ] F3 Queues, workers, scheduler, job status and recovery (1)
- [ ] F4 Binary upload and download through the frontend (1, new)
- [ ] F5 Object storage and signed links (1)
- [ ] F6 Menus and role permissions (1)
- [ ] F7 Explicit academic level setting (1, new)

### Document management
- [ ] D-01 Single, folder and zip upload with duplicate detection (2)
- [ ] D-02 Classification and curriculum auto-detection (2)
- [ ] D-03 Library, search, browse tree, tags (2)
- [ ] D-04 Metadata edit, visibility, permissions with staff check, audit (2)
- [ ] D-05 Versions, trash, restore, scheduled purge (2)
- [ ] D-06 Preview and download (2)
- [ ] D-07 PDF text, layout, tables (2)
- [ ] D-08 OCR and language choice (2)
- [ ] D-09 Large-file batching, progress, cancel, retry, recovery including curriculum (2)
- [ ] D-10 Image extraction (4, new)

### Curriculum
- [ ] C-01 Goals, competencies, learning outcomes, units (3)
- [ ] C-02 Instructional hours and periods (3)
- [ ] C-03 Hierarchy and goal/competency-to-outcome mapping (3)
- [ ] C-04 Offline derivation and AI gap filling (3)
- [ ] C-05 Review, manual entry, validation, approve, store (3)
- [ ] C-06 Curriculum-to-chapter and outcome-to-chapter mapping (3)
- [ ] C-07 CO/PO and attainment link (3, new)
- [ ] C-08 Curriculum planning and outcome dashboards (5)

### Textbook and concepts
- [ ] T-01 Chapter, topic, concept extraction (4)
- [ ] T-02 Review, edit, skip, manual topic and concept (4)
- [ ] T-03 Approve, store, tree view, readiness (4)
- [ ] T-04 Rebuild, fresh re-extract, versions (4)
- [ ] T-05 Curriculum and textbook alignment (4)
- [ ] T-06 Intelligence sections: overview, knowledge, abilities, skills, competencies, Bloom's, depth of knowledge, prerequisites, misconceptions, real-world use, pedagogy, objectives, outcomes, assessment blueprint, rubrics, relationships, evidence, reasoning (4)
- [ ] T-07 Fill missing, confirm, regenerate with accept or discard (4)
- [ ] T-08 Intelligence viewer and tab labels, filtered by institute (4)
- [ ] T-09 Coherence map (4)

### Lesson plans
- [ ] L-01 Automatic chapter plan after textbook or curriculum store (5)
- [ ] L-02 Period and day plans with all fields (5)
- [ ] L-03 Duration engine and explanation (5)
- [ ] L-04 Curriculum alignment (5)
- [ ] L-05 Validation, self-repair, retry, backfill (5)
- [ ] L-06 Manual create and edit, content and question-paper linking (5)
- [ ] L-07 Protected plans and suggested revisions (5)
- [ ] L-08 Macro, meso, micro planning and monthly plan (5)
- [ ] L-09 Timetable scheduling, teacher and student day (5)
- [ ] L-10 Execution record, progress, homework, assessment results (5)

### Classroom resources and presentations
- [ ] R-01 Revision notes with online notebook and PDFs (6)
- [ ] R-02 Remedial class (6)
- [ ] R-03 Activity document and interactive activity player (6)
- [ ] R-04 Worksheets and stored-data documents (6)
- [ ] R-05 Vocabulary cards and flashcards (6)
- [ ] R-06 PPTX generation with all layouts (6)
- [ ] R-07 Interactive study deck, images, PDF (6)
- [ ] R-08 Course presentation choose, draft, approve (6)
- [ ] R-09 No-model deck from stored data (6)
- [ ] R-10 Branching scenario and story lesson (6)
- [ ] R-11 Gamma slides (6, only if D3 says yes)
- [ ] R-12 Content viewer, downloads, show or hide review, uploads (6)

### Teacher training and automation
- [ ] TT-01 Training deck by chapter and by concept, with status (7)
- [ ] TT-02 Training-tab notes, activity and remedial documents (7)
- [ ] TT-03 Teacher resource library (7)
- [ ] TT-04 Batch generation and auto-generation agents (7)

### Video
- [ ] V-01 Plan generation, validation, fact check (8)
- [ ] V-02 Review, edit, approve, reopen, retry, discard (8)
- [ ] V-03 Voice-over, language options, attribution (8)
- [ ] V-04 Render, resume, subtitles, poster, frame cleanup (8)
- [ ] V-05 Preview, download, publish, history (8)
- [ ] V-06 Offline planner, draft studio, offline voices, images (8)
- [ ] V-07 Visual engine v2, maths speech, 3D (8, off or experimental in source)

### Assessment
- [ ] A-01 Question bank with AI generation in all formats (9)
- [ ] A-02 Question paper builder, templates, PDF (9)
- [ ] A-03 Question-paper PDF extraction (9)
- [ ] A-04 Blueprints and chapter assessment generator (9; the school progress card is dropped or redefined)
- [ ] A-05 Online exam, quiz, proctoring (9)
- [ ] A-06 AI answer-sheet marking (9)
- [ ] A-07 Homework, assignment, project with AI marking (9)
- [ ] A-08 H5P authoring and AI drafts (9)

### Optional, scope to be decided
- [ ] O-01 PAL: diagnostic, adaptive practice, learning path, next-action engine, misconceptions, content model, pedagogy, knowledge graph, gamification, labs, AI explanations, reports, video and image harvesting (10)
- [ ] O-02 Virtual lab activities and simulations (10; the simulation player's source is in neither repo)
- [ ] O-03 Image library (10)
- [ ] O-04 AI tutor and chatbot (10)
- [ ] O-05 Authored content command-line tools (10; do not copy school content)
- [ ] O-06 G2G corporate course AI (10)
- [ ] O-07 Career, engagement and report screens: compare one by one (10)

## 12. Not verified

- Runtime behaviour of either system, any test result, and extraction accuracy.
- Live database schemas, menu rights, and which features or model keys are switched on.
- Server configuration, workers and cron on the HE host.
- Most large source services were sampled, not read line by line. PAL, H5P, agents, career and legacy screens were judged mainly from routes and file names.
