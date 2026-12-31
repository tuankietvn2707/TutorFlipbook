# TutorFlipbook Teaching Studio v2 — Progress Log

Branch: `feature/teaching-studio-v2`
Baseline commit: `ac29c97`

## Phase 0 — Audit & Baseline (Completed)
- Verified clean working tree on `main` at `ac29c97` and created branch `feature/teaching-studio-v2`.
- Fixed Node 22 compatibility in `tests/session.mjs` (`exports` -> standard `namedExports` in `mock.module`).
- Baseline checks passed: `npm run lint` (0 errors), `npm test` (9/9 local tests), `npm run build` (5.13s, main bundle 83.80 kB gzip).
- Note: Firestore Emulator jar is not pre-installed in this VM; `test:cloud` will be run with Firebase CLI emulator in Phase 5.

## Phase 1 — Smart Notes (Completed)
- **Local-first Storage & Migration (`src/services/notes/`)**:
  - Account-isolated IndexedDB (`Biblio3D_TutorFlow_Notes_DB` scoped by `libraryNotesDatabaseName()` in `src/services/librarySession.ts`) completely separated from PDF/audio IndexedDB.
  - Safe HTML sanitizer (`notesSanitizer.ts`), rolling 15-version history & restore (`notesDbService.ts`), prefs & custom templates (`notesPrefsDb.ts`), idempotent legacy `localStorage` migration (`notesMigration.ts`).
  - 7 built-in English Teaching Templates (`notesTemplates.ts`: Vocabulary, Quick Vocab, Grammar, Error Correction, Speaking Feedback, Homework, Lesson Summary) + custom template CRUD.
  - Grouped IPA Picker data & semantic teaching color palettes (`ipaData.ts`).
- **Rich Text Editor & Flexible Layout (`src/components/smartNotes/`)**:
  - Split View (dock left/right, rAF drag resizer), Floating Notes (rAF drag/resize, opacity slider, minimize to pill), Whiteboard mode (full stage + 1-click "Quay lại PDF").
  - Formatting toolbar + Floating selection toolbar, Bold/Italic/Underline/Strike, teaching colors & highlights, align, lists, checklist, simple table, undo/redo, clean paste, font size 12–48px, quick share zoom (24px), line spacing, IPA picker with recently used list.
  - Slash commands (`/vocab`, `/qvocab`, `/grammar`, `/fix`, `/speak`, `/hw`, `/summary`) and `Tab` field jumping inside templates.
  - Vietnamese IME (Telex/VNI/macOS) composition guards (`compositionstart`/`compositionend`/`isComposing`).
  - 400ms debounced autosave + immediate flush on page/book switch & beforeunload + clear backup & 1-click restore.
- **Safe Keyboard Shortcuts**:
  - Added `N` (Notes), `W` (Whiteboard), `H` (Highlighter), `V` (Pan Hand), kept `G` (Thumbnails), updated `ShortcutsModal`.
  - Strictly blocked global shortcuts (`Space`, `Delete`, `Backspace`, etc.) while typing in inputs, textareas, `contenteditable`, or during IME composition.
- **Verification**:
  - 0 files over 200 lines across `src/`.
  - `npm run lint`: 0 errors.
  - `npm test`: 15/15 passing (9 baseline + 6 Smart Notes tests).
  - `npm run build`: succeeded in 5.04s (main JS gzip 98.07 kB, +14.27 kB).
  - Live browser verification at `http://localhost:3000`: 0 runtime console errors; verified PDF upload, Split View, Vietnamese typing + Space isolation, IPA insertion, Vocabulary template insertion, `✓ Đã lưu trên máy`, Floating mode, Whiteboard mode, and return to PDF.

## Phase 2 — Lesson Management & Privacy (Completed)
- **Hierarchy & Storage (`src/services/lessons/`)**:
  - Account-isolated IndexedDB (`Biblio3D_TutorFlow_Lessons_DB` via `libraryLessonsDatabaseName()`) for Students & Lesson Sessions (`Account -> Book -> Student/Class -> Lesson Session -> Teaching/Private + Lesson/Page Notes`).
  - Auto Quick Session on book open without blocking on student input, plus Create, Rename, Duplicate, and Archive session flows.
- **4 Tabs & Spread Page Tracking (`src/components/smartNotes/`)**:
  - `Buổi học` (persists across page flips), `Trang hiện tại` (auto-switches on page change + Left/Right spread page picker), `Từ vựng` (auto-extracts vocabulary & IPA from public notes), and `Lịch sử` (keyword search + 1-click jump to PDF page).
- **Private Notes & Student View**:
  - Dedicated `Công khai` vs `🔒 Riêng` toggle with clear screen-share privacy warning banner.
  - Standalone isolated Student View (`?studentView=1`, `src/components/studentView/StudentViewApp.ts`) synced via `BroadcastChannel` (`studentViewChannel.ts`) with strict allowlist payload (never transmits Private Notes, account info, or student info).
- **Verification**:
  - 0 files over 200 lines across `src/`.
  - `npm run lint`: 0 errors.
  - `npm test`: 19/19 passing (9 baseline + 6 Smart Notes + 4 Lesson/Privacy tests).
  - `npm run build`: succeeded in 4.76s.

## Phase 2.5 — Data Safety & Privacy Audit (Completed)
- **Autosave Race Condition & Data Loss Prevention**:
  - Added monotonic `editGeneration` & `loadGeneration` tokens, serialized per-note save queues, immutable save snapshots, and stale-load rejection in `smartNotesPersistence.ts`.
  - Added emergency `sessionStorage` draft recovery (`notesDraftRecovery.ts`) triggered on save errors, `visibilitychange`, and `pagehide`, plus a 1-click `Thử lại` retry button when IndexedDB fails.
- **Student View Privacy & Performance**:
  - Isolated per-window `BroadcastChannel` (`?studentView=1&channel=<id>`) with `STUDENT_READY` handshake (zero `setTimeout(500)`).
  - Split granular messages (`PAGE_UPDATE`, `NOTES_UPDATE`, `ANNOTATION_UPDATE`, `TIMER_UPDATE`, `LASER_UPDATE`, `CLEAR_STAGE`), visibility-transition lock, and verified public snapshot checks so Private Notes never flash or leak.
- **Student/Session Isolation**:
  - Scoped Vocabulary & History tabs to active session by default with opt-in same-student view; `copyPublicSessionNotes` copies ONLY public notes when duplicating a session.
- **Verification**: 0 files > 200 lines, `npm run lint` 0 errors, `npm test` 24/24 passing, `npm run build` succeeded in 4.50s.

## Phase 3 — Professional PDF Annotation & Answer Reveal (Completed)
- **Normalized Vector Engine (`src/services/annotation/`)**:
  - Account-isolated IndexedDB (`Biblio3D_TutorFlow_Annotations_DB` via `libraryAnnotationsDatabaseName()`) storing per-session, per-page vector objects (`annotationDbService.ts`).
  - Normalized `[0..1]` coordinate mapping relative to `#flipbook-book` (`annotationRenderer.ts`) so annotations stay locked to the PDF page across zoom, pan, Split View resize, and fullscreen.
  - Tools: Pen, Highlighter, Line, Arrow, Rectangle, Circle, Text Box (`T`), Sticky Note, Answer Reveal, Eraser, 50-step Undo/Redo, Toggle Visibility (clean PDF view), Apple Pencil stylus-only mode.
- **Interactive PDF Text Boxes & Answer Reveal (`annotationOverlays.ts`)**:
  - Click anywhere with `T` to type Vietnamese/English/IPA directly on the PDF; supports drag-move, A−/A+, Bold, Duplicate, Delete, and 1-click `→Notes` transfer into Smart Notes.
  - Numbered Answer Reveal covers (`#1, #2...`), 1-click toggle, Reveal All / Hide All, and Student View sync (`ANNOTATION_UPDATE` draws hidden covers cleanly).
- **Verification**: 0 files > 200 lines, `npm run lint` 0 errors, `npm test` 28/28 passing, `npm run build` succeeded.

## Phase 4 — Teaching Interface Redesign, Workspaces & Audio (Completed)
- **Teaching Workspace Presets (`workspacePresets.ts`)**:
  - Added 5 instant layout presets in top bar (`Teaching 70/30`, `Reading 100%`, `Listening`, `Writing 55/45`, `Whiteboard`) that switch smoothly without reloading PDF or interrupting audio.
  - Added Light Mode / Dark Mode toggle (`studioTheme.css`, persisted in `localStorage`) and Whiteboard pattern classes (`lined`, `grid`, `dots`, `dark`).
- **Audio & Timer Upgrades**:
  - Added `+Mốc` (`#btn-audio-insert-ts`) in Media Dock to insert clickable `[Track – MM:SS]` timestamp pills into Smart Notes (`smartNotesAudioTs.ts`) that jump & play the exact audio position on click.
  - Upgraded Timer (`timerWidget.ts`) with `30s, 1p, 2p, 3p, 5p, 10p` presets and live `TIMER_UPDATE` broadcast to Student View.
  - Added `Kết thúc` (`#btn-end-lesson`) entry point in top bar for Phase 5.

## Phase 5 — End Lesson, Export & Firebase Cloud Sync (Completed)
- **End Lesson & Student-Safe Export (`lessonExportBuilder.ts`, `EndLessonModal.ts`)**:
  - Aggregates public Lesson Notes, Page Notes, and auto-extracted Vocabulary while strictly excluding all Private Notes (`::private::`).
  - Live editable preview with section toggles (Student name, Teacher name, General notes, Page notes, Vocabulary).
  - Supports Copy, Copy Vocab Only, Markdown (`.md`), TXT (`.txt`), Word (`.doc` with UTF-8 BOM + full Vietnamese/IPA), and Print/Save as PDF.
- **Firebase Cloud Sync & Firestore Rules (`firebaseStudioSync.ts`, `firestore.rules`)**:
  - Separate subcollections `/libraries/{libraryId}/studioSessions`, `studioNotes`, `studioAnnotations` — never touches or reloads PDF/Audio books.
  - Revision/timestamp conflict protection (`conflict_remote_newer` never overwrites newer remote data), tombstone support (`deletedAt`), and strict `assertLibrarySession()` checks.
  - Updated `firestore.rules` locally via `firestore-rules-author` (NOT deployed to production).

## Phase 6 — Final QA & Preview Verification (Completed)
- **Automated Verification**:
  - Strict file-size check: **0 files > 200 lines** across `src/`.
  - `npm run lint` (`tsc --noEmit`): **0 errors**.
  - `npm test`: **30 / 30 tests PASS** (`local`, `smartNotes`, `lessons`, `phase25Safety`, `annotations`, `export`).
  - `npm run build`: succeeded in **4.58s**.
- **Live Browser QA (`http://localhost:3000`)**:
  - Verified 10/10 flows: 2-page PDF reader, Smart Notes Split View, Vietnamese + IPA typing & autosave (`✓ Đã lưu trên máy`), Private Notes isolation + screen-share warning, `Từ vựng` tab extraction, End Lesson export preview excluding Private Notes, Dark Mode toggle, PDF Text Box placement, responsive viewports (`1440×900`, `1366×768`, `1024×768` iPad landscape — zero page-level overflow), and isolated Student View (`?studentView=1&channel=...`, 0 console errors).
- **Blockers / Environment Notes**:
  - Firestore Emulator jar is not pre-installed in this container and no `FIREBASE_TOKEN` is configured, so `npm run test:cloud` with the emulator should be run locally against `firestore.rules` before any production rules deploy.
  - `bun` in this VM is v1.2.14 (while `bun.lock` uses Bun 1.5 lockfileVersion 2), so dependencies were installed without modifying `bun.lock`.
- **Vercel Preview**:
  - Branch `feature/teaching-studio-v2` deployed cleanly on Vercel Preview: `https://tutor-flipbook-9sqqzdli4-tuankens-projects.vercel.app`
  - **NOT merged to `main`, NOT deployed to production, and `firestore.rules` NOT deployed to production.**

## Phase 7 — Data Integrity, Real Cloud Sync & Production Readiness (Completed)
- **P0.1 — Smart Notes Cloud ID Preservation (`studioChunkCodec.ts`, `firebaseStudioSync.ts`, `notesTypes.ts`)**:
  - Separated canonical local ID (`canonicalId`) from deterministic 128-bit collision-free Firestore doc ID (`canonicalToDocId`).
  - Explicitly persisted `canonicalId`, `bookId`, `sessionId`, `visibility`, `scope`, and `pageNumber` on cloud manifests; privacy checks use explicit `visibility` (`isPrivateNoteRecord`) instead of parsing ID strings.
- **P0.2 — Zero Silent Truncation & Verified UTF-8 Chunking (`studioChunkCodec.ts`, `firebaseStudioSync.ts`, `firebaseStudioAnnotationSync.ts`)**:
  - Removed all `.slice()` truncation on annotation JSON, HTML, and plainText.
  - Added codepoint-safe UTF-8 chunking with 64-bit payload checksum, `totalBytes`, `chunkCount`, and revision-scoped chunk docs (`r<rev>_c<idx>`).
  - Uploads all chunks BEFORE atomic Firestore `runTransaction` manifest publish; verifies full reassembly + checksum on download and fails closed preserving the last good local copy.
- **P0.3 — Cross-Student Annotation Isolation (`annotationCanvas.ts`, `annotationSaveQueue.ts`, `smartNotesLoader.ts`, `annotationDbService.ts`)**:
  - Replaced mutable session lookups with immutable `AnnotationContext` (`bookId`, `sessionId`, `pageIndex`); rejected empty `sessionId`.
  - `switchAnnotationContext()` flushes the previous context, immediately clears displayed canvas/overlays, resets undo/redo, and guards async loads with `loadGen`/`editGen` tokens.
- **P0.4 — Per-Context Serialized Annotation Save Queue (`annotationSaveQueue.ts`, `annotationCanvas.ts`, `viewRouter.ts`)**:
  - Replaced single global 250ms debounce timer with per-context debounce timers and serialized write queues; never cancels previous page's pending save.
  - Flushes on page/book/session switch, reader exit (`viewRouter.ts`), `visibilitychange`, and `pagehide`; surfaces errors instead of swallowing them.
- **P0.5 — End-to-End Studio Cloud Sync (`studioSyncQueue.ts`, `firebaseStudioMetaSync.ts`, `firestore.rules`, `smartNotesPersistence.ts`)**:
  - Wired persistent pending sync queue with exponential backoff retry, `online`/`offline` listeners, pull on book open, push after local save, manual sync button (`#sn-btn-cloud-sync`), and live Vietnamese status badges (`Đã lưu trên máy`, `Đang đồng bộ`, `Đã đồng bộ`, `Đang ngoại tuyến`, `Đồng bộ thất bại`, `Có xung đột cần xử lý`).
  - Covers Students, Lesson Sessions, Public/Private Notes, Page Notes, Vector Annotations, Answer Reveal, Custom Templates, and Teaching Preferences without touching PDF/Audio sync.
  - Pre-upload revision check + Firestore transaction compare-and-set prevents stale overwrites; `firestore.rules` updated locally via `firestore-rules-author` (NOT deployed to production).
- **P1 — Student View & Real OOXML DOCX Export (`StudentViewApp.ts`, `smartNotesTabsController.ts`, `docxBuilder.ts`, `EndLessonModal.ts`)**:
  - `STUDENT_READY` now immediately syncs page, public notes, annotations, and Answer Reveal; `CLEAR_STAGE` wipes pages, canvas, notes, timer, and laser.
  - Student View renders Text Boxes, Sticky Notes, Pen, Highlighter, Shapes, and Answer Reveal aligned to rendered PDF rect.
  - Built pure TypeScript OOXML `.docx` ZIP archive generator (`docxBuilder.ts`) with full UTF-8 Vietnamese + IPA support; `EndLessonModal.ts` verifies `flushSmartNotesSave()` and applies edited Preview text consistently across all export formats while strictly excluding Private Notes.
- **P2 — Responsive Polish (`smartNotesHtml.ts`)**:
  - Fixed iPad `1024×768` `"Teaching Notes"` header truncation (`<span class="hidden xl:inline">Teaching </span>Notes`).
- **Verification**:
  - Strict 200-line file check across `src/`: **PASS (0 files > 200 lines)**.
  - `npm run lint`: **PASS (0 errors)**.
  - `npm test`: **35 / 35 PASS** (30 existing + 5 Phase 7 regression tests in `tests/phase7Integrity.test.mjs`).
  - `npm run test:cloud` on real Firestore Emulator (`demo-tutorflipbook`, `127.0.0.1:18080`, `--rules firestore.rules`): **14 / 14 PASS** (10 existing + 4 Phase 7 cloud tests in `tests/cloudStudio.test.mjs`).
  - `npm run build`: **PASS** (`built in 6.15s`).

