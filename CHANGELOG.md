# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/) once
releases begin.

## [Unreleased]

## [0.1.1] - 2026-12-02

### Changed

- The first-run download carries only what the app runs: the int8 image and
  text towers, their tokenizers, and the OCR fallback, about 260 MB instead of
  1.6 GB. The SigLIP fp32 comparison towers and the captioning model stay
  pinned as optional sets; `tessera models install --set siglip` or `--set
  caption` still fetches them. The flag never enters a set version, so indexes
  built against the old manifest keep their vectors and need no re-embed.

## [0.1.0] - 2026-11-23

### Added

- First launch sets itself up. When a model set is missing, the window says so,
  downloads and verifies it against the pins in the binary, and only then asks
  for a folder. Nobody has to find the settings page to make search work, and
  there is still exactly one network access in the product.
- The release pipeline: a `v*` tag builds the Windows NSIS installer on
  GitHub's MSVC runner (the GNU toolchain constraint is a dev-machine quirk,
  not a product one), attaches it to a GitHub release, and uploads
  `SHA256SUMS.txt` plus a version-stable `Tessera_x64-setup.exe` copy so the
  website's download link survives later tags. The installer is about 15 MB
  and carries no model weights — the first-run model download is
  checksum-pinned in the binary.
- `scoop/tessera.json`: a scoop manifest wired to GitHub Releases with
  `checkver`/`autoupdate`, its hash taken from the release's SHA256SUMS.txt.
- The workspace and app bundle carry version **0.1.0** — the first shippable
  number; the scaffold's 0.0.0 never shipped anything.
- The window's design direction, written down where the UI lives
  (`crates/app/ui/DESIGN.md`): system greys, true surfaces and one blue
  accent (`#0071E3` light, `#0A84FF` dark), one system sans family with mono
  only for inline code, and the interaction rules the window follows:
  keyboard actions never animate, hovers change color only, presses answer
  with a 0.98 scale, and everything else stays under 300 ms and gated on
  reduced-motion.
- The app icon is the same mosaic on the instrument's graphite plate: three
  near-white tiles and one blue (`#F5F5F7` / `#0071E3` on `#1D1D1F`), with a
  vector source (`crates/app/icons/icon.svg`) and 16–256 px entries in
  `icon.ico`. The taskbar, title bar and installer carry the mark instead of
  the old magnifier.
- `dev-mock.js`, a stand-in for the Tauri IPC that exists only in a plain
  browser (inert under the real app), mirroring the payload shapes in
  `engine.rs`. It exists because every QA round correctly noted that the
  window's UI was read, never run; every visual state — home, results,
  preview, first-run, no-match, settings, dark theme — can now be
  rendered and screenshotted without building the shell. The mock paints a
  corner badge so its screenshots are never mistaken for the real window.
- The window is now a lens over a library. Four lenses — all, pictures, words,
  documents — scope the arms and the kinds, so a samurai photograph, a
  screenshot that says "samurai" and a PDF about samurai answer different
  questions. The home state is a justified wall of real indexed pictures at
  their own aspect, with document rows for the documents lens. Results reuse
  the wall and add a reason to each caption.
- The preview is a non-modal right sheet that opens the matched tile or page,
  draws amber line marks on the picture and highlights the same words in the
  OCR text. A picture that cannot be decoded says so instead of showing a
  blank frame.
- Settings is one lowercase page: folders, look, reading, models, storage,
  shortcuts and about. Removing a folder stops its watcher, drops its index
  rows and leaves the files on disk; clearing thumbnails deletes only the
  cache.
- The old rail, filter chips, latest-files list and `recent` command are gone.
- CI now also runs on Linux and macOS. Linux is where the non-Windows paths are
  compiled at all; macOS is the only place `ocr/vision.rs` exists, since it is
  `#[cfg(target_os = "macos")]` and no other runner can see that code. The
  checksum job re-verifies the pinned model checksums against upstream — a step
  that was `#[ignore]`d and therefore never ran.
- The macOS OCR adapter: Apple's Vision framework behind the same `OcrEngine`
  seam, so screenshots are searchable on a Mac at native speed with no
  language pack and no download. Smoke-tested on a macOS runner against a
  committed fixture; **not yet measured**, so no speed is claimed.
- Repository scaffold: MIT license, Contributor Covenant, security policy,
  issue templates, PR template, CI (fmt / clippy / test).
- Product Definition v1.0, architecture notes, and five ADRs (stack, license,
  search design, model choices, rollout plan and kill criteria).
- Rust workspace skeleton (`tessera-core`, `tessera-app`) with green CI.
- The engine's first path: SQLite store (WAL, FTS5 trigram over an
  external-content tiles table), text pipeline, typo-tolerant lexical search,
  and the `tessera index` / `search` / `stats` CLI.
- Incremental indexing: change detection by size + mtime, falling back to a
  streamed sha1 only when the cheap evidence disagrees. Re-indexing an
  unchanged folder reads nothing.
- Move and rename detection: a new path whose content hash matches a row under
  the same folder moves that row instead of extracting the same bytes twice,
  and re-titles the searchable text to the file's new name.
- Deletion propagation: rows whose file is gone from disk are dropped, scoped
  to the folder that was indexed.
- Skip rules recorded with reasons — cloud placeholders (Windows Files
  On-Demand attributes, never hydrated) and files above the 50 MB cap — plus a
  skip-reason breakdown in `tessera stats`.
- Store schema v2 (corpus `root` column, `root`+`sha1` index) with a tested
  v1 → v2 migration.
- Pinned model delivery (`tessera models install` / `models status`): SigLIP,
  MiniLM and PP-OCRv6 download once, each verified against a SHA-256 compiled
  into the binary, with mirrors tried in order and no weakening of the pin.
- Downloads are atomic — a temporary name while hashing, renamed into place only
  after verification — and interrupted ones are swept on the next run.
- Per-arm vector-space versioning in `meta`: changing a model's pin marks that
  arm's vectors as needing re-embedding, and only that arm.
- `--models-dir` overrides where models live.
- The OCR seam (`OcrEngine`) and the Windows adapter: text inside screenshots is
  now searchable. Measured p50 43.8 ms per image on the real corpus.
- The image pipeline: png/jpg/jpeg/webp/bmp/gif/tiff decode and OCR to one tile
  each; images with no text are indexed rather than failed; a decode failure is
  recorded against that file with its reason and the run continues.
- `--ocr-engine` overrides the OCR engine, which defaults to the platform's own.
- `tessera stats` lists each failed file with the reason the engine gave.
- The cross-platform OCR engine (PP-OCRv6 on ONNX Runtime) behind the same seam:
  OCR now works on any platform, including Linux, with no language pack. Models
  come from the same pinned manifest as everything else
  (`tessera models install --set ppocr`, 23 MB).
- Engine selection falls back automatically: the platform engine if there is one,
  then the cross-platform engine, and the error tells you how to fix it if
  neither. An engine you named and did not get still stops the run.
- `tessera ocr <image> [--engine native|onnx] [--scores]` prints the text and the
  timing, with each line's confidence, so the two engines are comparable from a
  terminal.
- Measured on this machine's 40-screenshot corpus: native p50 34.4 ms / 188
  characters; fallback p50 949.6 ms / 288 characters, and it read the one image
  the native engine found no text in at all.
- `tessera watch [folder]...`: background indexing that keeps the corpus fresh
  while the machine is in use, so a file saved now is searchable in seconds. With
  no folder it watches every root the store already owns.
- The watch queue is newest-first: a file saved while a large backlog is
  processing is indexed before the backlog, and one live entry per path keeps a
  save's several filesystem events from becoming several extractions.
- Watch workers share the per-file pass `tessera index` runs
  (`index::process_one`), up to four of them, each with its own WAL connection
  and a busy timeout rather than a dropped file.
- Events are a trigger, not the record: every event re-stats the path, a notify
  overflow is treated as a full rescan, and a 60 s rescan re-walks each root.
- Watch mode runs at Windows idle priority (`IDLE_PRIORITY_CLASS`, worker
  threads at the lowest priority). Other platforms are unchanged, and
  `docs/architecture.md` says so instead of pretending otherwise.
- Battery policy: the queue pauses on battery under the default `--schedule
  idle-only` and resumes on AC; `--schedule always` ignores the power state and
  `--schedule paused` starts paused. A worker always finishes the file it holds.
- Models load when there is work and are released when the queue drains. The
  pinned sets are verified once per watch process and sessions are rebuilt per
  drain, so a batch does not re-hash a gigabyte and an idle machine does not hold
  the weights.
- Ctrl-C stops the watcher after the file in flight. Restarting re-stats every
  file and reports it unchanged rather than re-extracting it, which is the same
  resume path a crash takes.
- A file that will not extract is retried on a backoff — five minutes, doubling
  to an hour — or as soon as its bytes change, instead of on every 60 s rescan.
  A permanently unreadable file no longer re-opens on every walk, while "never
  extracted" still means "eventually retried"; `tessera index` is an explicit
  request and still retries every time.
- Store schema v6 (`files.attempts`), the consecutive non-indexed attempt count
  the retry backoff is computed from, with a tested v5 → v6 migration.
- `scripts/measure-watch.ps1` commits the harness that produced the watch-mode
  numbers in `docs/performance.md`, so they can be reproduced rather than
  trusted.
- Image hits now lead with their own picture. `AppService::thumbnail` returns
  a 320 px JPEG for an indexed image, caches it under `<data dir>/thumbs/` by
  file id and mtime, and decodes on a blocking thread under a 256 MB
  allocation limit. A row asks only when it nears the viewport, one request
  serves every row with that path, and the object-URL cache is bounded. A
  picture that cannot be made falls back to the kind glyph, so the row never
  becomes a hole.

### Changed

- Results: image hits are a gallery of 4:3 tiles, each picture contained so
  the part that matched is never cropped, the strongest carrying a Best match
  chip and the selection ring drawn outside the frame. Documents keep a dense
  row — 44 px lead tile with the kind glyph, name, folder, arm chips and
  a two-line snippet with accent match runs. The preview paints the cached
  tile first and then swaps in the full file, so the pane is a picture from
  the first frame. The rail is 64 px and icon-only at every width; the result
  list is one tab stop with a roving tabindex and `aria-activedescendant`;
  empty states name their cause and offer the next action. Selection reads as
  a background wash and an accent file name, with no coloured edge.
- The website is a proof-first page: every claim carries a measurement or says
  it does not exist yet. A demo section holds a captioned placeholder at the
  exact path the real recording will take, the hero's result grid is an
  interactive illustration labelled as one, and the measured block keeps the
  50k target that was missed beside the ones that were met.

- The window was rebuilt around one Apple-neutral system: a `#F5F5F7` /
  `#1D1D1F` canvas and surface, system-grey text ramps, and one blue accent
  (`#0071E3` light, `#0A84FF` dark) that marks selection, matches, the
  primary action, focus and live state, and nothing else. Every page shares a
  single 720 px column. The search bar is a 52 px field above one status row
  — count and latency at left, segmented filters at right, wrapping instead
  of squeezing. Results are borderless 10 px rows with 44 px lead tiles, and
  Activity and Settings are grouped macOS-Settings sheets instead of a card
  grid. The preview is a third column above 1040 px and a full overlay below
  it, so the list never compresses. The mark is four rounded tiles in a 2×2
  mosaic, three ink and one accent, on a `#1D1D1F` plate. Numbers, times and
  paths are sans with tabular numerals; mono is reserved for the watcher log
  and inline code. Scrollbars are quiet (thin, hairline thumb), `::selection`
  gets the accent wash, and the dark theme keeps the same structure with a
  lifted accent.
- The search readout moved out of the input — where it fought the query for
  the line — into a quiet status line under the bar: results, total wall
  time, engine time, arms, in sans with tabular numerals so the list never
  jumps.
- Result rows carry one file-kind glyph each (image, PDF, doc, text) in the
  search icon's stroke, so forty rows are scanned by shape; every path,
  identifier and number in Activity and Settings uses tabular numerals.
- Arrow keys now work wherever focus is on the search view — from the input,
  from the list, from nowhere — instead of ignoring the input's focus; one
  keydown handler owns the view. Esc walks back: preview, then query, and
  any other view returns to search. Clearing the query bumps the search
  sequence, so a still-in-flight answer cannot render ghost results after
  Esc; identical in-flight searches are deduplicated (the window's half of
  QA round 6's D11 — the engine call itself cannot be aborted from here).
- A search preview no longer stays open after switching views; the pane
  belongs to the view that asked for it.
- Every hover rule sits behind a hover-capable-pointer check, so a touch
  device cannot stick its first tap in a hover state.
- `tessera index` reports indexed / unchanged / moved / skipped / failed /
  removed counts.
- `tessera watch` parks on the nearest timer it keeps — a rescan, the power
  poll, a retry — capped at one second, instead of waking ten times a second on
  a fixed 100 ms tick. A delivered event still wakes it immediately, so a save
  is read as soon as notify delivers it.
- A coordinator store error no longer ends the run: it is reported, a rescan is
  owed, and the call is retried on a growing backoff, so a transient lock
  (another `tessera index`, a WAL checkpoint) does not kill a watcher meant to
  run for days. Twenty consecutive failures still stop it, because that is not
  transient.
- The `tessera watch` stop summary prints unchanged files, walk errors, files
  that could not be recorded, failed index updates and files waiting for their
  retry, so a run that did less than it looks like cannot end on a clean line.

### Removed

- The Activity view. The rail is now Search and Settings only, and `Ctrl 2`
  opens Settings. The index facts and watcher log went with it; the pause
  control, failure list and skip breakdown were the only things living there
  that Settings did not already show, and the app is smaller without a second
  diagnostics page. The watcher still runs and still reports through the toast.

### Fixed

- The first-run card no longer paints over the home state. Its author
  `display: flex` beat the user agent's `[hidden]` rule, so the panel stayed
  on screen after setup; an explicit `[hidden]` rule withdraws it now.
- Text on tinted fills clears WCAG AA again: filter counts, keyboard hints
  and home counts moved off `faint` onto `muted`, and accent text on tinted
  and raised fills uses a dedicated `accent-text` token, because the old
  pairs sat at 3.5–4.4:1. The `prefers-contrast: more` query no longer forces
  light-theme greys into the dark theme.
- Binary IPC now works under the app's content security policy. The policy
  had no `connect-src`, so the web view blocked Tauri's custom-protocol fetch
  and silently fell back to postMessage, where raw response bytes arrived
  mangled. Every text command still worked, which is why it surfaced only as a
  broken preview image and empty thumbnail tiles; `connect-src 'self' ipc:
  http://ipc.localhost` restores the fast channel. Verified in the real
  window.
- Uninstalling the app no longer threatens the index and models. The silent-
  install test found that the NSIS installer's per-user default installs to
  `%LOCALAPPDATA%\Tessera` — exactly the engine's data dir — so the
  uninstaller's wholesale removal of the install folder would have deleted
  the index and 1.3 GB of models with the app. The data home is now
  `%LOCALAPPDATA%\TesseraData` (`TESSERA_DATA_DIR` overrides it), and a
  one-time rename-based migration moves an existing index, its sidecars and
  the models on first use — leaving the installer's own files alone, and
  falling back to the old location with a spoken reason if the index is
  locked by a running app. Verified end to end on this machine: migrate,
  uninstall (old folder gone, data intact), reinstall.
- The bundle identifier was `dev.tessera.app`, which the bundler warns ends
  with `.app` — a conflict with the macOS bundle extension. It is now
  `io.github.rishabhx29.tessera`, changed safely before any release shipped.
- A sustained store outage no longer burns a core while the watcher waits it
  out. The retry after a failed coordinator call slept for the *nearest timer*,
  which the loop reports as zero once a timer has come due (the 30 s power poll,
  the 60 s rescan) — and a zero wait is an immediate return, so every backoff
  longer than the tick spun at millions of passes a second for the rest of it.
  Measured with a table renamed away under a live watcher: 170.8 s of CPU over
  the first 371 s before, 0.17 s of CPU in the next six minutes after, on the
  same 1/2/4/…/60 s backoff. The wait is now the rest of the backoff capped by
  the one-second shutdown tick, and a test asserts the loop never asks the event
  feed for a zero wait while a retry deadline is still in the future.
- An ONNX Runtime that will not start now names the runtime it loaded and the
  fix. A build whose pinned 1.23 `onnxruntime.dll` is not beside the executable
  binds to the older copy Windows keeps in `System32`, which does not answer the
  pinned API level, and `ort` reported it as a bare panic — "Failed to initialize
  ORT API" — with no version and no file. The refusal now reports the loaded
  version and points at the fallback.
- ONNX bindings are pinned to API level 23, the level of the runtime this build
  links against. `ort`'s default feature set asks for API 31, and a 1.23 runtime
  refuses: *"The requested API version [31] is not available, only API versions
  [1, 23] are supported in this build"* — so every ONNX call failed, every time,
  on an otherwise correct install.
- A failed file's recorded reason now carries the whole cause chain. It was
  written with `to_string()`, which prints only the outermost `anyhow` context,
  so a real decode failure was recorded as `decoding <path>` and the actual
  cause — the HRESULT, the malformed header — was thrown away. The reason is
  the only diagnostic the user has (SECURITY.md: skips are recorded, never
  swallowed), so the cause now reaches it.
- A full-page screenshot taller than the recogniser's limit is now read band by
  band instead of failing. `Windows.Media.Ocr` refused a real 1440×21,142 capture
  with *"Image dimensions are too large! Check MaxImageDimension"*, which put a
  perfectly readable screenshot in the failed column with no text and no image
  description. The adapter now splits anything over `OcrEngine::MaxImageDimension`
  into horizontal bands, cutting at the quietest row in a half-band window so a
  line is never severed, and recognises each band through the same serialised
  call. Verified on the file that failed, which now yields its text; a test
  pastes the OCR fixture into the bottom band of an over-limit canvas so a
  reader that only sees the first band cannot pass.
