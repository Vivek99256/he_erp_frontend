# LMS-K12 source audit: Documents, Extraction, Curriculum, Textbook, Concept Intelligence

Method: static reading only. Nothing was run; no database, artisan, server or external API was touched.
Roots: BE = `C:\vivek work\next_lms_erp`, FE = `C:\vivek work\lms_k12`.
"Complete" means the code path exists end to end in the repos. It does NOT mean it was executed or tested.

## 1. Size

| Area | Lines (approx) |
|---|---|
| BE `app/Services/Documents/**` + IDMS controllers | ~40,800 (incl. 4 controllers ~2,650) |
| - Textbook/TextbookStructureBuilder.php | 4,232 |
| - Textbook/TextbookStructureService.php | 3,648 |
| - Textbook/TextbookLayoutAnalyzer.php | 1,579 |
| - Extraction/PdfEngine/CurriculumPdfPipelineService.php | 1,285 |
| - Curriculum/CurriculumStructureService.php | 1,280 |
| - Textbook/TextbookConceptIntelligence.php | 1,229 |
| BE `pdf-engine/src` + bin (Node ESM) | ~3,900 (node_modules 141 MB, tessdata 5.4 MB) |
| BE tests `tests/{Unit,Feature}/Documents` | ~15,200 (69 entries). Plus pdf-engine node tests and fixtures |
| BE `app/Domain/AI/{Configuration,Support}` (needed for any AI call) | ~8,500 |
| FE `app/documents/_components` | ~13,500 |
| FE `app/documents/_lib` + `lib/documents` | ~4,600 |
| FE `components/intelligence/ConceptIntelligenceTabs.tsx` | 1,362 |

## 2. Architecture / data flow

FE `/documents_new` (IdmsLibrary; `/documents` is a separate read-only aggregator) -> `app/documents/_lib/idms-api.ts`
-> `routes/api.php` prefix `v1`, middleware `api.session` (lines ~1262-1336)
-> `api/v1/{DocumentController (1,618), TextbookController (514), CurriculumChapterMappingController (109)}`
-> `ProcessDocumentPipelineJob` (database queue, connection `pdf_extraction`, queue `pdf-extraction`)
-> either (a) curriculum/textbook PDF: `CurriculumPdfPipelineService` -> `PdfEngineRunner` (Symfony Process -> `node pdf-engine/bin/pdf-engine.mjs extract`) -> `CurriculumStructureService` or `TextbookStructureService::buildAndStore`
   or (b) other files: `TextExtractionManager` (smalot/pdfparser, Docx/Excel/Pptx; OCR = system `tesseract` or Gemini Vision) -> `DocumentClassificationService` (AI, rule fallback) -> `DocumentDuplicateDetector`
-> status `ready_for_review` -> human review -> approve/store into master tables.

Review state is NOT all in the database: curriculum review decisions, textbook proposal/edits, AI suggestions and intelligence run status are JSON files on the artifact disk (default DigitalOcean Spaces) plus Cache (database records only paths and summaries). `loadReview`, `loadProposal`, `loadEdits`, `aiPath`, `runPath`.

## 3. Features

### 3.1 Document management
| Feature | Status | Evidence / files | API (`/api/v1/...`) |
|---|---|---|---|
| Upload (single), dedupe by sha256 (curriculum), MySQL named lock | Complete | `DocumentController::store` l.93-275 | POST `documents` |
| Folder / zip / nested-zip upload (client expands) | Complete | FE `_lib/expand-upload.ts` (fflate), `upload-review-modal.tsx` (1,137) | same |
| Declared type: general, curriculum, textbook, question_paper (QP rejected here, own endpoint) | Complete | l.120-145 | |
| Classification (type, category, department, tags, summary, confidence) | Complete; AI + rules | `Understanding/*`, confidence threshold 0.65 | |
| Curriculum auto-detection (offline, first 3 pages) | Complete | `LocalCurriculumDetector.php` | |
| Library list, search, natural-language search parse, browse tree, tag cloud | Complete | `Search/*`, `Browse/*` | GET `documents`, POST `search/parse`, GET `browse/tree`, `tags` |
| Metadata edit, confirm, tags, visibility/permissions | Complete | `DocumentPolicy.php` | PATCH `documents/{id}`, POST `{id}/confirm`, `{id}/tags` |
| Preview, download (15 min signed URL), related | Complete | | GET `{id}/preview|download|related` |
| Versions add / list / restore | Complete | `document_history` | GET/POST `{id}/versions`, POST `{id}/versions/{n}/restore` |
| Trash, restore, purge | Partial: manual works; `documents:purge-trash` exists but is NOT scheduled in Kernel | | GET `trash/documents`, POST `.../restore`, DELETE |
| Audit log | Complete | `DocumentAuditService` | GET `audit` |
| Cross-module document aggregation dashboard (13 sources: student, staff, homework, circulars, compliance...) | Complete, read-only; school specific, probably out of scope | `config/documents.php`, `routes/documents.php`, FE `/documents`, `/documents/[source]` | GET `/api/documents`, `/sources`, `/recent` |
| Image Library tab (separate system: own tables, licensed pictures, review, topic briefs) | Complete (not read in depth) | `ImageLibraryController` (411), `app/Services/ImageLibrary` (~1,700) | `/api/v1/image-library/*` |
| Question papers tab in same UI | Exists (`QuestionPaperExtractionJob`, `question-papers-panel.tsx`); assessment domain, NOT audited here | | |

### 3.2 PDF extraction, OCR, images
| Feature | Status | Notes |
|---|---|---|
| Text layer + layout + tables extraction | Complete | `pdf-engine/src/extract/*`, schema `scholar.pdf-extraction` 1.2.0 |
| Offline OCR (eng, guj, hin), smart per page/region routing, verification, integrity levels | Complete | `pdf-engine/src/ocr/*`; tesseract.js 7 (no system Tesseract needed) |
| Large book batching (10-page ranges, checkpoints, stale-claim takeover, resume) | Complete | `PdfBatchProcessor.php`, `document_pdf_extraction_batches` |
| Limits: 200 MiB / 2000 pages engine; upload 50 MB general, 200 MB textbook | | `config/pdf_engine.php`, `idms.max_*` |
| Legacy text extraction for non-curriculum files | Partial | Scanned-PDF OCR path: Tesseract detection uses Windows-only `where tesseract 2>NUL`; on Linux it always falls to Gemini Vision (and only if the module provider is Gemini). `PdfExtractor` swallows errors |
| Image extraction | **Partial / largely missing** | Engine records figure bounding boxes only (`figureId`, bbox), no image files. Textbook concepts carry no images ("Diagrams and tables are not captured as evidence"). Picture cutting exists only for video: `video:chapter-figures` and `image-library:import-ncert` (manifest from a script; `ncert_manifest.py` not located) |
| Raw extraction preview | Complete | GET `{id}/extraction`, `raw-extraction-preview.tsx`, `extraction-page-*.tsx` |

### 3.3 Jobs, progress, retry, errors
- Queue: database driver. Connections in `config/queue.php`: `pdf_extraction` (queue `pdf-extraction`). Jobs: `ProcessDocumentPipelineJob` (tries 3, backoff 15/60/180, timeout ~2280s, self-redispatch for batches), `BuildTextbookStructureJob` (tries 2), `FillTextbookIntelligenceJob` (tries 1, timeout 1800).
- Worker auto-start: the web request spawns a detached `php artisan queue:work` (`PdfExtractionWorker::start`, Windows and POSIX), heartbeat in Cache. Endpoints GET `documents/extraction-worker/status`, POST `.../start` (`staff.only`). Status GET also restarts a dead worker.
- Progress: stage, percent, current page, heartbeat in `document_pdf_extractions`; batch progress; FE polls GET `documents/extractions/status?ids=`.
- Cancel POST `{id}/extraction/cancel`; retry POST `{id}/extraction/retry` (curriculum/textbook only, confirm if review work would be lost); fresh re-extract + versions (textbook).
- Recovery: `documents:recover-pipeline` every 5 min, **textbook structure builds only** (3 attempts, 10/30/120 min). Curriculum failures are manual retry.
- Schedules: `documents:recover-pipeline` (*/5), `outcomes:link-chapters` (02:30, gated by `OUTCOME_LINK_SCHEDULE` per deploy docs). Deploy examples in `deploy/lesson-plans/` (supervisor, systemd, Windows autostart).
- Errors: `PdfEngineException` with code/category/retryable and safe messages; checksum verification of artifacts.

### 3.4 Curriculum extraction
All offline rules first, AI only for gaps. Services in `app/Services/Documents/Curriculum/` (StructureBuilder, StructureService, DataBuilder, DataStore, DerivationEngine, AiGenerator, FormatAssembler, ...).
| Feature | Status | Notes |
|---|---|---|
| Curricular goals, competencies, learning outcomes (stated) | Complete | `CurriculumStructureBuilder`, `StatedListReader`, `GoalMatcher` |
| Themes / units, theory vs practical, unit syllabus formats | Complete | `UnitSyllabusBuilder`, `FormatAssembler` |
| Instructional hours / periods | Complete | `PeriodCalculator`, `ShareEstimator`; period length from school `period` table |
| Hierarchy view | Complete | FE `curriculum-hierarchy.tsx` |
| Goal-LO, competency-LO mapping (add/remove) | Complete | `curriculum_goal_lo_mapping`, `curriculum_competency_lo_links` |
| Offline derivation of missing records | Complete | `DerivationEngine` (verb rules) |
| AI generation of missing goals/competencies/LOs, gap fill, hours estimate, statement rewrite | Complete | `CurriculumAiGenerator` (734). `idms.curriculum_ai_auto` and `curriculum_ai_hours_auto` default TRUE (auto paid calls); cap 6/hour/doc |
| Manual entry, edit, approve/reject, bulk approve validated, dismiss warnings | Complete | `curriculum-manual-entry.tsx`, review patch |
| Validation and warnings, coverage, gap analysis, text-quality gate, warning fixer | Complete | |
| Approve and store (re-store protection, `allow_overwrite_edited`) | Complete | `CurriculumDataStore` (750) |
| Curriculum -> chapter mapping (suggest by title/content, approve/reject/unlink, share %) | Complete | `CurriculumChapterSuggester`, `ChapterMappingService`, `curriculum_chapter_links` |
| LO -> chapter linking from textbook evidence | Complete | `app/Services/Curriculum/OutcomeChapterLinker.php`; writes `lms_concept_outcome` (no migration) |
| Downstream: curriculum planning, outcome analytics | Exists, not audited in depth | `CurriculumPlanningApiController` (697), `OutcomeAnalyticsService` (863), FE `/lms/curriculum-planning` |

Endpoints: GET `documents/curriculum`, GET `documents/{id}/curriculum`, POST `.../review`, `.../suggest-statement-ai`, `.../generate-ai`, `.../estimate-hours-ai`, GET `.../chapter-suggestions`, `.../chapter-plan`, POST `.../chapter-links`, `.../approve`; GET/POST `curriculum/chapter-mapping`.
Also legacy paths: web `lms_curriculum`, `lms/new_curriculum` (`nextAPI/lmsCurriculumController`, 834; merges old and new tables), `GET /api/get-curriculum-list`.

### 3.5 Textbook extraction and Concept Intelligence
| Feature | Status | Notes |
|---|---|---|
| Standalone or under-curriculum textbook; full book or single chapter | Complete | `textbook-upload-dialog.tsx`; GET `documents/textbook/targets`, `documents/textbooks` |
| Chapter / topic / concept extraction (offline, no model) | Complete (accuracy not tested by me) | StructureBuilder, LayoutAnalyzer, IdeaSegmenter, ConceptMiner, validators, matchers |
| Optional AI concept recovery, AI long-section split | Implemented, OFF by default | `TextbookTopicConceptRecovery`, `TextbookConceptSplitProposer` |
| Review, edit, skip/exclude, save | Complete | GET/PUT `{id}/textbook/review` |
| Manual add topic / concept | Complete | POST `{id}/textbook/topics`, `/concepts` (no "add chapter" endpoint found here; legacy chapter screens exist) |
| Change target (standard/subject/year) | Complete | POST `{id}/textbook/target` |
| Extract an existing library doc as textbook | Complete | POST `{id}/textbook/extract` |
| Map textbook chapter to curriculum chapter | Complete | POST `{id}/textbook/map-chapter` |
| Completeness, quality panel, coverage, hierarchy validation | Complete | `CompletenessService`, `HierarchyValidator`, `ExtractionAuditor` |
| Approve with preview fingerprint, idempotent store, read-back, partial (per chapter) store | Complete | POST `{id}/textbook/approve`; `TextbookPersistenceService` (888); quality gate settings |
| Stored tree, lesson readiness | Complete | GET `{id}/textbook/tree`, `/lesson-readiness` |
| Rebuild (no re-OCR), fresh re-extract, version history | Complete | POST `/rebuild`, `/fresh-reextract`; GET `/fresh-options`, `/versions`, `/versions/{extractionId}/review` |
| Generate missing intelligence (queued, progress, cancel, retry failed) | Complete; needs AI | POST `/intelligence/fill`, `/cancel`; GET `/status` |
| Confirm AI suggestions | Complete | POST `/intelligence/confirm` |
| Regenerate with proposal accept/discard | Complete | POST `/intelligence/regenerate[/accept|/discard]`, GET `/regeneration` |
| Request budget / dedupe guard | Complete | `DraftAiGuard`, `LessonPlanning/AiRequestBudget` |
| Post-store deterministic auto-repair | Complete | `TEXTBOOK_AUTO_REPAIR` default true |

**The 18 Concept Intelligence sections** (contract keys; `TextbookConceptIntelligence::SECTIONS`, `config/lms_concept_intelligence_tabs.php`, FE tabs):
| # | key (stored blob key) | offline source | AI writable |
|---|---|---|---|
| 1 | overview | rules/text | yes |
| 2 | knowledge (knowledge_items) | rules | yes |
| 3 | abilities | activity verbs / curriculum | yes |
| 4 | skills | partial; "needs_ai" default | yes |
| 5 | competencies | curriculum mapping | yes |
| 6 | blooms | curriculum verb | yes |
| 7 | dok | needs_ai | yes |
| 8 | prerequisites | structure | yes |
| 9 | misconceptions | rules | yes |
| 10 | realworld (real_world_applications) | text cues | yes |
| 11 | pedagogy (pedagogy_recommendations) | rules | yes |
| 12 | objectives (learning_objectives) | needs_ai | yes |
| 13 | outcomes (learning_outcomes) | curriculum mapping | yes |
| 14 | blueprint (assessment_blueprint) | needs_ai | yes |
| 15 | rubrics (assessment_rubrics) | derived / needs_ai | yes |
| 16 | relationships (concept_relationships) | name references | yes |
| 17 | evidence | textbook quotes only | NO (never AI) |
| 18 | reasoning (agent_reasoning) | derivation trace | yes |

Non-Latin text: wording cues are skipped, only structure-based sections derived.
Tab renaming per institute: GET/POST `/api/lms/concept-intelligence/tab-labels[/update|/reset]`.
Reading: GET `/api/semantic-intelligence[/{id}/result|/rows]`, `/api/lms/concept-intelligence/{chapterId}/index|lookup` (projection built by `lms:project-concept-intelligence`, not scheduled).
Storage: `semantic_intelligence.full_intelegance_json.concepts[]` (misspelled column; docs note malformed UTF-8 in existing blobs).
A second, separate AI completer for lesson planning also writes these sections: `LessonPlanning/ConceptIntelligenceAiCompleter.php`.
The older "existing generator" that produced historical `semantic_intelligence` / `document_extractions` rows was NOT found in either repo (only the textbook persistence service inserts into them now). Possibly an external pipeline; confirm with the owner.

Also: Coherence Map (curriculum graph, prerequisite edges, review/rollback) `CoherenceMapApiController` (585), `/api/lms/coherence-map*`, FE `_coherence-map/*`. Manual chapter/topic/subtopic/content entry: web `chapter_master`, `topic_master`, `subtopic_master`, `bulk_chapter_upload`; API `lms-chapters/store`, `lms-chapter-content/upload`; FE `app/course-master/[courseId]/chapters/page.tsx` (7,194; shared with other domains).

## 4. Database
Has migrations: document_master, document_history, document_pdf_extractions (+2 alter), document_pdf_extraction_batches, document_extractions, semantic_intelligence, lms_concept_intelligence_index, lms_concept_intelligence_tab_labels, curricular_goals, curriculum_theme_references, curriculum_learning_outcomes, curriculum_goal_lo_mapping, curriculum_competencies, curriculum_competency_lo_links, curriculum_chapter_links, lms_curriculum, lms_units, lms_learning_outcomes, lms_concept, chapter_master (+origin/extraction columns), topic_master, lms_chapter_topic_mapping, chapter_topics, lms_chapter_standard_map, jobs, standard, subject, sub_std_map, period.
**No `create` migration found: `lms_concept_outcome`** (written by textbook persistence and OutcomeChapterLinker). Heuristic scan of `database/migrations` only; column-level drift not checked. Code uses `Schema::hasTable/hasColumn` guards widely, which means live schema varies.
Migration dates interleave; some "alter" migrations depend on tables from older SQL dumps (not verified).

## 5. LLM providers and prompts
Resolution: `App\Domain\AI\Configuration\AiModelClientFactory->for($module,$tenant)`; keys/models from DB tables `ai_api_keys`, `ai_models`; env keys ignored unless `AI_ALLOW_ENV_CREDENTIALS=true`. Providers in `config/ai.php`: gemini (default driver; `gemini-2.5-flash` shim default), openrouter (`deepseek/deepseek-chat`), deepseek, anthropic, openai (in AI pool). Which model is live is DB data: NOT verified.
| Module | Prompt location |
|---|---|
| document_intelligence (classify) | `Understanding/GeminiClassifier.php` (~l.45-75) |
| document_intelligence (OCR, Gemini only, direct HTTP) | `Extraction/GeminiVisionOcrProvider.php` l.84 |
| curriculum_intelligence (goals/competencies/LOs/hours/rewrite) | `Curriculum/CurriculumAiGenerator.php` |
| curriculum_intelligence (18 sections) | `Textbook/TextbookIntelligenceAiFiller.php::prompt` (~l.272-313); says "school textbook", "Standard id", "pupils' age" |
| curriculum_intelligence (concept recovery, split) | `TextbookTopicConceptRecovery.php` ~l.598, `TextbookConceptSplitProposer.php` |

## 6. External dependencies
Node >= 20.16 (`PDF_ENGINE_NODE`), `npm ci` in pdf-engine on the target OS (pdfjs-dist 4.10.38, tesseract.js 7.0.0, @napi-rs/canvas, tessdata packages); no Python, Poppler or system Tesseract for the engine. Optional system `tesseract` for the legacy path. PHP ^8.2, Laravel ^12, smalot/pdfparser, phpword, phppresentation, maatwebsite/excel, flysystem-aws-s3, jwt-artisan, anthropic-ai/sdk. MySQL/MariaDB (JSON_OVERLAPS, GET_LOCK). Persistent cache shared by web and worker. FE: fflate, zod. No Python in this domain (`services/orchestrator-py` is unrelated).

## 7. Env variable names
PDF_ENGINE_{ENABLED,DIR,NODE,WORK_DIR,ARTIFACT_DISK,OCR_MODE,LANGUAGE,OCR_CONCURRENCY,MAX_BYTES,MAX_PAGES,PAGE_LIMIT_MODE,PAGE_TIMEOUT_MS,DOC_TIMEOUT_MS,BATCH_ENABLED,BATCH_SIZE,BATCH_JOB_BUDGET_SECONDS,BATCH_MAX_ATTEMPTS,BATCH_STALE_CLAIM_SECONDS,BATCH_KEEP_HOURS,HEARTBEAT_MS,PROGRESS_THROTTLE_SECONDS,PARTIAL_ON_ABORT,MAX_CONCURRENT_JOBS,SLOT_WAIT_SECONDS,JOB_TIMEOUT_SECONDS,QUEUE_CONNECTION,QUEUE,AUTO_START_WORKER,ORPHAN_TTL_SECONDS}
TEXTBOOK_{REQUIRE_COMPLETE_INTELLIGENCE,AUTO_FILL_INTELLIGENCE,AI_CONCEPT_RECOVERY,AUTO_SPLIT_AI,AI_REQUEST_BUDGET,RULE_ESTIMATE_FALLBACK,AI_REQUESTS_PER_CONCEPT,AI_RUN_ALLOWANCE_MAX,AUTO_REPAIR,STORE_GATE,REQUIRE_TOPIC_CONCEPTS,DERIVE_TOPIC_CONCEPTS}
DOCUMENT_PIPELINE_{RECOVERY,RECOVERY_ATTEMPTS,STUCK_MINUTES}, OUTCOME_LINK_SCHEDULE, IDMS_DISK
DO_SPACES_{DRIVER,KEY,SECRET,ENDPOINT,REGION,BUCKET,URL,LOCAL_ROOT,LOCAL_URL}
AI_PROVIDER, AI_ALLOW_ENV_CREDENTIALS, AI_LANGUAGE_FALLBACK_MODELS, GEMINI_*, OPENROUTER_*, DEEPSEEK_*, ANTHROPIC_*, OPENAI_API_KEY
QUEUE_CONNECTION, CACHE_DRIVER, API_GUARD_ENFORCE, LMS_API_AUTH_ENFORCE. FE: NEXT_PUBLIC_ERP_BASE_URL.
Note: there is **no `config/idms.php`**; every `idms.*` setting silently uses its in-code default (ai_enabled, allowed_document_types, confidence_threshold, curriculum_ai_auto, curriculum_ai_hours_auto, curriculum_ai_hourly_limit, disk, max_upload_size_kb, max_textbook_upload_size_kb, ocr_languages, trash_retention_days).

## 8. School assumptions to replace for HE
| Concept | Where |
|---|---|
| `sub_institute_id` tenancy | every table, controller, job, AI config |
| `standard_id` / standard name parsing 1-14, roman numerals, "Class/Grade/Std" | `CurriculumTargetResolver`, review validation `added_records.*.standard_number max:14`, `CurriculumStandardScope`, TextbookStructureService (~48 references), TextbookPatterns, structure builders, UI "Standard" selects (curriculum/textbook dialogs, upload modal, QP panel, image library) |
| `subject` + `sub_std_map` (subject mapped to standard) | resolver, TextbookController upload checks |
| `syear` / academic_year / `academic_year` table + term_id | auth middleware refuses requests (422) when no current term; chapter and curriculum scope |
| Scope tuple (institute, standard, subject, syear) | curriculum_* tables, chapter_master, lms_concept, curriculum_chapter_links, semantic/document_extractions (`standard`, `subject_name`) |
| `period` table period length, "periods" | PeriodCalculator, resolver::periodMinutes |
| NCERT / NCF / CBSE / board wording and layouts | LocalCurriculumDetector, TextbookPatterns, review dialog "Board", NCERT import (hard default `--standard=43`), structure builders tuned to school books |
| Languages en/gu/hi | pdf-engine, OCR, detector |
| Institute 1 shared library + `school_setup.is_Lms` | `nextAPI/lmsCurriculumController` l.35-50 |
| Roles: admin / principal / school admin; `tbluser`, `tblstudent`, `hrms_departments` | DocumentPolicy, config/documents, classifier |
| AI prompt wording "school textbook", "pupils' age" | TextbookIntelligenceAiFiller |
| `grade`, `division`, `medium`, `board_id` | No material use found in IDMS services beyond the above (grep heuristic); used elsewhere in the LMS |

HE mapping is non-trivial: one `standard_id` must become course/programme + semester (and department/regulation). The unit->chapter->topic->concept tree can stay.

## 9. Security and quality findings (code reading, not exploited)
1. **Student token can act as a staff user on IDMS.** `v1/documents*` use only `api.session` (no `staff.only`, not in api_guard `staff` list). Student JWT `id` = tblstudent id (`ApiLoginController`, `is_student`); `DocumentController::getContext` (l.49-70), `TextbookController` (l.476) and `CurriculumChapterMappingController::context` look that id up in **tbluser** without checking is_student or school. An id collision can inherit that account's is_admin/profile (admin bypass of visibility). Even without collision a student can list organization-visible documents, upload, own the upload, and approve it into curriculum/chapter/concept tables. HIGH; verify and fix before porting.
2. **Cross-tenant read:** `SemanticIntelligenceApiController::index` and `::show` have no sub_institute_id filter (global JWT guard authenticates but does not scope them): any logged-in user can read any institute's chapter intelligence and `md_content`.
3. `ConceptIntelligenceIndexController` comments say it is unauthenticated; the global guard (`lms/concept-intelligence/*`) now covers it. Tab label update/reset has no staff check.
4. Uploaded content is sent to external LLMs (classification of general documents, curriculum auto-generation on by default). Extraction failure messages from the legacy path store raw exception text in `processing_error`.
5. `lms_concept_outcome` lacks a migration.
6. A web request spawning `queue:work` is fragile under PHP-FPM/containers.
7. Scanned general PDFs OCR differs by OS (see 3.2).

## 10. Porting risks
1. **Platform gap:** HE backend composer says PHP ^8.0, Laravel ^9 (source PHP ^8.2, Laravel 12). Source uses readonly properties and newer features; upgrade or back-port needed. HE has no `app/Services/Documents` and no `pdf-engine` (checked); HE already has its own `standard`, `subject`, `chapter_master`, `topic_master` migrations.
2. AI layer (`Domain/AI`, `ai_api_keys`, `ai_models`, governor) is a prerequisite for classification, curriculum AI and intelligence.
3. Very large, heuristic code tuned on Indian school textbooks/curricula; HE syllabi (credits, L-T-P, CO/PO/Bloom, units) will likely need new builders. Extraction accuracy on HE material is unknown.
4. Coupling into lesson planning: approve triggers `ChapterLessonPlanOrchestrator`, `OutcomeChapterLinker`, `AiRequestBudget`, `ExtractionCorrectionApplier`, `ChapterMasterCache` (needs stubs if ported separately).
5. Deployment: Node on server, worker process, object storage, shared cache.
6. Image extraction requested by the target spec does not really exist in source: new build, not a port.

## 11. Migration checklist
| # | Feature | Source status | HE work |
|---|---|---|---|
|1|Upload incl. folder/zip, dedupe|Complete|[ ] port|
|2|Classification + auto-detect|Complete|[ ] port, HE types|
|3|Library, search, tree, tags|Complete|[ ] port|
|4|Permissions, visibility, audit|Complete (role gap)|[ ] port + fix|
|5|Versions, trash, purge|Partial (purge unscheduled)|[ ] port + schedule|
|6|Preview/download|Complete|[ ] port|
|7|PDF text + tables|Complete|[ ] copy pdf-engine|
|8|OCR en/gu/hi|Complete|[ ] confirm languages|
|9|Image extraction|Missing/partial|[ ] new build|
|10|Batching, progress, cancel, retry, recovery|Complete (curriculum no auto recovery)|[ ] port|
|11|Queues, worker autostart, schedules|Complete|[ ] adapt ops|
|12|Curriculum goals/competencies/LOs/units/hours|Complete|[ ] port + HE model (CO/PO)|
|13|Curriculum AI gap fill / derivation|Complete|[ ] port|
|14|Curriculum review, manual entry, store|Complete|[ ] port|
|15|Chapter and LO mapping|Complete (one missing migration)|[ ] port + migration|
|16|Textbook chapter/topic/concept|Complete|[ ] port, retune|
|17|Textbook review, manual topic/concept, approve|Complete|[ ] port|
|18|Rebuild, fresh re-extract, versions|Complete|[ ] port|
|19|18-section intelligence: rules, AI fill, confirm, regenerate|Complete|[ ] port, reword prompts|
|20|Concept Intelligence viewer + tab labels + index|Complete (tenant gap)|[ ] port + fix|
|21|Coherence map|Complete (not deep-audited)|[ ] decide|
|22|Manual chapter/topic/content screens|Exists (legacy)|[ ] compare with HE|
|23|Image Library|Complete (not deep-audited)|[ ] decide|
|24|Document aggregation dashboard|Complete, school sources|[ ] decide / re-register HE sources|

## 12. Not verified
- Nothing executed; no tests run; extraction accuracy, live schema, live AI config and queue behaviour unknown.
- Large services were sampled by grep and partial reads, not read line by line. FE components mostly sized and grepped, not read.
- Not audited: Image Library internals, question-paper pipeline, coherence map internals, curriculum planning/outcome analytics, lesson plans, legacy Blade screens.
- HE project only spot-checked (composer, directory listing, migration names).
