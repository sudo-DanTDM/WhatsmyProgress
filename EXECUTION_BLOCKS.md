# EduCore · First Bell execution checklist

**Next up — B02 visual check.** The shared style is implemented and the automated checks passed. The browser declined access to the local preview. Only the rendered narrow and wide review remains for B02. B03 has not started.

[Design specification](IMPLEMENTATION_PLAN.md) · [Visual review](output/pdf/EduCore-First-Bell.pdf) · [Acceptance tests](IMPLEMENTATION_PLAN.md#8-acceptance-tests)

Use one block per run by default. Each row ends with a check and a saved handoff. Keep the existing routes working while individual pages change. The first three milestones can stand on their own if the next run has to wait.

## Usage and recovery

1. **Before starting**, read the current five-hour and weekly Codex limits. Record both remaining percentages and reset times. The limits are shared across the account. A percentage cannot predict a fixed number of tasks.
2. **Protect the finish.** Use a suggested reserve of 15 percentage points in each window for fixes, verification and handoff. Adjust this planning buffer after the first few runs. Avoid starting another block if either window is at the reserve or a comparable block would use the space above it. If no comparable run exists, start with the smallest testable part.
3. **Check halfway** through larger changes, especially B11–B14. Save the current state before lengthy renders. If headroom is low, stop expanding scope, finish the smallest working change and record remaining work. No checkpoint can guarantee against an interruption.
4. **At the end**, record the observed change for each window. Compare like tasks only. If the usage window reset during a run, record that instead of subtracting the percentages. Other account activity can also affect the difference. Never purchase credits or use a paid fallback as part of this plan.
5. **On resume**, inspect the current files and the latest handoff before editing. If an interruption left a partial block, verify or repair that block first. Preserve the original edits in `client/src/index.css` and `client/src/pages/LandingPage.tsx`. Keep the backup private and untouched.

## Milestone 1 · A complete classroom demonstration

| Done | Block | Scope | Stop when |
|---|---|---|---|
| [x] | B01 · Baseline | Check the backup manifest and working changes. Run the existing build and server tests. Record baseline results, available test accounts or fixtures and any blockers. No redesign edits. | [Baseline results](#b01-baseline-results) verified on 15 December 2026. |
| [ ] | B02 · Shared style | [Implemented and tested offline](#b02-shared-style-results). Scoped colours, type, arch mark, form controls, focus and motion preferences. | Inspect narrow and wide screens for usable fields, buttons, focus and error states. All seven routes mounted in component tests. |
| [ ] | B03 · Entrance | Build the responsive courtyard from the approved still. Add the headline, sign-in and keyboard-accessible sample chapters. Add a short light-path effect with a motion-off setting. | Sign-in works immediately with motion on or off. At 390 and 1440 px the headline and controls remain legible. |
| [ ] | B04 · Sign-in and shell | Build the hall layout and shared navigation. Retain the demo prefills, session handling, role redirects, external attendance link and sign out. | Test invalid login, correct role routing and sign out using isolated accounts or test fixtures. |
| [ ] | B05 · Teacher register | Restyle class, date, roster, counts, bulk reset and sticky save. Separate default Present, unsaved, saving, saved and failure states. | Mark two absent and one late from 30 synthetic students. Retry a failed save, reload and confirm 27 present, two absent and one late. |

**Pause after B05.** Show the working entrance, sign-in and attendance journey on phone and desktop. The entrance uses the poster at this point. Real-time 3D remains scheduled below.

## Milestone 2 · Every portal route

| Done | Block | Scope | Stop when |
|---|---|---|---|
| [ ] | B06 · Families | Applications, student profiles, optional uploads, flagged corrections and resubmission. | A failed upload preserves the form. Only flagged fields change and the returned reference is visible. |
| [ ] | B07 · Admissions | School queue, filters, review, correction notes and explicit class approval. | A synthetic application moves through request, family correction, resubmission and approval exactly once. |
| [ ] | B08 · School operations | Student directory, transfers, class creation and teacher assignment. | Same-class transfer is blocked, a valid transfer updates the directory and replacing a teacher requires a deliberate choice. |
| [ ] | B09 · Integrations | School API key screen and the separate Rollcall roster. Use disposable fixtures for all key handling. | Test one-time display, copy fallback, empty results and roster membership after transfer. Failed requests clear stale records. |
| [ ] | B10 · Platform | School directory, counts, registration, administrators and suspension confirmation. | Test cancellation, suspension and reactivation with synthetic schools. Counts change only after confirmation from the service. |

**Pause after B10.** All seven routes should work with the poster fallback. Run the full enrolment-to-roster journey before starting the graphics work. Resolve a failing workflow before adding effects.

## Milestone 3 · Real-time campus and camera

| Done | Block | Scope | Stop when |
|---|---|---|---|
| [ ] | B11 · 3D feasibility | Verify modelling tools and target device. Model a simple arch and steps, export a GLB and load it in a development-only scene. | A real camera move shows depth. Save the source, export, size and initial frame timings. If the test fails, retain the poster and record the cause. |
| [ ] | B12 · Campus asset | Build the tower, wings, entry, paving and trees. Add materials, baked light and shadow. Export an optimised scene. | Compare the courtyard and overhead views with the storyboard. Record triangles, draw calls and download size. Keep the model source separate from browser assets. |
| [ ] | B13 · Camera and navigation | Load the scene only on the home route. Add the 28 mm approach, optional 40 mm overhead view, chapter focus and sign-in transition. | Navigation never waits for rendering. Direct dashboard and login visits download no scene. Leaving the home page stops the renderer. |
| [ ] | B14 · Effects and fallback | Add the luminous path, reflection, restrained bloom and petals. Add adaptive quality, an idle stop and recovery on graphics failure. | Record a device comparison. Target 60 fps on the demo laptop and 3 MB optional download. Verify the still under reduced motion, slow rendering and context loss. |

**Pause after B14.** Compare the enhanced and still versions. Keep the still as default on devices that miss the performance targets.

## Milestone 4 · Presentation and release checks

| Done | Block | Scope | Stop when |
|---|---|---|---|
| [ ] | B15 · Whole-site checks | Check seven routes, keyboard, focus, contrast, zoom, loading, errors, phone layouts and role boundaries. Repeat the build and server tests. | Log each pass, failure or untested case with evidence. Separate any substantial fixes into named follow-up blocks. |
| [ ] | B16 · Design Thinking evidence | Compare baseline and redesigned tasks, prepare screenshots, a walkthrough and recovery instructions. | Record observed task results separately from proposed targets. If participants are unavailable, leave the study explicitly pending. No deployment in this block. |

## How to run and resume

For a client change, run `npm --prefix client run build` and exercise the affected workflow. At baseline and final verification run `npm run build` and `npm --prefix server test` from the project root. Use isolated data for writes. Never record credentials, keys or student details in this file.

At the beginning of a block, update **Next up** and add a handoff entry. Update the entry after the smallest working change and again before stopping. Mark a row complete only when the stated check passes. If a block is too large, split it into two named sub-blocks with separate checks.

| Block and state | Files changed or saved checkpoint | Checks and evidence | Five-hour / weekly remaining before and after | Next exact action |
|---|---|---|---|---|
| Planning complete | Original files in `backup/original/` | 61 source and configuration files verified by SHA-256 | Read fresh limits at start | B01 · Check the baseline without changing the site |
| B01 complete · 15 Dec 2026 | `main` at `cec850d` plus two pre-existing edits | 61 files matched before and after. Both builds and all 6 tests passed. | Five-hour 70% → 66% · Weekly 93% → 93%. Resets 15 Dec 18:36 and 20 Dec 00:39 IST respectively. | B02 · Check limits, then add scoped design tokens and shared controls |
| B02 implemented · 15 Dec 2026 | [Foundation](client/src/styles/foundation.css), [arch mark](client/public/educore.svg), [motion preference](client/src/components/MotionToggle.tsx) and client integration | Build, 7 route mounts, 4 CSS breakpoints, 8 contrast checks and backup verification passed. Browser review pending. | Five-hour 65% → 36% · Weekly 92% → 88%. Resets 15 Dec 18:36 and 20 Dec 00:39 IST respectively. | Complete only the narrow and wide visual check before marking B02 done. |

### B01 baseline results

- **Recovery.** Verified the entire SHA-256 manifest against both the backup and working files before and after the build. It covers 59 tracked files and two private environment files. The existing changes in `client/src/index.css` and `client/src/pages/LandingPage.tsx` remain intact. No staged changes. Only this checklist and generated build/test outputs were updated during B01.
- **Build.** `npm run build` exited 0 with Node 24.15.0 and npm 11.15.0. Both TypeScript builds passed. Vite 5.4.21 transformed 1,606 modules and reported the following client sizes.

| Output | Built size | Gzip |
|---|---:|---:|
| HTML | 1.02 kB | 0.51 kB |
| CSS | 109.71 kB | 21.41 kB |
| JavaScript | 487.61 kB | 122.27 kB |

- **Server tests.** `npm --prefix server test` exited 0. Vitest 2.1.9 passed all six tests in one suite using mocked Firebase. Coverage includes access restrictions and the enrolment, correction, approval, transfer, attendance and roster journey.
- **Fixtures.** The seed and sign-in screen define five demo accounts across four roles, including two teachers for 6A and 6B. The API tests model active and suspended schools and a single student journey. No seeding, live account sign-in or browser testing was performed. B05 will need an isolated 30-student roster and simulated save failures.
- **Blockers and usage.** No blocker for B02. The shared account meter fell four percentage points in the five-hour window and showed no weekly change at the displayed precision. These readings cannot isolate this run from other account activity.

### B02 shared style results

- **Changes.** The shared layer uses the First Bell palette, local system fonts, a four-pane arch logo and favicon, larger controls, focus rings, error and status colours, and reduced-motion support. The landing page retains its existing design until B03. A user motion choice persists locally and the system's reduced-motion setting takes priority.
- **Build.** `npm --prefix client run build` and `git diff --check` passed. Gzip sizes were 0.41 kB HTML, 22.15 kB CSS and 122.95 kB JavaScript. All 61 original backup hashes still match. No backend, package manifest or lockfile changes.
- **Offline tests.** Temporary jsdom tests with synthetic accounts mounted all seven routes and checked the signed-out redirect, login focus, password reveal, failed login and retry availability, roster error, motion toggle, saved preference and system override. Compiled CSS rules passed checks for 320, 390, 768 and 1440 px. Eight colour contrast pairs passed, including 7.09 to 1 for focus on white and 5.80 to 1 for error text on its background.
- **Remaining check.** Browser permission was declined for the temporary local preview, which was then stopped. With preview access, inspect the home header, login and Rollcall at 390 and 1440 px. Tab through controls, check visible focus, toggle motion and verify wrapping and retry using a simulated error. Verify that controls stay reachable and nothing overlaps. The offline checks do not measure rendered geometry. No live accounts were used.

**Suggested resume instruction**

> Read EXECUTION_BLOCKS.md and its latest handoff. Finish the first incomplete block only, verify it, update the handoff and stop.
