# LMS-K12: Video Generation and other academic content features (read-only sweep, 2026-12-28)

Sources: `C:\vivek work\lms_k12` (FE, HEAD f0ee75dc, 7 uncommitted paths) and `C:\vivek work\next_lms_erp` (BE, HEAD 8e87ec83a, 23 uncommitted paths). Target checked lightly: `C:\vivek work\HE\...`.

**Method / limits.** Static reading only. Nothing was run (no artisan, server, build, test, DB, API). "Complete" means UI -> route -> service -> table code exists; it does **not** mean tested or working. Most features were judged from route lists, service/table names and selected files, not line by line. No secret values were read or printed (.env not used; env names come from config/, .env.example and `process.env` references).

## 0. Cross-cutting findings that change the migration plan
1. **Platform gap.** LMS: Laravel 12 / PHP ^8.2, Next 16.4.6, Tailwind 4. HE: Laravel **9** / PHP ^8.0, Next ^16.5.1, React ^19.3, Tailwind **3**. Code cannot be copied as is (framework upgrade or back-port; Tailwind 4 classes need conversion). HE `composer.json` also has dompdf ^2 (LMS ^3).
2. **HE schema gap.** `chapter_master`, `content_master`, `topic_master`, `lms_question_master`, `question_paper` are referenced in HE backend code; `lms_concept`, `semantic_intelligence`, `document_extractions` are referenced **nowhere** in HE app/routes/database (grep). (DB itself not inspected.) Video and most generators depend on those three.
3. **AI plumbing is a prerequisite.** Generators resolve model + key per module and per institute through the LMS "AI Providers" layer (`app/Domain/AI`, `AiModuleResolver`, `FallbackChainModelClient`, `ai_api_keys`, AiModuleRegistry; routes/ai.php). It must be ported before any generator.
4. **Grade is parsed from the standard name** and clamped 1..12 (`ChapterBrief::grade`, `preg_match('/\d{1,2}/')`, default 9). In HE, "Semester 3" or "Sem 1" would produce Grade-3 / Grade-1 language. Must be replaced by an HE level model (`config/video_visuals.php` `levels`).
5. **Licensing / cost.** Remotion requires a paid Company License for for-profit organisations with more than 3 employees (stated by `video-engine/scripts/check.mjs`). `praat-parselmouth` is GPL-3.0. eSpeak NG (offline voice) is GPL. Voice model licences say `legalReview: pending`. Gamma is a paid API. Gemini config comments assume free tier.
6. Tenant key everywhere is `sub_institute_id` (+ `syear`), academic key is `standard_id` / `subject_id` / `chapter_id` / `topic_id` / concept.

---

## PART 1. VIDEO GENERATION

### 1.1 Where it lives
- UI: no standalone route. `components/videoGeneration/*` is mounted in `app/course-master/[courseId]/chapters/page.tsx`. Client: `lib/videoGeneration/api.ts`, `types.ts`, `readiness.ts`, `offline/**`. Browser calls Laravel (`API_BASE_URL`) directly.
- API: `routes/api.php` ~l.1404-1520; controllers `api/lms/{VideoGenerationController, OfflineVideoController, OfflineDraftController, OfflineReviewController, OfflineSampleVideoController}.php`.
- Services: `app/Services/VideoGeneration/**`; jobs `GenerateVideoPlanJob`, `RenderVideoJob`; model `lms/VideoProject`.
- Renderer: `lms_k12/video-engine` (Remotion 4.0.548). Voice: `lms_k12/voice-engine` + `lms_k12/edu-core`. Default paths assume `lms_k12` is a **sibling folder of the Laravel app** (`VIDEO_ENGINE_DIR`, `VOICE_ENGINE_DIR`, `EDU_CORE_DIR`).
- `next_lms_erp/video-engine` holds only `node_modules` (~794 MB), no source; it is not the configured default.

### 1.2 Two modes (+ one add-on)
| Mode | Plan made by | Editing | Render | Status |
|---|---|---|---|---|
| **AI ("automatic")** | Gemini via AI Providers module `video_generation` | title, narration, key points per scene | Full MP4, publish | Complete (code) |
| **Offline ("no AI")**, flag `VIDEO_OFFLINE_ENABLED` default off | Deterministic `OfflinePlanner` from DB rows | Studio drafts: scene builder, versions, validate, submit, approve | **Sample video only** (one topic/concept, from the *automatic* offline plan). **Studio drafts cannot be rendered** | Partial |
| **Cinematic 3D**, `VIDEO_CINEMATIC_3D_ENABLED` default off | AI plan + 1 "director" call (`CinematicDirector`, `scripts/direct.mjs`), optional Blender | as AI | same | Experimental (`video-3d-poc/PLAN-lms-integration.md`) |

So there is no from-scratch manual authoring of an AI-mode video; "manual" = editing narration/key points, or the offline studio (not renderable).

### 1.3 AI mode end to end
1. Browser: source readiness panel (curriculum, textbook, concept intelligence, outcomes, prerequisites, classroom resources) computed in FE from existing APIs.
2. `POST lms/video-generation/generate-plan {chapter_id, config}` -> `lms_video_projects` (status `plan_queued`), one active job per chapter, versioned -> `GenerateVideoPlanJob` (connection `ai_video`, queue `ai-video`, timeout 1800 s).
3. Content read from DB (`CoursePresentation\SourceLoader`, `ChapterBrief`): `chapter_master`, `standard`, `subject`, `topic_master`, `lms_concept`, `lms_concept_intelligence_index`, `semantic_intelligence`, `document_extractions` (chapter `md_content`), `lms_learning_outcomes`, `lms_curriculum`, `content_master`, `lms_prayogshala_activity` (also bundle files).
4. `PlanGenerator`: outline -> scenes in chunks of 3 -> `PlanValidator` (coverage, duplicates, order, grounding, reading level, visuals, optional exact maths check through `edu-core/bin/math-verify.mjs`) -> repair rounds -> `FactVerifier` (small models). Checkpoint/resume + usage meter.
5. Teacher reviews (`plan_ready`), edits (`POST projects/{id}/plan`), approves (blocked by critical errors). `reopen-plan`, `retry-plan`, `discard` exist.
6. `POST projects/{id}/render` -> `RenderVideoJob` (timeout engine+900 s): local TTS per scene (cached, real sentence/word timings) -> manifest JSON -> `EngineBridge` runs `node scripts/render.mjs` (progress lines; resumable JPEG frames; concurrency lock) -> VTT + SRT -> poster (Remotion ffmpeg) -> `DurableVideo` keeps MP4 -> `VideoStore`.
7. `VideoStore`: MP4 uploaded to disk `digitalocean` (`VIDEO_GENERATION_PUBLISH_DISK`, CDN `VIDEO_GENERATION_PUBLISH_URL`, default points at the source project's bucket: **must change**) **and** written as BLOB `content_master.video_data` (hidden row, `source='AI Video'`, category `Video`). Needs large `max_allowed_packet`/PHP memory.
8. Preview/download: `GET media/{id}/{video|vtt|srt|poster}` signed, expiring, no session. `publish` / `unpublish` toggles Classroom Resources visibility. History lists 30 versions per chapter.

Status flow: `plan_queued, plan_ready, plan_approved, render_queued, rendering, ready, published, unpublished, failed(plan|voice|render|store)`.

### 1.4 Plan schema, scenes, templates
`plan` (JSON column; TS `VideoPlan` in `lib/videoGeneration/types.ts`):
```
{title, summary, estimated_seconds, curriculum, level{grade,avg_sentence_words},
 concepts{}, outcomes{}, validation{report,issues,rounds,blocking,can_approve}, verification{}, revision{},
 scenes:[{id,title,narration,sentences[],key_points[],on_screen_text[],layout(title|bullets|flow|summary),
   concept_ids[],outcome_codes[],source_refs[{quote}],
   visual{template,description,params{},animation_sequence[{at_sentence,action,items?,reveal?}]},
   voice_direction{pace,tone,emphasis[],pauses[{after_sentence,ms}]}}]}
```
Render manifest (`VideoRenderer`): `{fps:30,width:1920,height:1080,visualStyle,meta{title,chapter,subject,standard},captions,cues[],scenes[{id,title,template,params,onScreenText,beats[],sentences[{text,startFrame,endFrame}],durationInFrames,audio,concepts,plan3d?}]}` (+`concepts3d,hints3d`).

Templates (engine `src/templates/registry.ts`, planner `config/video_visuals.php`): concept_intro, process_flow, cycle, comparison, labeled_diagram, whiteboard_sort, model_simplification, cause_effect, experiment_demo, real_life_example, timeline, equation_walkthrough, graph_trend, misconception_fix, knowledge_check, recap, animated_illustration, math_model, scene_v2 (Visual Engine v2, `VIDEO_VISUAL_ENGINE_V2_ENABLED` off). Offline adds its own drawings (`offline*.tsx`, `config/video_offline_studio.php`). Max 40 scenes.

**Text/image integration:** AI mode draws vector/CSS/3D graphics and on-screen text only; no photos found in the AI plan/manifest path. Offline mode integrates pictures (image library, study-deck images, teacher uploads on private disk, optional textbook figure cut-outs `video:chapter-figures`, flag `VIDEO_OFFLINE_TEXTBOOK_FIGURES`).

**Customization:** videoType (full_chapter, concept_deep_dive, quick_revision); duration (auto, 6-10, 10-16, 16-24 min); visual style (4 + experimental); voice (female/male); tone (dynamic, calm_clear, storytelling); subtitles; real-life, solved example, practice question toggles; teacher notes (1000 chars); scene narration edits. Language: **FE offers only en-IN**; BE/voice support hi-IN, gu-IN behind `VIDEO_VOICE_MULTILINGUAL_ENABLED` (FE change needed). No branding/theme/logo customization seen.

### 1.5 Voice-over
- AI mode: **Indic Tiny TTS (ONNX), local CPU, free, no key** (`voice-engine/render.py`, `analyze.mjs`, Praat PSOLA prosody). CC-BY-4.0 weights: **attribution required**. Models are not committed.
- Offline mode (`VIDEO_OFFLINE_VOICE`): `espeak` (default; needs `VIDEO_OFFLINE_ESPEAK_DIR`), `piper`, `windows` (System.Speech via PowerShell, English, Windows only), `mithi` (local neural en/hi/gu; Python + models outside repo, `resources/offline-voice/narrate.py`).
- No paid TTS found in the video pipeline.

### 1.6 Where things run
| Piece | Runs on |
|---|---|
| Config UI, plan review, readiness, offline studio preview (static layout) | Browser |
| API, validation, DB | PHP server |
| Plan writing / fact check | Server queue -> Google Gemini (external, needs internet) |
| TTS | Server: Python child process (+Node analyze) |
| Rendering | Server: Node + Remotion + headless Chrome + bundled ffmpeg. **No browser-side rendering** |
| Offline mode | Fully server-local, no outside calls (rendering still server) |
"Offline rendering" = local rendering on the server; there is no rendering in the user's browser/PWA.

### 1.7 Dependency size (measured on this Windows machine with robocopy /L)
| Item | Size |
|---|---|
| `video-engine/node_modules` total | 2052.5 MB, of which `.cache` 1478.5 MB (webpack render cache, not an install cost) |
| - `.remotion` Chrome Headless Shell | 303.2 MB |
| - packages (incl. @remotion 60, rspack 48, babel 31, typescript 22, three 20) | ~270 MB |
| **Realistic fresh install** | **~575 MB** |
| `voice-engine` incl. English model | 87.4 MB (model 87.2). Hindi/Gujarati models not present here |
| Python deps (numpy, onnxruntime==1.20.1, parselmouth) | **not measured** (no `.venv`; `python` on this shell's PATH is only the Store stub) |
| `edu-core` | 0.3 MB |
| eSpeak / Piper / Mithi / Blender | external, not measured |
| `video-3d-poc` | 2.6 GB, POC, **not needed** |
Node seen: v24.18.0. Frames cache can grow to `VIDEO_FRAMES_MAX_TOTAL_GB` (60 GB default), min free 10 GB.

### 1.8 Shared vs copied for HE
- **Can be shared as-is (self-contained, no DB, no school logic found by folder design; not audited file by file):** `video-engine`, `voice-engine` (+models), `edu-core`. Best: one deployment/package referenced by both apps through `VIDEO_ENGINE_DIR`, `VOICE_ENGINE_DIR`, `EDU_CORE_DIR`. Sharing a host also shares render slots/ports: give HE its own `VIDEO_ENGINE_PORT` range (locks may be per app storage; not verified).
- **Must be copied/ported into HE:** VideoGeneration services, 2 jobs, 5 controllers, model, routes, `config/video_*.php`, queue connection `ai_video`, `resources/offline-voice`, permissions (`offline.can`, `rbac_modules`), migrations `2026_12_02_*`, `2026_12_27_*`, `2026_12_28_*`, Kernel `video:sweep-frames`, commands `video:*`, FE components/lib. Depends on `CoursePresentation\SourceLoader`, `GeminiCompleter`/Completer contract, AI Providers layer.
- **Alternative:** HE calls LMS as a video service. Not possible today without work: tenant/chapter rows are read from the same DB.

### 1.9 Env names
`VIDEO_GENERATION_ENABLED, VIDEO_VOICE_MULTILINGUAL_ENABLED, VIDEO_MATH_SPEECH_ENABLED, VIDEO_MATH_VERIFY_ENABLED, VIDEO_MATH_VERIFY_TIMEOUT, VIDEO_VISUAL_ENGINE_V2_ENABLED, VIDEO_V2_{MAX_PANELS,TIMEOUT,THINK_PAUSE_MS,BACKGROUND}, VIDEO_OFFLINE_{ENABLED,ESPEAK_DIR,PIPER_DIR,PIPER_MODEL,VOICE,WINDOWS_VOICE,TEXTBOOK_FIGURES,MITHI_PYTHON,MITHI_MODELS,MITHI_MODEL,MITHI_FEMALE,MITHI_MALE,MITHI_TIMEOUT,IMAGE_DISK,MAX_IMAGE_BYTES,MAX_IMAGES}, VIDEO_LOCAL_GEMINI_ENABLED, VIDEO_LOCAL_GEMINI_API_KEY, VIDEO_GENERATION_{WORK_DISK,PUBLISH_DISK,PUBLISH_URL,PLAN_TIMEOUT,QUEUE_CONNECTION,QUEUE}, VIDEO_ENGINE_{DIR,NODE,BROWSER,CONCURRENCY,TIMEOUT,PORT,PORT_SPAN,ATTEMPTS}, VIDEO_FRAMES_{RETENTION_DAYS,CHUNK,MIN_FREE_GB,MAX_TOTAL_GB}, VIDEO_FRAME_BYTES_ESTIMATE, VIDEO_MAX_CONCURRENT_RENDERS, VIDEO_RENDER_SLOT_WAIT, VIDEO_CINEMATIC_3D_ENABLED, VIDEO_BLENDER_PATH, VIDEO_BLENDER_MAX_SECONDS, VIDEO_QUEUE_RETRY_AFTER, VIDEO_WRITE_FALLBACK_MODELS, VIDEO_CHECK_MODELS, VOICE_ENGINE_{DIR,PYTHON,THREADS,TIMEOUT}, VOICE_MODEL_DIR, VOICE_MODEL_DIR_HI, VOICE_MODEL_DIR_GU, EDU_CORE_DIR`, DO_SPACES_{DRIVER,KEY,SECRET,ENDPOINT,REGION,BUCKET}.

---

## PART 2. ALL OTHER ACADEMIC CONTENT FEATURES

### 2.0 Covered by other agents (names only)
Document management; curriculum extraction; textbook extraction / PDF engine / OCR; Concept Intelligence; image extraction; lesson plans (+ schedule, monthly/syllabus planning, lesson-intelligence); classroom resources (study deck, revision notes/remedial study documents, vocabulary class, classroom activity, teacher resources); PPT/Gamma; teacher training.

### 2.1 Question Bank + AI question generation — Complete
- UI: chapters page (filters, cards, create/edit/delete/review, FormatMultiSelect), `app/components/questionBank`, `lib/question-generation`, `app/h5p/question-bank-library`.
- API: `lms-question-bank[/create|update|delete|review]`, `lms-questions`, `question-mapping-levels`, `question-bank/{filters,search,question-types}`, `intelligence/questions/{generate,formats}`; legacy `lms/question_master`.
- Code: `ApiLmsCourseController`, `ApiQuestionBankController`, `QuestionGenerationService` (large), `Services/QuestionGeneration/**` (MCQ, T/F, fill blank, assertion-reason, numerical, match, very short/short/long, case study, proof, construction, drag text, mark words, drag-drop with diagram vision; H5P-driven MCQ/TF), `lms/ChapterQuestionBankFiller`, `ChapterTypeBatchGenerator`.
- DB: `lms_question_master, answer_master, lms_question_mapping, lms_mapping_type, question_type_master, question_type_catalog, question_publisher, lms_question_asset, lms_question_extraction`.
- Providers: AI Providers chain (config/deepseek.php historic; DeepSeek/Gemini/OpenRouter/Claude); H5P route uses Claude client; drag-drop uses Gemini vision + Openverse, stored on Spaces.
- Env: `DEEPSEEK_*`, `QGEN_*`, `ANTHROPIC_QUESTION_MODEL`, `CLAUDE_QUESTION_*`.
- School: Bloom/learning-outcome mapping, CBSE-style types; prompts mention grade/CBSE/NCERT (AssertionReason etc.).

### 2.2 Question paper builder + AI paper + templates — Complete
- UI: `app/exam/exam-creation`, `app/lms/exam`, `_question-paper-templates`, `lib/question-paper`, `app/lms/_shared/question-paper-grid`, `app/api/question-paper/asset`.
- API: `question-paper` (CRUD, search, `{id}/pdf`), `question-paper-templates*`; legacy web `lms/generate_ai_questionpaper`, `ai_paper/{validate_questions,preview,save,export_pdf,export_html,get_mapping_types}` (Blade-era; "AI paper" = selection by mapping rules, not verified whether a model is called); agent `api/ai/exam-assessment/agent/question-paper*`; MCP `ExamAssessmentCreateQuestionPaperTool`.
- Code: `lms/questionpaperController`, `api/ApiQuestionPaperController`, `QuestionPaperTemplateApiController`, `lms/QuestionPaperPdfRenderer`, `Mcp/QuestionPaperAssemblyService`; cmd `lms:backfill-question-pdfs`.
- DB: `question_paper`, config `exam_paper_types.php`. Libs: dompdf/FPDI (BE), jsPDF/html2canvas (FE).

### 2.3 Question-paper PDF extraction into bank — Complete (partly overlaps "documents")
- `Services/QuestionPapers/**`, `QuestionPaperExtractionJob` (queue `question_papers`, 6 tries, lease, heartbeat, retries), worker control (supervisor/systemd/launcher), cmd `idms:dispatch-question-papers` (every minute), UI in `app/documents` + `lib/question-papers`.
- DB: `question_paper_jobs, question_paper_items, document_master, lms_question_master, user_notifications`. Text via `TextExtractionManager`/smalot; chapter matching scorer.
- Env: `QUESTION_PAPER_*`, `IDMS_*`. Deploy files in `deploy/question-papers`.

### 2.4 Assessment blueprints (incl. HPC blueprint) — Complete
- UI `app/lms/exam/_assessment-blueprint`; API `assessment-blueprints*` (clone, chapters, hpc-options); `AssessmentBlueprintApiController`; DB `assessment_blueprint`, `hpc_school_option`. School-specific: HPC = school Holistic Progress Card -> drop or redefine for HE.

### 2.5 Chapter assessment paper generator — Complete (backend-led)
- `GenerateChapterAssessmentJob` (queue `ai-docs`), `ChapterAssessmentRunner/Writer`, `AssessmentPaperBuilder` (builds from bank, no model; Writer uses Gemini), config `assessment_bank.php` (`ASSESSMENT_*`).

### 2.6 Online exam, quiz attempts, proctoring — Complete
- UI `app/exam/online/[paperId](/result)`; API `lms/online_exam*`, `quiz*` (attempt history/start/submit), `exam-proctoring/sessions*`.
- DB `lms_online_exam*`, `lms_quiz_attempts`, `quiz_attempt_mastery_evidence`, `lms_exam_proctoring_{sessions,events}`. Schedule `quiz:reconcile-mastery` hourly. Env `EXAM_PROCTORING_*`. Proctoring = browser event monitoring (tab switch, inactivity), no webcam AI seen.

### 2.7 AI answer-sheet evaluation — Complete
- UI `app/lms/exam/_exam-evaluation`, `evaluation/[batchId]/[sheetId]`; API `exam-evaluation/{answer-key,batches,sheets}*` (upload, identity confirm, review, preview, reprocess, publish).
- `Services/Evaluation/**`, `IdentifyAnswerSheetJob`, `EvaluateAnswerSheetJob` (queue `exam_evaluation`); DB `exam_evaluation_{batch,sheet,answer}`, `lms_offline_exam(_answer)`. Gemini (module `evaluation_ai`). Env `EXAM_EVALUATION_QUEUE*`. School: student matching by standard/division.

### 2.8 Homework / assignment / project / worksheet with AI marking — Complete (worksheet & project are wrappers)
- UI `app/lms/{homework/**,lmsAssignment*,lmsAnnotate_assignment,lmsProject,lmsWorksheet,worksheet,project}`. `lmsProject`/`lmsWorksheet` pages are ~29-line mounts of `AssignWorkPanel` over question papers of that exam_type (**no AI worksheet generator**).
- API `lms-homework/*` (incl. question-bank pick, submission, review, ai-status), `lms-assignment/*` (annotate, reevaluate), `student_homework*`.
- `Services/Homework/**` (Gemini document reading, FPDI/PhpWord annotated PDF, Node page render), jobs `EvaluateHomeworkSubmissionV2Job`, `EvaluateHomeworkSubmissionJob`, `EvaluateAssignmentSubmissionJob`. DB `homework, homework_evaluation_answer, lms_assignment, lms_assignments`. Env `HOMEWORK_REMOTE_FILES_URL`.

### 2.9 H5P interactive content authoring — Complete (player/editor in FE, PHP packaging)
Types: MCQ, true/false, single choice set, blanks, drag text, mark the words, drag & drop, image hotspots, memory game, flashcards (`h5p_flashacard`), arithmetic quiz, interactive video, course presentation, branching scenario, popup-hotspot scenario (`scenario_based`), HTML contents, hub/`model` page, question-bank library.
- UI `app/h5p/**` (127 files), `lib/h5p`, `components/h5p`. API `routes/lms.php` prefix `lms/h5p` (import/export .h5p/publish/duplicate/media), `get-h5p-ai-output`, `get-h5p-ai-scenario`, `scenario_based/ai-draft`, `h5p_branching_scenario/{sources,generate}`.
- `lms/h5p/*Controller`, `Services/lms/H5P/**`, `StudyDeck/Branching/**` (cmd `lms:generate-branching-scenario`, env `STUDY_DECK_PRO_*`). DB `h5p_*` (~25 tables). AI paths not individually verified.

### 2.10 Course Presentation (concept slide deck, pilot) — Partial / pilot
- UI `components/coursePresentation`, `lib/coursePresentation` (card gated `NEXT_PUBLIC_COURSE_PRESENTATION_ALL_CHAPTERS`). API `lms/course-presentation/{options,fit,workflow,preflight,status,draft,preview,generate,approve,discard,draft-image/*,stored-image/*}`.
- `Services/CoursePresentation/**`, `GenerateCoursePresentationJob` (queue `ai-decks`, 7200 s), config `course_presentation_pilot.php` (scoped by chapter+standard+subject+school), `pedagogical_workflow.php`. Some pedagogy x format choices report `unsupported_format`/`generator_exists_offline`. Uses the study-deck pipeline (Claude API/CLI or Gemini), pictures from textbook/Openverse/Wikimedia. Saves into `content_master`, `study_deck_images`. Env `COURSE_PRESENTATION_*`, `CLAUDE_*`.

### 2.11 PAL / Adaptive learning — Largest area; mostly implemented, some parts partial
UI `app/pal/**` (~220 files), `lib/pal`, `lib/new-pal`, `lib/virtual-lab`, `lib/explanation-lab`, `lib/experiment-builder`. API `routes/pal_api.php`, `pal_eso_api.php`, `lms.php` `pal/*`. Services `PAL/**`, `Eso/**`; DB ~75 `pal_*` tables + `lms_concept_mastery*`, `lms_misconceptions`, `concept_prerequisite`, `suggested_content`. Commands `pal:*` (20+), `KG/*`, `Concept/Prereq*`. Sub-features (each needs its own migration line):
1. Diagnostic test (+history, attempts)
2. Adaptive practice and difficulty rules; mastery ladder; recall/spaced retrieval
3. Learning plan / journey / learning path; flow engine profiles (`PAL_FLOW_ENGINE`)
4. ESO engine: next action, practice, CFU, retrieval, knowledge map, AI tutor panel
5. Misconception library + remediation; interventions
6. Content model authoring/review/coverage; variant router; Bloom ladder; content tagging (scheduled)
7. Pedagogy engine; frameworks; ULU (unified learning units)
8. Coherence map / knowledge graph / relationship discovery (scheduled nightly; optional Neo4j `NEO4J_*`, graph RAG)
9. Gamification (badges, streaks, personal best, challenge, team, career quest)
10. Application lab, explanation lab (browser speech), virtual lab, Lab Studio (AI lab spec generate/validate/approve)
11. AI explanation/remediation/practice/summary/teacher insights (`PAL/AI/AIOrchestrationService`)
12. Reports: activity, attainment, class; telemetry/xAPI; pilot enrolment
13. Concept video harvesting (`pal:harvest-concept-videos`, YouTube Data API) and external images (Openverse, Pexels, Commons, NASA)
- Partial evidence: `pal/learning-intelligence/teacher-insights` disabled behind "coming soon"; some framework views tagged "coming soon"; several journey milestones "Not yet available for this chapter"; `pal/_dev-preview` page.
- Env: `PAL_*`, `YOUTUBE_API_KEY`, `GOOGLE_API_KEY`, `PEXELS_API_KEY`, `PIXABAY_API_KEY`(FE), `OPENVERSE_*`.
- School: chapter/standard based; scope tags, parent/teacher roles.

### 2.12 Prayogshala (AI virtual lab activities) — Complete
UI `PrayogshalaLab/TopicPanel/Dialogs/Workspaces`, `lib/prayogshala` (browser engines). API `lms/prayogshala/*`, `generate`. `GeneratePrayogshalaActivityJob`, `Services/lms/Prayogshala` (Claude via ProviderKeyResolver), cmds `prayogshala:{generate,import}`. DB `lms_prayogshala_activity`. Env `PRAYOGSHALA_*`, `ANTHROPIC_*`.

### 2.13 Interactive simulations (upload/manage/play) — Complete for packages; no in-repo generator
UI `chapters/simulations/*`, `lib/simulation-*`, prebuilt player `public/sim-runtime` (build of external `g2g-sim-runtime`; **source not in these repos**), `NEXT_PUBLIC_SIM_RUNTIME_URL`. API `lms/prayogshala/simulations*` (assets incl. GLB). `Services/lms/Simulation`; cmds `lms:simulations-{import,mapping-import,mapping-sheet,promote,reconcile,assets-copy}`. DB `lms_simulation{,_asset,_concept,_version,_progress}`.

### 2.14 3D video POC — Not integrated
`lms_k12/video-3d-poc` (2.6 GB) + plan doc; production part is `video-engine/src/cinematic3d`.

### 2.15 Image Library (curriculum-tagged pictures) — Complete
API `v1/image-library/*` (assets, review, facets, topics); `Services/ImageLibrary/**` (ingest, licence gate, Commons harvest, AI review); cmds `image-library:{harvest-commons,import-ncert,import-briefs,apply-ai-review,apply-brief-review,check-pictures}`; DB `image_library_*` (8). UI: `lib/image-library` + MCP tools; no `app/` route found in my route listing (UI location not verified). Env `IMAGE_LIBRARY_*`, `COMMONS_API_ENDPOINT`. School: NCERT import.

### 2.16 Content bundles / authored (offline) content pipeline — Complete as CLI tooling
`content_bundles/` (std-8, std-9, classroom-activity, prayogshala, vocabulary-class, textbook-images), cmds `lms:{export-chapter-bundle,store-authored-content,store-study-deck,store-study-document,store-classroom-activity,store-classroom-document,store-vocabulary-class,store-teacher-resource,import-deck,unstore-*,validate-content,register-spaces-videos,backfill-content-provenance,seed-story-template}`; Claude CLI executor (`CLAUDE_EXECUTOR, CLAUDE_CLI_*`). This is how content is produced without a paid API key path; the bundled data is school content (do not copy), the tooling is portable. `tools/qbank-ch8677` = one-off chapter loader scripts.

### 2.17 Content library / course master / upload — Complete
`app/course-master`, API `lms-courses*, lms-chapters*, lms-chapter-content*, lms-create-content, lms-store-content, lms-chapter-content/upload, lms-content-view/{id}, content-master/{id}/media`; `ContentAuthoringService`, `AuthoringTypeRegistry`, `ContentProvenanceService`, `ContentUploadService`. DB `content_master, lms_content_category, lms_content_metadata/provenance/progress/notes/resource_metadata, lms_content_authoring_audit`. Legacy Blade: `content_library`, `lms_flashcard` (teacher flashcards, **no Next page**), `bulk_chapter_upload`. "Mindmap" is only a content category/upload type (`buildTeacherResources` in the chapters page holds hard-coded sample entries); **no mind-map generator**.

### 2.18 Content automation agents ("auto-generate") — Complete (not behaviour-verified)
`api/ai/teach-learn/catalogue-agent/*` (check content, resource status/retry, auto-generate toggle/batch), curriculum-planning, exam-assessment, engagement, PAL agents + `api/ai/{module}/agent/*` pipeline; scheduled every minute in Kernel; DB `lms_catalogue_content_tasks, lms_*_agent_state`; cmds `lms:run-*-pipeline`, `ai:queue-recover`. FE `lib/{teach-learn,engagement,exam-assessment,curriculum-planning}`, `app/api/*/agent-control`, `GenerationPipeline.tsx`. `dashboards`/`intelligence` screens per module are analytics, not content.

### 2.19 AI tutor / chatbot / Ask AI — Complete
`app/components/ChatbotPanel.tsx` (`/api/ai/ask/stream|translate`, assistance tickets), `AskController` (`/api/ai/ask*`, intents), `ChatbotController` (web `/chatbot`), knowledge/evidence RAG (`/api/ai/{knowledge-rag,evidence}/ask`), ESO `tutor-context` + `AiTutorPanel`, conversational-ai settings (`packages/conversational-ai-core`, `lib/voice`, browser speech APIs), live chat (human, not content). `services/orchestrator-{py,ts}` = agent orchestrator services (not reviewed). MCP server (`app/Mcp`, `routes/mcp.php`). Paraphrase route `lms/paraphraseNew` references `ParaphraseController`, **class not found** in `app/` (broken route).

### 2.20 AI governance (dependency of all generators) — Complete
`app/ai/**` pages: providers, models, prompts/templates, policies, guardrails, usage-cost, audit; `routes/ai.php`; `lib/intelligence`, `components/intelligence`, `packages/{ai-intelligence-core,intelligence-client}`; `intelligence_v1.php` API. Also `app/api/ai/field-edit` and `AiFieldAssistant` (AI text help in forms).

### 2.21 G2G (corporate) LMS course/assessment AI — Complete on BE; FE use only partial
`routes/g2g_lms.php`, `Http/Controllers/G2gLms/*`: course builder, `assessments/{id}/questions/generate`, `ai/{outline,presentation,outlines/publish}` (Gamma, DeepSeek via chain), certificates, discussions, sessions. FE consumer `services/g2g-lms.ts` used by capability-intelligence. Adult-learning oriented: **candidate for HE, ask the user whether in scope** ("LMS-K12 academic" may exclude it).

### 2.22 Legacy single-shot AI endpoints — Legacy
`lms/ai/{processData,generateLessonPlan(New),generateSportsData,generateSlides,generateKAABSlides,generateGammaStyleSlide,generateGammaPresentation,getGammaPresentationStatus}`, `generate-gamma-pdf` (`contentController`, `OpenAIService`, `GammaService`; `GAMMA_*`); `ai-sop` generator (HR SOPs, not academic); YouTube suggestion (`ajax_getYouTubeSuggestion`; do not copy any inline key). Current FE usage not verified except GenerationPipeline/Gamma.

### 2.23 Learner engagement and other LMS screens (not generators)
| Feature | Status | Key |
|---|---|---|
| Leaderboard + master | Complete | `app/lms/leader-board*`, `lms/leaderboard*`, `lb_master` |
| Social collaborative / doubts | Complete (doubt screens Blade legacy) | `lms/social-collaborative*`, `lms_doubt*` |
| Activity stream, portfolio, virtual classroom, book list, teacher diary, teacher timetable/dashboard | Complete (code) | `app/lms/data/*` call BE; `lms_portfolio`, `lms_virtual_classroom` |
| LMS Message | **Stub** (page says not available) | `app/lms/message` |
| Career counselling / explorer / awareness (O*NET, interest, MBTI, mentor, AI narrative) | Implemented; depth not verified | `app/career-*`, `lms/counselling`, `o_net_*`, cmds `SyncONet*` |
| Reports, student analysis, question-wise report, result dashboard | Complete (code) | `app/lms/{reports,student-analysis,question-wise-report}` |
| Results / marks / report cards (CBSE formats) / HPC | School-specific; not content generation; HE has its own exam needs | `app/result/**`, `routes/result*.php` |
| LO master/indicator/category, skill library | Legacy Blade | `lms/lo_*`, `skill_library` |

### 2.24 Not found
No standalone generator for mind maps, flashcard decks from AI (only H5P flashcards/memory game authoring and question-bank driven ones), podcasts/audio lessons, or in-browser video rendering. `pdf-engine` = extraction only; document/certificate templates (`app/general/template_management`) are admin documents.

---

## PART 3. Runtime infrastructure to reproduce
- Queue connections: `database, lesson_plans, question_papers, ai_docs, ai_decks, ai_video, exam_evaluation, pdf_extraction, course_presentation` (separate workers).
- Scheduler (`app/Console/Kernel.php`): agent ticks (1 min), `ai:queue-recover`, `lessonplans:process-pending`, `documents:recover-pipeline`, `idms:dispatch-question-papers`, `video:sweep-frames` (03:30), `outcomes:link-chapters`, `quiz:reconcile-mastery`, coherence sync/tagging, `pal:tag-content`, neo4j drain.
- Binaries: Node, Chrome Headless Shell, Remotion ffmpeg, Python 3.10+, optional Claude CLI, eSpeak/Piper/Blender.
- External services: Gemini, DeepSeek, Anthropic, OpenRouter, OpenAI (legacy), Gamma, YouTube, Openverse/Commons/Pexels/Pixabay/NASA, DigitalOcean Spaces, Neo4j (optional).

## PART 4. Migration checklist
Effort/priority not estimated. "HE" column to be filled by the gap audit.
| # | Feature | LMS status | HE adaptation | [ ] |
|---|---|---|---|---|
|V1|Video AI plan generate/validate/fact-check|Complete|level model, prompts, AI layer|[ ]|
|V2|Plan review/edit/approve/reopen/retry/discard|Complete|roles|[ ]|
|V3|Local TTS en (hi/gu flag; FE en only)|Complete/Partial|attribution, legal review|[ ]|
|V4|Render, resume, subtitles, poster|Complete|Remotion licence, host|[ ]|
|V5|Store, preview, download, publish, history|Complete|own bucket, content_master.video_data|[ ]|
|V6|Visual engine v2 / maths speech / maths verify|Flagged off|-|[ ]|
|V7|Offline planner + source data tab|Flagged off|HE source tables|[ ]|
|V8|Offline studio (drafts/validate/approve)|Partial (no render of drafts)|permissions|[ ]|
|V9|Offline sample video + offline voices + teacher images|Partial|binaries|[ ]|
|V10|Cinematic 3D|Experimental|-|[ ]|
|1|Question bank + AI generation (all formats)|Complete|Bloom/CO-PO mapping|[ ]|
|2|Question paper builder, templates, PDF|Complete|university paper patterns|[ ]|
|3|Question-paper PDF extraction|Complete|semester metadata|[ ]|
|4|Assessment blueprints (+HPC)|Complete|drop/replace HPC|[ ]|
|5|Chapter assessment generator|Complete|-|[ ]|
|6|Online exam, quiz, proctoring|Complete|enrolment model|[ ]|
|7|AI answer-sheet evaluation|Complete|student matching|[ ]|
|8|Homework/assignment/project/worksheet + AI marking|Complete|class->course section|[ ]|
|9|H5P authoring (15 types) + AI drafts|Complete|-|[ ]|
|10|Course Presentation|Pilot|remove chapter scope|[ ]|
|11.1-11.13|PAL sub-features (see 2.11)|Mostly complete|heavy|[ ]|
|12|Prayogshala|Complete|-|[ ]|
|13|Simulations + runtime|Complete|obtain runtime source|[ ]|
|14|Image library|Complete|replace NCERT sources|[ ]|
|15|Bundles / authored content CLI|Complete|not the data|[ ]|
|16|Content library / upload / course master|Complete|reconcile with HE content_master|[ ]|
|17|Content automation agents|Complete (unverified)|-|[ ]|
|18|AI tutor / Ask AI / chatbot|Complete|HE intents|[ ]|
|19|AI providers/governance layer|Complete|**prerequisite**|[ ]|
|20|G2G course/assessment AI|BE complete|scope question|[ ]|
|21|Legacy AI slide endpoints|Legacy|confirm need|[ ]|
|22|Leaderboard, social, stream, portfolio, classroom, career, reports|Mostly complete|per module|[ ]|
|23|LMS Message|Stub|nothing to migrate|[ ]|

## Not verified
- Runtime behaviour, tests, DB schema/data, deployed flags, which workers run in production.
- `services/orchestrator-*`, `packages/*`, K-12 ERP Design System, `AUDIT/`, most docs.
- Line-level logic of PAL, H5P, agents, career, legacy Blade screens; which legacy endpoints the FE still calls; image-library UI location.
- Python/eSpeak/Piper/Mithi sizes; Hindi/Gujarati models; `pdf-engine` size.
- HE side beyond composer/package versions and a table-name grep.
