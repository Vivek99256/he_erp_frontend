# LMS-K12 source audit: lesson plans, classroom resources, presentations, teacher training

Read-only static audit (no artisan, server, DB or external call; no .env values read).
BE = `C:\vivek work\next_lms_erp`, FE = `C:\vivek work\lms_k12`. Line counts are approximate.

**Status meaning:** *Complete* = the code path is wired end to end in source. It does NOT mean it was run or that production data or flags enable it.
*Partial* = a documented limit or gap in code. *Flagged off* = implemented but the config default disables it.

**Important:** both source repos have uncommitted changes (not made by this audit).
BE: `.env.example`, `ChapterLessonPlanBuilder.php`, `ChapterLessonPlanInputs.php`, offline-video files. FE: offline-video files and `.next-flow-test/`.
The source is moving, so freeze a commit before porting.

## 1. There are THREE lesson-plan systems (plus one legacy daily planner)

| # | System | Storage | UI | Engine |
|---|---|---|---|---|
| A | Automatic **chapter lesson-plan document** (the newest, what auto-triggers) | `lms_lesson_plan` + `lms_lessonplan_dayswise`, state in `lesson_plan_generation_runs` | FE `app/course-master/lesson-plan-doc/*` | `app/Services/LessonPlanning/` (46 files incl. Scheduling, ~10.6k lines). Deterministic; AI optional and off |
| B | **Lesson Intelligence** (macro, meso, micro) | `lms_intelligence_lesson_plans`, `lms_lesson_plan_periods`, `lms_lesson_plan_concepts` | FE `app/course-master/lesson-plan/[courseId]/*`, `app/lms/lesson-plan`, `app/lms/monthly-plan` | `app/Services/LessonIntelligence/` (4 files, ~2.5k). Phases 0-2 arithmetic; phase 3 LLM |
| C | Legacy manual Blade lesson plan (`lms_lessonplan`, `curriculum_lessonplan`) | same tables as A | Blade `resources/views/lms/lessonplan/*` (~1.6k) | `lms_lessonplanController` (675), `curriculumLessonplanController` (191) |
| D | School-setup **daily lesson planning + execution** | `lessonplan`, `lessonplan_execution` | Blade `school_setup/show_lessonplanning*`, mobile `add_teacherLessonPlanning(Execution)` | `lessonplanningController` (308), report controller (72), `teacherapiController` ~L1164-1260 |

A and B meet only in scheduling: A's scheduler writes A's days onto B's period tables.

## 2. What auto-triggers lesson-plan generation

Central decision point: `ChapterLessonPlanOrchestrator` (BE, app/Services/LessonPlanning). No Laravel model observers or domain events are involved; triggers are direct calls, a SQL write watcher and the scheduler.

| Trigger name | Source | Effect |
|---|---|---|
| `textbook_stored` | `api/v1/TextbookController.php:~212` after textbook approve/store (after ChapterSelfHealer) | `triggerForDocument`: chapters created by that document (max 500) are queued or recorded blocked |
| `curriculum_stored` | `api/v1/DocumentController.php:~1610` `approveCurriculum` | re-evaluates chapters that already have a run, in the covered standard+subject |
| `chapter_linked` | `DocumentController.php:~1582` approving a chapter-to-unit link | one chapter |
| `chapter_mapped` | `Services/Documents/Curriculum/CurriculumChapterMappingService.php:~226` | one chapter |
| `screen_opened` | `LessonPlanGenerationApiController::status` | only for chapters that already have a run, or if backfill is on |
| `manual_start` | POST `lesson-plan-doc/generation/start` | retry/start |
| `data_corrected` | `ResumeBlockedChapterLessonPlanJob` (dispatched by `ChapterConceptRepair`) | resumes blocked run only if the input hash changed |
| `scheduled_discovery` | schedule `lessonplans:process-pending` every minute (`app/Console/Kernel.php:~192`) | picks up pending, blocked, failed (max 3 auto attempts) and reconciles completed runs by `inputs_hash` |
| table writes | `Scheduling/LessonWriteWatcher` (`DB::listen`, registered AppServiceProvider:64) on lms_concept, chapter_master, semantic_intelligence, curriculum tables, timetable, calendar_events, content_master, homework etc. | fires `LessonSyncJob`. **Only active when `LESSON_PLAN_AUTO_SCHEDULE` is true (default false)** |

Flow: enqueue -> `GenerateChapterLessonPlanJob` (connection `lesson_plans`, queue `lesson-plans`, tries 1, timeout 600) -> inputs -> self-heal -> concept repair -> optional AI fill -> completeness gate -> `ChapterLessonPlanBuilder` -> insert plan + days -> `ScheduleLessonPlanJob` (if auto_schedule) -> `LessonPlanSync` (timetable placement, resource linking, homework proposals, and `LessonContentGenerator` -> `GenerateLessonContentJob` if `LESSON_PLAN_AUTO_GENERATE_CONTENT`).

Gates that matter:
- `require_complete_intelligence` (default **true**): no plan unless every concept has all **18** Concept Intelligence sections; `require_valid_intelligence` (default true) rejects placeholders.
- `ai_complete_intelligence`, `ai_enrich_plan` default **false**, so incomplete chapters sit `blocked`.
- `backfill_enabled` default false. A plan is only inserted when none exists for school+standard+subject+chapter. Edited, approved or hand-written plans get a **suggested revision**, never an overwrite (`content_hash` check).
- Worker is auto-started by the app (`LessonPlanWorker`, `AutomationRecoverRunner`, commands `automation:recover --loop`, `documents:recover-pipeline` every 5 min).

Other commands: `lessonplans:generate-chapter|preview|extraction-plan|repair-concepts|sync-documents`, `lesson-plans:repoint-year`, `outcomes:link-chapters` (schedule off unless `OUTCOME_LINK_SCHEDULE`).

**Second automation (content, not lesson plans):** `CourseCatalogueHierarchyValidator`: scheduled `lms:validate-catalogue-hierarchy --institute=1` every 30 min plus an every-minute `tickActiveAgents`. Its state defaults `auto_generate_content` to **true** when unset, and then runs `TeachLearnAgentPipelineService` (1.8k lines), which queues missing Presentation, Teacher Training, study documents, branching scenario and Assessment. It is also controlled from routes/ai.php `teach-learn/catalogue-agent/*` (start, stop, run-now, interval, auto-generate toggle/batch, resource-status/retry, pipeline). Controller 767 lines, validator 1,137.

## 3. Lesson plan features

### 3A. Chapter plan document (system A)
- Endpoints (BE routes/api.php ~730-783): `lesson-plan-doc` (show), `/save`, `/generation`, `/generation/start`, `/duration`, `/revisions`, `/revisions/show|edit|accept|reject|approve-plan`, `/topics`, `/mapping-options`, `/content-search`, `/question-paper-search`. Writes behind `api.session`, `lms.auth`, `perm:lms.content,create`.
- Controllers: Document (237), DocumentWrite (230), DocumentLookup (189), Generation (88), Revision (132).
- Fields built (see `ChapterLessonPlanBuilder::FIELD_MAP`, file 1,163 lines): periods, teaching/assessment/learning time, focus point, learning objective, knowledge and skill outcomes, prerequisites, pedagogical process, innovative pedagogy, activities, real-life application, classroom presentation, classroom diversity, self-study homework, assessment, assessment questions, rubric criteria, tags. Day rows: topicname, classtime, duringcontent, assessmentqualifying, learningobjective, learningoutcome, pedagogicalprocess, resource, closure, selfstudyhomework, assessment.
- **Partial by design:** values integration, global connection, cross-curricular, SEL, STEM, vocational, simulation, games, self-study activity, assessment activity, marks, hard words are never filled automatically (`UNSOURCED`), unless AI enrich or manual edit.
- Duration: `ChapterPeriodPlanner` (201), `TeachingTimeEstimator` (294), `TeachingDayCalculator`, `UnitHourPlanner/Distributor`, `ChapterDurationBreakdown`. Priority: approved curriculum link minutes, auto unit match, textbook-declared periods, content estimate. MAX_PERIODS 30.
- Alignment: `curriculum_chapter_links`, `curriculum_theme_references`, `curriculum_learning_outcomes`, `curriculum_competencies`, `curricular_goals`; `ChapterCurriculumAutoResolver`, `OutcomeEvidenceMatcher`.
- Validation/repair: `ChapterSelfHealer`, `ChapterConceptRepair`, `ChapterIntelligenceSanitizer`, `ExtractionCorrectionApplier`, tables `chapter_healing_attempts`, `lesson_plan_revisions(+_events)`.
- Labels translated for Hindi and Gujarati (`LessonPlanLabels`).
- FE: `LessonPlanDocumentPanel.tsx` (777), editor form (699), rich text, activity picker, mapping rows, revision compare/history dialogs, duration dialog; `data/lessonPlan*.ts`, `lib/course-master/lesson-plan-*.ts`.
- Field-level AI assist in FE: `components/ai/AiFieldAssistant` + `lib/ai/field-edit/prompt.ts` (267). Backend of this assist not traced.

### 3B. Scheduled lessons and execution tracking
- Endpoints `lesson-schedule/*`: plan, teacher, student, record, sync, remove, timetable, homework, homework/assign, assessment/list, assessment/record, progress, my-work, resource/review. Controllers LessonScheduleApi (205), LessonWorkApi (220).
- Services: `Scheduling/` 19 files ~3.1k (slot allocator, reconciler, substitutions from proxy data, homework, assessment, resource linker, execution, deterministic documents, study slides).
- Tables: `lesson_plan_schedules`, `_schedule_items`, `_resource_links`, `_homework_links`, `_homework_rows`, `_assessment_links`, `_assessment_results`, `_content_requests`, `lesson_sync_events` (migrations 2026_12_27, 2026_12_28); plus `lms_intelligence_lesson_plans`, `lms_lesson_plan_periods`.
- FE: schedule-panel (246), progress-panel (166), lesson-content-panel, `lib/course-master/lesson-schedule.ts` (370), dashboard `TodayLessonsPanel`, `StudentLessonsPanel`.
- **Flagged off** by default (`LESSON_PLAN_AUTO_SCHEDULE`); migrations are brand new (dated latest in the repo), so production use is unlikely to be established. Not verified.

### 3C. Lesson Intelligence (system B)
- Endpoints `lesson-intelligence/*`: dropdowns, dropdowns/filter, capacity, calendar-events, macro-plan(/show), meso-plan/{planId}(/teachers,/periods), micro-plan/period/{id}, micro-plan/plan/{id}/batch. Also `intelligence/lesson-plans`, `lesson-plan-detail`, `lesson-plan-periods` (create/update/delete), `lesson-plan-lookup/{chapters,periods,teachers}`, `monthly-plan`.
- Services: LessonIntelligenceService (1,113), MacroPlan (557), MesoPlan (438), MicroPlanner (379). Controller 605; period API 337.
- Coherence with execution: period rows have status, actual_duration_min, completion_percent, engagement_rating, teacher_notes, completed_at, original_date, reschedule_reason.
- LLM only in MicroPlanner: `AiModelClientFactory->for('lesson_planning')`; prompt in `MicroPlannerService::buildPrompt` and context builders.
- FE: lesson-plan page (2,703, calendar, add-lesson, concept intelligence views), LessonIntelligencePanel (578), DetailDialog (316), curriculum page (1,171), unit-mapping panel (252), monthly-plan (1,276), `app/lms/lesson-plan` (1,270), curriculum-planning screens (~3k).

### 3D. Coherence map
FE `app/course-master/[courseId]/chapters/_coherence-map/` (~3.5k lines, @xyflow/react); BE `CoherenceMapApiController` (585), `api/PAL/CoherenceMapController` (600), `concept_prerequisite` table, PAL coherence commands. Overlaps the concept/PAL domain; not traced further.

## 4. Classroom resources

Store for almost everything: `content_master` (typed by `content_category`, `source`, `file_type`, `filename`), files on disk `digitalocean` (Spaces). Legacy writer `contentController::storeGammaContent`.

**Dispatch order in `POST lms/gamma-content-master`:** (1) Revision Notes / Remedial / Activity -> study-document pipeline (browser prompt ignored); (2) teacher training -> background agent (`CLAUDE_TEACHER_TRAINING_AGENT`, default true); (3) chapter in `CLAUDE_CONTENT_CHAPTER_IDS` -> `ContentGenerationService::generate`; (4) other non-presentation -> central AI provider -> dompdf PDF; (5) other presentation -> Gamma API, polled synchronously up to 90x5s, stored as a link.
The same service also serves `intelligence/content/generate` (authenticated) and `lms/content/author` (+ `/authoring-vocabulary`; config `lms_content.authoring_types`: presentation, teacher_training, revision_notes, classroom_activity, video(upload only), question).

| Resource type | Generation | Output | Key code | Status |
|---|---|---|---|---|
| Revision Notes | StudyDocumentService (LLM) | structured JSON sidecar + PDF (revision & practice copies, 8-10 pp) + online notebook | `StudyDeck/Documents/` (22 files, 10.4k), `GenerateStudyDocumentJob` (270) | Complete |
| Remedial Class | same | PDF (10-12 pp) + remedial journey UI | same | Complete |
| Classroom Activity (document) | same | teacher edition + student handout PDF | same | Complete |
| Classroom Activity (interactive) | **authored JSON only**, command `lms:store-classroom-activity` | `lms-classroom-activity` endpoint, player | `ClassroomActivityDocument`, FE `components/classroom-activity` (~1k) | Partial: no generator |
| Presentation (PPT) | see section 5 | pptx/pdf/interactive/link | | Complete for slides |
| Worksheet | only `DeterministicLessonDocuments` from a stored plan (no model), or upload | PDF, hidden until reviewed | Scheduling | Partial |
| Teacher Training (stored-data doc) | same deterministic builder | PDF | | Partial |
| Vocabulary cards | **authored only**, `lms:store-vocabulary-class` | flashcard deck, `lms-vocabulary-class` | `VocabularyClassDeck` | Partial |
| Flash cards | `flashcardController` (273), H5P flashcards (339) | | | Exists, manual; not traced |
| Chapter Assessment | `GenerateChapterAssessmentJob`, ChapterAssessmentRunner/Writer, question bank filler | | `Services/lms/*Assessment*` | Question domain; listed only |
| Branching scenario (interactive) | LLM, `lms:generate-branching-scenario`, H5P draft | H5P | `StudyDeck/Branching` (16 files, 4.4k) | Complete, gated by chapter list |
| Story lesson | LLM + illustrations | study deck | `StudyDeck/Story` (16 files, 4.4k) | Implemented; not traced |
| Practical/Prayogshala activities | `GeneratePrayogshalaActivityJob`, `prayogshala:*` command, `lms/prayogshala/*` | structured | Services/lms/Prayogshala (1.7k), config prayogshala.php, FE Prayogshala* (~2.2k) | Complete (generation + manual CRUD) |
| 3D/physics simulations | manual upload/link | `lms/prayogshala/simulations/*` | Services/lms/Simulation (3k), FE simulations (~2k) | Implemented; no AI generation seen |
| H5P (course presentation, drag drop, hotspots, MCQ, true/false, memory, blanks, etc., ~15 types) | manual editors; some from question bank / chapter | H5P packages | Services/lms/H5P (32 files, 8.7k), FE app/h5p | Likely another domain; flag it |
| Video (AI and offline) | `lms/video-generation/*`, `GenerateVideoPlanJob`, `RenderVideoJob`, `video-engine` | mp4 | | Another domain |
| Uploads: any file/link, Mindmap, Reference Notes, Assessment Aid, Educational Posters, Lesson plan, My course | manual (`lms-chapter-content/upload`, `lms-store-content`) | file/link | ApiLmsCourseController (5,160) | Upload complete. No generator found for Mindmap or Posters; the FE "teacher resources" Mindmap list (`buildTeacherResources`, page.tsx ~623) looks like placeholder cards |
| Teacher Resource library (manual) | CRUD | `lms_teacher_resource` | TeacherResourceApiController (494), lms_teacherResourceController (388); FE reuses `app/library/book_resources` (1,102) | Complete |
| Virtual classroom | manual | `lms_virtual_classroom` | virtualclassroomController (468) | Peripheral |

Viewing/review: `GET lms-content-view/{id}` HTML viewer; `lms-chapter-content` listing; FE chapters page.tsx (7,194), ContentCard (462), classroomResourceModel (454), `components/study-document` (~4k). Generated documents publish with `show_hide=1`; lesson-plan-derived ones are saved hidden for review.

## 5. Presentation generation methods (all of them)

1. **Gamma API** (`gamma-content-master` fallback; `GammaService` 183; OpenAIService `generateGammaPresentation`; `/ai/generateGammaPresentation`, `/getGammaPresentationStatus`). Themes in config/gamma.php (default-light, ash, chimney-smoke, coal, commons, blue-steel, breeze, default-dark). Formats pptx/pdf; only the share link is stored (export links return 403).
2. **LLM HTML -> native PPTX** (`ContentGenerationService::generate` + `Content/RendersContentPresentation`, 1,124 lines, phpoffice/phppresentation). Layouts: cover, tiles, content, flow, prose, table, figure, callout cards, transitions, autofit. Markup contract in `OUTPUT_FORMAT_SYSTEM`. Gated by chapter list.
3. **Study deck** (interactive + PDF): `StudyDeckService` pipeline plan -> content -> images (Openverse/Commons/textbook/image library/AI/diagrams) -> interactions -> render -> validate. `StudyDeck/` root ~12.6k lines; PDF via FPDF renderers; images in `study_deck_images*` tables; endpoints `lms-study-deck(/pdf,/image-urls)`, signed `study-deck/images/{id}`; commands `lms:generate|store|import|unstore-study-deck`, `study-deck:images-*`; FE `components/study-deck` (~7k), `lib/study-deck` (~6k).
4. **Course Presentation workflow** (teacher chooses method + format, pre-flight, draft, review, image replace, approve): `lms/course-presentation/{options,fit,workflow,preflight,status,draft,preview,generate,approve,discard,draft-image/*,stored-image/*}`; `Services/CoursePresentation` (22 files, 5.8k), controller 751, `GenerateCoursePresentationJob` (connection ai_decks, 7200 s). 10 teaching methods (explicit, inquiry, problem, project, experiential, collaborative, socratic, flipped, differentiated/mastery, gamified) x 7 formats, of which **only interactive slides and branching scenario have generators** (5 are stubs). `config/course_presentation_pilot.php` (school-1/341 chapter ids; `all_chapters` default true), `config/pedagogical_workflow.php`. FE CoursePresentationFlow (664), lib (~3k).
5. **No-model deck** from stored data: `Templates/SlideDeckAdapter` via `LessonContentGenerator` (explicit + inquiry variants).
6. **Legacy OpenAIService decks** (2,219 lines; routes/lms.php ~495-505, session-only Blade): generateLessonPlan(New) PDF, generateSlides, generateKAABSlides, IBL outline, GammaStyle PDF, generateSportsData. No K12 Next.js caller seen (not exhaustively verified). Recommend not porting without confirmation.
7. **H5P Course Presentation** manual editor/player (FE ~1.5k + player 764).

Download formats seen: PPTX, PDF, Gamma share link, H5P package, interactive web player.

## 6. Teacher Training

| Piece | Detail |
|---|---|
| UI | Side drawer "Teacher training" mode (`sideDrawer.tsx`, 1,757), scope concept or whole chapter; Teacher Workspace lane (tabs: All, Presentations, Teacher training, Interactive, Video Generation); also AI Stack agent |
| Agent path (default) | `startTeacherTraining` -> `GenerateTeacherTrainingJob` (193; tries 3, timeout 3600, unique per school/chapter/scope, state in cache) -> `TeacherTrainingDeckService` (part of 655 lines): 3 concepts / 6 slides per call, required blocks explain/activity/assess, max 130 words and 7 bullets per slide, grounded-text validation; status `GET lms/teacher-training-status`. Requires extracted textbook text |
| Legacy path | Prompts built in FE (`constructTeacherTrainingPrompt` ~L617, `constructChapterTeacherTrainingPrompt` ~L771; fixed 18 slides or 12+2 per concept, cap 50) -> Gamma |
| Other documents from the tab | Revision Notes, Activity, Remedial (stored under Classroom Resource) |
| Methodologies / guidance / reference | Inside deck content and speaker-style fields; reference material = manual `lms_teacher_resource` and uploads. No separate training-attendance or certification module found (HR training under talent management was not examined) |
| Inconsistency to note | category strings `Teacher training presentation` vs `Teacher Training` (FE, registry, data all differ) |

## 7. LLM, providers, prompts

- Central config: `App\Domain\AI\Configuration\AiModelClientFactory` with per-school provider, key, model and fallback order in DB (modules `content_generation`, `lesson_planning`, and OpenAIService per-module). Domain/AI not audited (its tables not listed here).
- Claude: config/claude.php, default model env `ANTHROPIC_MODEL` (code default `claude-opus-5`), effort high; `CLAUDE_EXECUTOR=cli` runs a local `claude` binary (dev; Symfony Process).
- Gemini (default `gemini-2.5-flash`), OpenRouter (`deepseek/deepseek-chat`), DeepSeek, Gamma (`gemini-3-pro-image` for images).
- Prompt locations: **FE `sideDrawer.tsx`** (presentation ~L479-615, training ~L617-920, documents ~L923+, `PDF_FORMATTING_INSTRUCTIONS` L150); BE `ContentGenerationService::OUTPUT_FORMAT_SYSTEM`; `contentController::classroomActivityPrompt`; `StudyDeck/{SlidePlanner,SlideContentGenerator,InteractionPlanner,...}`, `Documents/Writers`, `TeacherTraining`, `Branching/ScenarioPrompts`, `Story`; `LessonPlanning/{ChapterLessonPlanAiEnricher,ConceptIntelligenceAiCompleter}`; `LessonIntelligence/MicroPlannerService`; `OpenAIService`.

## 8. Queues, jobs, infrastructure

| Connection / queue | Jobs | Notes |
|---|---|---|
| lesson_plans / lesson-plans | GenerateChapterLessonPlan, ResumeBlocked..., ScheduleLessonPlan, GenerateLessonContent, LessonSync | database driver, shared `jobs` table |
| ai_docs / ai-docs | GenerateStudyDocument, GenerateTeacherTraining, GenerateChapterAssessment | retry_after 3900 |
| ai_decks / ai-decks | GenerateCoursePresentation | retry_after 7500; supervisor conf in deploy/course-presentation |

Also `ai_generation_runs` table, `TrackQueuedAiGeneration` listener, `ai:queue-recover` (every minute), heartbeats, ProviderGovernor, `BackgroundTick` auto-worker, throttle.contentgen.

Libraries: phpoffice/phppresentation, phpoffice/phpword, dompdf, barryvdh/laravel-dompdf, setasign fpdf/fpdi, smalot/pdfparser, league/flysystem-aws-s3-v3; FE @xyflow/react, jspdf, html2canvas-pro, katex; fonts in resources/fonts/indic; MariaDB; DigitalOcean Spaces; Redis/Neo4j are touched elsewhere (content_master Neo4j sync trigger).

## 9. Env variable names (values not read)

ANTHROPIC_API_KEY, ANTHROPIC_API_TYPE, ANTHROPIC_MODEL, ANTHROPIC_QUESTION_MODEL, ANTHROPIC_BASE_URL, ANTHROPIC_API_VERSION, GOOGLE_API_KEY, GAMMA_API_KEY, GAMMA_BASE_URL, GAMMA_MODEL, GAMMA_IMAGE_MODEL, GAMMA_THEME_ID, GAMMA_REQUEST_TIMEOUT, DO_SPACES_ENDPOINT, DO_SPACES_BUCKET, DO_SPACES_CDN, CLAUDE_* (CONTENT_CHAPTER_IDS, STUDY_DOCUMENT_CHAPTER_IDS, STUDY_DOCUMENTS, TEACHER_TRAINING_AGENT, CONTENT_SOURCE_LABEL, EXECUTOR, CLI_BINARY, CLI_MODEL, CLI_TIMEOUT_SECONDS, EFFORT, MAX_OUTPUT_TOKENS, TIMEOUT_SECONDS, RATE_LIMIT_*, QUESTION_*), DERIVED_CONTENT_SOURCE_LABEL, LESSON_PLAN_* (AI_INTELLIGENCE, AI_FIELDS, AI_CHAPTERS, AI_REQUEST_BUDGET, AUTO_SCHEDULE, AUTO_GENERATE_CONTENT, AUTO_REPAIR, AUTO_START_WORKER, AUTO_START_RECOVERY, BACKFILL, REQUIRE_COMPLETE_INTELLIGENCE, REQUIRE_VALID_INTELLIGENCE, SELF_HEAL, HEAL_*, WATCH_WRITES, QUEUE*, JOB_TIMEOUT, PAST_TERM_END, RECONCILE_*, STALE_RUNNING_SECONDS, CONTENT_KINDS_PER_CHAPTER), AUTOMATION_RECOVER_SINCE, AUTOMATION_RECOVER_DATABASES, COURSE_PRESENTATION_*, STUDY_DECK_*, MOBILE_PAGE_BUILDER_FRONTEND_URL, AI_DOCS_*, AI_DECKS_*, AI_GOV_*, AI_QUEUE_*, PRAYOGSHALA_*, OUTCOME_LINK_SCHEDULE, API_GUARD_ENFORCE, LMS_API_AUTH_ENFORCE. FE: NEXT_PUBLIC_ERP_BASE_URL, NEXT_PUBLIC_COURSE_PRESENTATION_ALL_CHAPTERS.

## 10. DB tables and migration notes

With migrations: content_master (2023 + later adds: user_profile_name, concept_id, source, embeddings, video_data), lms_lesson_plan (+2026_05_16), lms_lessonplan_dayswise, lessonplan, lessonplan_execution, lms_teacher_resource, lms_virtual_classroom, lms_intelligence_lesson_plans, lms_lesson_plan_periods, lms_lesson_plan_concepts (2026_06_17), lesson_plan_generation_runs (12_23, 12_24, 12_25), lesson_plan_revisions (12_26), healing + schedule + execution tables (12_27, 12_28), ai_generation_runs, curriculum_* (12_22), study_deck_images, lms_catalogue_agent_state / _validations / _content_tasks, lms_concept, semantic_intelligence, lms_learning_outcomes, lms_units, chapter_master, topic_master, sub_std_map, standard, subject, timetable, period, period_details, calendar_events, academic_year, result_create_exam, homework.
Schema drift: the 2026_07_24 migration adding content_master.content_type/presentation_type is, per a code comment in ContentGenerationService::persist, **not applied** to the live DB. Comments also say the live schema differs elsewhere. Do not treat migrations as the source of truth. I did not do a column-by-column table-without-migration check.

## 11. School-specific assumptions to replace for HE

| Assumption | Where | HE impact |
|---|---|---|
| `sub_institute_id` tenancy; `1` is a shared platform tenant (MASTER_CONTENT_INSTITUTE_ID, sub_std_map fallback, scheduled agents) | everywhere | tenant model mapping |
| `syear`, academic_year, term dates | plans, content, timetable | semester / academic term |
| `grade_id`, `standard_id`, `division_id` (section), `subject_id`; content_master.grade_id NOT NULL | all resources, schedules | programme, semester, course, batch/section |
| Board prefix parsing from standard names ("CBSE-Class 10", "gseb-"), CBSE default in activity prompt | contentController, LessonIntelligence | remove |
| NCERT, NEP 2020, NCF, NCTE, NPST wording in prompts; "Standard:" and age-appropriate language | sideDrawer and BE writers | rewrite for UGC/AICTE/OBE style |
| Weekly timetable with week_day codes M,T,W,H,F,S; no Sunday; auto "HOLIDAY" Saturday rule; default period 40 min | ScheduleSources, LessonIntelligence | credit-hour / L-T-P, variable slot lengths |
| `timetable`, `period`, `period_details`, `calendar_events`, `result_create_exam`, `tblstudent_enrollment`, proxy substitutions, `homework` | scheduling | HE equivalents must exist; verify in HE |
| Chapter -> Topic -> Concept with 18 Concept Intelligence sections | plan gate and all generators | dependency on extraction domain |
| Curriculum "theme/unit/hours", curricular goals CG codes, competencies, LOs | alignment | maps to CO/PO; CO-PO attainment not present in source |
| Languages English/Hindi/Gujarati, Indic fonts | labels, PDF | probably optional |
| Hard-coded chapter ids and school 1/341 pilot scope; FE mirrors them | course_presentation_pilot.php, lib/coursePresentation/scope.ts, CLAUDE_CONTENT_CHAPTER_IDS | remove |

## 12. Top risks

1. Lesson plans depend on the whole extraction + Concept Intelligence chain (18 valid sections per concept, AI fill off by default). Porting the planner alone yields only `blocked` runs.
2. Three overlapping lesson-plan systems plus a legacy daily planner, two sharing tables. Choose what HE needs before porting.
3. Scheduling is bound to K12 timetable/division/homework tables, with raw-SQL and write-watcher hooks on table names. Renamed HE tables silently stop triggers.
4. Large surface: roughly 75k+ lines BE services for this domain plus ~40k FE (approximate, overlaps included). Rewriting is not realistic; porting needs the shared AI config, queue governance and storage layers first.
5. Runtime needs several long-running workers, a scheduler, a `jobs` table and object storage. HE stack compatibility not examined here.
6. Behaviour depends heavily on env flags and chapter allow-lists; "code exists" is not "enabled in production".
7. Security: `lms/gamma-content-master` and teacher-training-status read tenant/user from the request body (route comment calls them unauthenticated; `config/api_guard.php` lists the path and enforce defaults true). Several read routes (e.g. lms-content-view, lms-chapter-content, semantic-intelligence) have no route-level middleware shown; guard coverage not verified. Do not copy the tenant-from-body pattern.
8. Automation can spend money unattended (catalogue agent auto-generate defaults true).
9. Source is actively changing (uncommitted edits in the planner files).

## 13. Feature checklist

| # | Feature | Source status | HE port item |
|---|---|---|---|
| 1 | Auto chapter lesson plan after textbook/curriculum store | Complete (AI off) | [ ] |
| 2 | Period-wise / day-wise plan, objectives, outcomes, prerequisites, resources, assessment | Complete; 12 fields never auto-filled | [ ] |
| 3 | Duration engine and explanation | Complete | [ ] |
| 4 | Curriculum alignment and chapter-unit mapping | Complete | [ ] |
| 5 | AI field enrichment / Concept Intelligence fill | Flagged off | [ ] |
| 6 | Self-heal, validation gates, recovery runner | Complete | [ ] |
| 7 | Manual create/edit, lookups, content and question-paper linking | Complete | [ ] |
| 8 | Protected-plan revisions (compare, accept, reject, approve) | Complete | [ ] |
| 9 | Retry / regenerate / backfill commands | Complete (backfill off) | [ ] |
| 10 | Timetable scheduling, teacher day, student day | Flagged off | [ ] |
| 11 | Execution record, progress, homework, assessment results | Built, depends on 10 | [ ] |
| 12 | Lesson Intelligence macro/meso/micro | Complete (micro = LLM) | [ ] |
| 13 | Monthly plan, add/edit/delete scheduled lesson | Complete | [ ] |
| 14 | Curriculum-planning dashboards (outcomes, upcoming, progress) | Present, shallow check | [ ] |
| 15 | Coherence map | Present, shallow check | [ ] |
| 16 | Daily lesson planning + execution report (legacy, mobile) | Present | [ ] decide |
| 17 | Legacy Blade lesson plan | Present | [ ] decide |
| 18 | Revision Notes | Complete | [ ] |
| 19 | Remedial Class | Complete | [ ] |
| 20 | Classroom Activity (document) | Complete | [ ] |
| 21 | Interactive Classroom Activity | Partial (authored only) | [ ] |
| 22 | Worksheet / deterministic documents | Partial | [ ] |
| 23 | Vocabulary cards, flash cards | Partial / manual | [ ] |
| 24 | Prayogshala activities | Complete | [ ] |
| 25 | Simulations | Present | [ ] |
| 26 | PPT: LLM to native PPTX | Complete (chapter gated) | [ ] |
| 27 | PPT: Gamma | Complete, legacy fallback | [ ] decide (paid API) |
| 28 | Study deck + PDF + images | Complete | [ ] |
| 29 | Course Presentation choose/draft/approve | 2 of 7 formats; 5 stubbed | [ ] |
| 30 | Branching scenario / story lesson | Complete, gated | [ ] |
| 31 | Legacy OpenAI slide generators | Legacy | [ ] decide |
| 32 | Teacher training deck (chapter/concept) | Complete | [ ] |
| 33 | Teacher resource library + uploads | Complete | [ ] |
| 34 | All content types batch run | Complete (FE loop) | [ ] |
| 35 | Catalogue / Teach-Learn agent auto-generation of missing resources | Complete | [ ] |
| 36 | Unified authoring endpoint | Partial (registry providers gamma/gemini) | [ ] |
| 37 | Content viewer, download, show/hide review | Complete | [ ] |
| 38 | H5P types, AI video, offline video | Other domains; confirm ownership | [ ] |

## 14. Not verified

- Nothing was executed; no DB, queue, provider or storage checks; production flag values unknown.
- Read in detail: orchestrator, config/lessonplans, sync/content-generation jobs, content dispatch, key parts of ContentGenerationService and sideDrawer. Most other large files were assessed by signatures, greps and headers only (StudyDeck internals, Story, Branching, H5P, Prayogshala, Simulation, Lesson Intelligence, coherence map, legacy Blade and mobile, curriculum-planning screens).
- Existing test coverage, Domain/AI internals, virtual classroom, `services/orchestrator-*`, `pdf-engine` were not audited.
- The HE repos were not inspected (outside this task).
