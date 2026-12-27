# EduCore · First Bell
## Front-end implementation plan for design review

**15 December 2026 · Proposal only** · [Visual review with seven screen concepts](output/pdf/EduCore-First-Bell.pdf) · [Concept images and prompts](output/pdf/art/Prompts.md)

**[Open the execution checklist](EXECUTION_BLOCKS.md)** for the block order, usage checks, stopping points and restart notes. The first reviewable milestone covers the entrance, sign-in and a working teacher register.

**Recommendation.** Keep the EduCore name. Turn the existing campus clock tower into the recognisable entrance to the product. At dawn a line of light crosses the courtyard, climbs the steps and continues through the school hall. After sign-in it becomes a small marker beside the action that needs attention. A teacher lands directly on the register. A family sees what to correct. A school administrator sees which applications need a decision.

**What to review first.** Compare the public opening and the teacher register in the PDF. Approve the visual direction, the split between cinematic and task-focused motion, and the first prototype scope before implementation. All screen content in the proposal is illustrative. No site code, data or authentication behaviour has changed.

## 1. Define the problem and test the idea

The design question is whether a visitor can recognise EduCore after five seconds and a returning user can finish work without sitting through a presentation. The teacher's feedback is the starting signal. These hypotheses still need testing with people who do the work.

| Evidence in the current client | Proposed change | How to tell if it helped |
|---|---|---|
| The home page layers a canvas wave, floating cards, a gauge, feature rail and a second set of feature cards. Sample messages and schedules have no matching route. | One campus view with a visible sign-in button. Follow it with an optional, clearly labelled example using real supported workflows. | Ask for the purpose and first click after a five-second exposure. |
| The home page, CSS login artwork and utility-heavy workspaces present different visual identities. A campus asset already exists. | Repeat one arch shape, one line, one restrained palette and one shared shell from entrance to task. | Hide the wordmark on three stills and ask participants which screens belong together. |
| A fresh register fills every missing entry with Present. Both an empty draft and a saved all-present sheet can look complete. | Show a persistent draft or saved label tied to the selected class and date. Keep the save control in reach. | Ask the teacher whether changes are saved before and after one successful request. |
| Family corrections span a long form and a modal. School staff switch among queues, lists and several forms. | Give each role a distinct first action. Anchor decisions to the student, class or school affected. | Record the first wrong click, recovery and critical mistakes during the same tasks in both versions. |

**Scope.** Preserve the seven routes in [App.tsx](client/src/App.tsx), four roles in [contract.ts](client/src/types/contract.ts), Firebase sign-in, storage and existing server operations. Students have records in this project. A separate student account, messaging, timetable, analytics history, self-registration and new backend operations fall outside the proposed redesign.

**References.** Use [Yogi Suria](https://ysuriadesign.co/) for the idea of chapters linked by a thread, [Ethiack](https://ethiack.com/) for explaining a system through ordered actions and [Griflan Labs](https://labs.griflan.com/) for an optional bird’s-eye world with a parallel list. Keep native navigation, sound off and an immediate sign-in link. These interpretations draw on the published page content. The lens settings, timing, effects and images below are original proposals. Live animation playback was not verified.

## 2. Art direction and interaction rules

**First view.** Place the tower on the right, the doorway at 70% of the width and the headline in the left two-fifths. Retain a navy shadow behind all text in every frame. Use “The school day starts here.” with a direct “Sign in” button and a quieter “Explore the school” link. On a phone, the clock and arch occupy the top crop, with text on a solid navy base and an immediately available sign-in link. Check the crop at short as well as tall heights.

**Visual grammar.** Refine the four-pane EduCore mark into a window with a rounded arch. Repeat the campus as a small line drawing in the desktop header. Use a terracotta underline to mark the active section on light surfaces. Hide the drawing before it crowds the school name or account controls. Reserve photographic depth for public views. Tables sit on opaque, even surfaces with row rules. Never place a name or form label across a moving image.

| Token | Colour | Use |
|---|---|---|
| Midnight | `#0B1930` | Navigation, filled primary buttons and body text. 16.40 to 1 on limestone. |
| Limestone / paper | `#F9F7F2` / `#FFFFFF` | Workspace canvas and writing surfaces respectively. |
| Persimmon | `#FF8156` | Light path and primary action on dark backgrounds. Use midnight text, 7.13 to 1. |
| Terracotta | `#944126` | Accent copy on limestone, 6.45 to 1. Pair active colour with an underline or weight change. |
| Slate / field edge | `#526075` / `#798395` | Secondary text on limestone, 5.96 to 1. The stronger field edge reaches 3.82 to 1 on white. |
| Focus | `#1852BB` | 3 px outline on white with 3 px offset. Use a white outer ring on navy. |
| Present / approved | `#215646` on `#E4F4ED` | Check icon and exact label. |
| Late / action due | `#894611` on `#FFEFD0` | Clock or attention icon and exact label. |
| Absent / blocked | `#A63042` on `#FFE9EC` | Distinct icon and exact label. Keep destructive actions separate. |

The ratios are calculated for flat swatches. Check rendered text on actual imagery and every hover, focus, pressed, disabled and error state independently. Orange on limestone is only 2.30 to 1. Use it decoratively there.

- **Type.** Use Segoe UI with system sans fallbacks for controls, Georgia italic for one short display phrase and system monospace for identifiers. Retire the five-family request in `client/index.html` after confirming usage. Try a 48–104 px fluid hero, 30–44 px workspace title, 20–24 px section title, 16/24 px forms, 14/20 px desktop rows. Use tabular digits for dates and totals.
- **Layout.** Start with 12 columns, 24 px gaps and a 1320 px content limit at 1120 px and up. At 768–1119 px use eight columns, collapse side inspectors into dialogs and keep primary controls visible. Below 768 px use four columns with 16 px gutters and single-column forms. Support 320 px without page-level horizontal scroll. Control spacing follows a 4/8/12/16/24/32/48/64 px scale. Start with 10 px control and 16 px panel radii.
- **Navigation.** Keep the brand, school, account, role, Rollcall link and sign out in one shared top bar. Only multi-section roles need a second navigation row. At narrow widths move account utilities into a labelled menu. Use two visible family tabs and a compact school section selector. Preserve native Back, focus and scroll position when closing details.
- **Microinteractions.** Controls respond in 120 ms. A selected tab underline settles in 180 ms. A detail panel fades and moves 8 px over 220 ms. Use `cubic-bezier(.2,.8,.2,1)` on entry and a quicker exit. After acknowledgement, draw a check once with the saved time. Never delay navigation, count up fabricated numbers or shake an error field.

## 3. Camera, lighting and effects

The two [courtyard](output/pdf/art/first-bell.png) and [hall](output/pdf/art/hall.png) stills establish the look. The [existing campus model image](client/src/campus-model.webp) is a bitmap. Budget for actual modelling, materials and lighting to achieve a camera move with true depth.

| Cue | Camera and composition | Trigger and interaction |
|---|---|---|
| Arrival | Full-frame equivalent 28 mm lens, 1.55 m eye height, corrected verticals, level horizon. A 0.65 m push over 1.6 s, with a soft stop. | Deliver a still and functional HTML first. If enhanced mode is ready while the entrance is still visible, let the light follow the curve to the door once. Skip late starts. |
| Campus overview | On explicit exploration, cut on the lit arch to a 40 mm elevated view at 32° downward pitch. Ease through a 12° horizontal arc over 1.2 s, then hold. | Show a matching list for Admissions, Class placement and Attendance. Each button moves focus to an example, with a short 300 ms highlight on the relevant wing. |
| Sign-in | Match the doorway to a centred, 28 mm corridor composition. Use a 180 ms crossfade if both frames are ready. | Route immediately. The login form stays still throughout. Direct visits to `/login` load the hall image only. |
| Workspace | A line under the selected section and a quiet arch motif replace the moving scene. | Stop rendering and dispose of the public scene. No moving camera or particles behind data. |

**Production approach**

1. Block out the tower, arch, stairs, classroom wing, entrance floor and tree silhouettes at metre scale in Blender. Match the poster from two lenses before detailing. Check phone-safe crop, negative space and silhouette with greyscale renders. Export the hall as a still.
2. Bake indirect light and contact shadows. Use a cool sky, low warm sun, bronze highlights, brushed stone and a roughness mask on wet paving. Use a baked reflection for the windows. Animate one emissive spline with a tapered head and a softer reflected pass on the ground. Place at most 12 instanced petals in the opening. Limit bloom to emissive surfaces, keep text outside the canvas and avoid continuous dust or flashing.
3. Export a simplified GLB with named camera targets and grouped materials. Try a 90k visible triangle and 60 draw-call ceiling, 1K textures by default, 2K only on the focal arch if testing justifies it. Use mesh compression and GPU-ready textures only if decoder cost is included in the budget.
4. Lazy-load a single Three.js scene behind `LandingPage`. Keep the scroll position native and selection in React. Animate camera transforms in a render loop only during a shot. Cap fine-pointer parallax at 1° while a shot is active and ignore touch movement. Cancel frames, listeners and GPU resources on exit, visibility loss or context failure. Resume from a still after interruption. Keep scene controls in semantic HTML.
5. When the scene is unavailable, preserve the exact headline, list, previews and actions over responsive posters. Motion off, reduced motion, data saving or a narrow touch device starts in still mode. A system motion preference wins. No mandatory loader, sound, scroll locking or WebGPU dependency.

## 4. Page-by-page specification

### Public home · `/` · LandingPage

Keep the headline and sign-in action available while assets load. Follow the opening with one optional sequence labelled “Sample school”. A fictional applicant receives a reference, a school administrator assigns a class, then a teacher sees the student on the register. Selecting a step updates both the visual and a short text example. Finish with “Sign in” and a simple footer. Replace the existing duplicate feature grids, sample gauge and decorative arrows. Sign-in remains a single navigation from any chapter.

### Access · `/login` · LoginPage

Pair a full-height corridor on the left with a 400–440 px form on the right. Put the form first on mobile. Keep home and external attendance links, labelled email and password fields, show/hide with an accessible name, password-manager support, session check, busy state and inline retry. Avoid announcing the same failure via both toast and inline alert. Resolve the destination from the authenticated profile. Retain all five demo prefills in a separate project-demo configuration. Selecting a demo never submits. Keep demo material out of a real deployment bundle.

### Teacher · `/teacher` · TeacherPortal

1. Open on the assigned class and local date. Use compact selectors, Refresh and a clear indication of whether a saved sheet exists. Separate no assignments, empty class and network failure.
2. Put Present, Absent and Late counts above a stable alphabetical roster. Echo the counts with a slim segmented line showing the proportion of each status. Show name and admission number beside an accessible, labelled three-option group. Highlight changes without resorting the list. On mobile stack full-word controls beneath each name. Keep a sticky summary and Save above the safe area.
3. Distinguish “New register · defaults to Present”, “Unsaved changes”, “Saving”, “Saved at …” from `updatedAt` and “Couldn’t save · Retry”. Show “Mark all present” as a secondary reset. Confirm before clearing exceptions or switching context with unsaved work.
4. Preserve the current latest-request and selected class/date guards. Save the entire matching roster once. Keep edits on failure. The API returns current active students even for past dates. Compare record IDs with the saved sheet and recheck before overwriting discrepancies. If past membership differs, explain why saving is blocked and retain edits for review. Historical membership and atomic conflict checks need separate server work.

### Families · `/portal` · ParentPortal

- Lead with the outstanding correction, the student's name, school note, reference and “Review requested changes”. Otherwise lead with recent status or a useful empty state and “New application”. Keep Applications and Students directly visible. Display only known state and timestamps.
- Group a new application into Student, Guardian and Review steps. Include first and last name, date of birth, gender, requested grade, optional previous school, guardian name, phone, address and optional supporting document. Keep current inputs when stepping back. Reuse the original payload, validate near each field and focus the first problem.
- Indicate that upload begins on selection. Show filename, working, replacement, failure and retry. Block submit during transfer and never invent a progress percentage. Keep corrections limited to flagged fields including a replacement document only when requested. Show the returned reference and new state after submission. Do not store drafts with student data in local storage.
- In Students, show admission number, current class and status first. Put existing profile details behind a readable disclosure. Handle multiple siblings and a family with no admitted students.

### School administration · `/school-admin` · SchoolMgmtPortal

| Section | Desktop and mobile behaviour | Critical decision |
|---|---|---|
| Admissions | Filter by all five statuses or All. Keep the list in place next to a review surface on wide screens. Use a full-screen dialog on mobile. Show reference, grade, document, flagged fields and notes. | Submitted and Resubmitted allow decisions. A correction needs at least one field and a note. Approval requires a deliberate class selection, then a named confirmation. Return the admission number and refresh the queue and student list. Rejected is display/filter only. |
| Students | Class filter, directory, profile details and Transfer. Show the student's current class beside the destination. | Only active students can move to a different class in the same school. Explain why transfer is unavailable if no destination exists. Refresh current results and preserve filters. |
| Classes & teachers | Show assigned and unassigned classes with grade and section. Keep class creation with optional teacher, teacher creation with class selection and their lists. | Derive the current teacher from the class. Warn before replacing an assignment and name the affected classes. Clear credentials after success. |
| API keys | Separate integration setup from student records. Prompt for app name and explain one-time display before generation. | Show a copy action with manual selection on failure. Clear the raw value when dismissed. Never promise retrieval, listing or revocation. |

### Platform administration · `/ultra-admin` · UltraAdminPanel

Make the school directory primary. Derive total, active and suspended counts from the returned list. Add a local name/code filter that distinguishes filtered matches from totals. Use a separate registration panel for name, code, contact email and address. Keep school selection visible while listing or adding administrators. Separate suspend/reactivate from routine actions. Confirm using the school's name and the impact on user and external roster access. Update counts on acknowledgement only. Guard against stale responses if the selected school changes.

### External roster · `/external-attendance` · ExternalAppPage

Retain the Rollcall identity with an “EduCore portal” return link. Place a compact connection form alongside the results. On phones stack settings above results and offer a jump to the loaded list. Mask the key and submit it only via the existing header. Keep demo shortcuts in the demo build. Show no connection, loading, empty, failure and success separately. On success show class, student count, last sync, names and admission numbers. Clear stale results on a changed connection or failed request. This tool only reads the roster.

## 5. Implementation sequence and ownership

The six phases below group the work for estimation. Follow the [execution checklist](EXECUTION_BLOCKS.md) for the build order. It splits the entrance into an immediate poster-based version and a separate 3D pass, so modelling can pause without interrupting school workflows.

Estimated **22–32 person-days** for one experienced designer/developer with 3D skills and existing service access. This is an effort estimate with review time excluded. Validate the scene estimate after a grey model and a device benchmark. If time is short, keep the approved posters and prioritise every functional page before adding real-time effects.

| Phase | Effort | Work and dependency | Exit evidence |
|---|---|---|---|
| 1 · Baseline and prototype | 2–3 days | Capture the current seven routes on isolated data. Test the baseline tasks. Prototype home, login and one teacher save at 390 and 1440 px. | Review the first impression and one complete attendance task before extending the style. |
| 2 · Shared system | 3–4 days | After direction review, build the tokens, shared shell, navigation, fields, statuses, dialogs, focus and motion preference. | Keyboard walkthrough and responsive state sheet including failure and retry. |
| 3 · School entrance | 5–8 days | Build a poster-first entrance, chapter previews and login. Model, light and benchmark the optional scene separately. | Both still and enhanced routes reach sign-in immediately. Publish a frame-time and asset-size comparison for review. |
| 4 · Daily tasks | 4–6 days | After the shell, migrate teacher and parent views. Reuse the teacher register and application preview for sample home content with synthetic fixtures. | Save and reload attendance, submit a document and recover from a failed correction. |
| 5 · Operations | 5–7 days | Complete school review, directory, transfers, class assignments, keys, platform administration and Rollcall. | Walk one synthetic record from application through transfer and roster refresh. |
| 6 · Validate and refine | 3–4 days | Run accessibility, failure, reduced-motion and performance checks. Repeat the task study and fix critical findings. | Before/after evidence, defect log, accepted release checklist and rollback rehearsal. |

### Code changes after approval

- **Foundation.** In `client/src/index.css` keep the Tailwind entry point. Extract tokens, base controls, shell and page-specific styles into clear layers. Align `tailwind.config.js` and hardcoded utility colours gradually. Remove old selectors only after their consuming pages migrate. Update the document theme colour, typography and title.
- **Shared components.** Retain `Brand`, `PortalShell`, `Navbar`, `StatusBadge`, `Dialog` and `ToastContext`. Add reusable page headers, an error/empty state with a retry slot, a field error, a row action group and a sticky save bar. Preserve dialog focus containment, Escape while idle, return focus and busy locks.
- **Loading.** Split eagerly imported screens in `App.tsx` by route. Keep `AuthContext`, `ProtectedRoute` and `getDashboardRoute` as the authority. Replace `AmbientWaveCanvas` and `SchoolDayArtwork` only after the new poster and fallback states pass. Isolate optional 3D imports from auth, Rollcall and dashboard chunks. Start with CSS and native animations for UI.
- **Data.** Preserve `services/api.ts`, the shared types, Firebase adapters and server contracts. Break large page modules into view components around the existing hooks and handlers. Track loading, empty, error and saved separately. Use synthetic fixtures for the proposal and automated demos. No real private records or access values in screenshots, URLs, logs or analytics.
- **Rollback.** Record the working revision before changes. Make each phase independently reversible. Provide a build option to disable the enhanced scene while retaining posters. For a full rollback restore the last verified client build. [Backup instructions](backup/README.md) cover a local source recovery. The local backup contains private configuration and must stay out of shared materials.

## 6. Performance and accessibility gates

- Treat [Core Web Vitals](https://web.dev/articles/vitals) as field targets at the 75th percentile, separated by phone and desktop. Aim for LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1. Until field data exists, report three cold-load lab runs per profile and a recorded interaction trace as provisional results. Never label a lab score a field measurement.
- Start with a compressed poster budget of 180 KB mobile and 320 KB desktop, 250 KB of initial compressed JavaScript and 3 MB for all optional 3D downloads including the renderer and decoders. Measure the existing bundle before tuning. Prioritise the correct poster size and reserve its aspect ratio. Direct visits to login, dashboards and Rollcall must request zero 3D bytes.
- Target 60 fps on the demonstration laptop. Test with integrated graphics, a mid-range phone, slow network, background tab, lost WebGL context and motion disabled. Cap pixel ratio at 1.5. If mean active frame time exceeds 22 ms for one second, reduce pixel ratio and disable bloom. If it exceeds 33 ms for another second, restore the still. Stop drawing while idle.
- Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) and additionally support [disabling interaction-triggered motion](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html). Offer an obvious motion toggle and honour `prefers-reduced-motion`. Keyboard users can skip to main content and reach each control. Provide meaningful names, heading order, table headers, visible focus, text alternatives to colour and a single live announcement per operation.
- Require at least 4.5 to 1 contrast for ordinary text, 3 to 1 for large text and meaningful UI boundaries. Aim for at least 44 × 44 CSS px touch targets. Verify logical reading order with a screen reader, keyboard-only editing, 200% zoom and reflow at 320 CSS px. Check 320, 390, 768, 1024, 1366 and 1440 px widths, tall and short screens, large names, long errors, software keyboard and the bottom row above sticky controls.

## 7. Demonstrate the design thinking

Recruit a teacher, a parent, a school office user and two fresh observers for a small formative study. Use consenting adults, test accounts and synthetic students. Give each participant relevant tasks on both the baseline and the prototype. Alternate the starting version and vary the sample record to limit practice effects. Record the first click, time, wrong turns, whether help was needed and one verbatim comment. Separate observed outcomes from target values.

| Task prompt | Proposed acceptance target |
|---|---|
| “What is this site for, and where would you start?” | At least four of five identify the school portal and locate sign-in within five seconds. |
| “Two of these 30 students are absent and one arrived late. Finish the register.” | Mark and save in 45 seconds or less from a loaded class. Correct totals of 27, 2 and 1 survive refresh. |
| “The school needs one change. Find it and send it back.” | Within 60 seconds, change only the requested field and explain the new status without a hint. |
| “Review this application and place the student in 6B.” | Correct student and class on the first attempt. No unintended approvals, assignments, suspensions or overwrites. |

Ask where people hesitated and what they expected to happen. Rank findings by consequence, revise any failed critical action, then repeat with fresh participants. A five-person study gives directional evidence. Report participant counts and individual task times. Do not infer population-wide results.

**Classroom walkthrough.** Start with the current problem and one observed baseline difficulty. Show the entrance for ten seconds, switch off motion, sign in and mark an exception. Reload to prove persistence. Show a correction from both sides and the transferred student in Rollcall. Close with paired timings, a real participant quote and a revision driven by that feedback. Use a recorded local demo with synthetic data as a presentation fallback.

## 8. Acceptance tests

### Test setup

- [ ] Run `npm run build` at the repository root and `npm --prefix server test`. Both builds and the existing Firebase-mocked API suite must pass.
- [ ] Add Playwright coverage for the client using synthetic records, a test-only Firebase adapter and intercepted API responses. Exercise delayed, failed, empty and successful responses. Run the full enrolment-to-roster flow against an isolated test environment before release.

### Public pages and access

- [ ] Open `/` with WebGL disabled, then with reduced motion enabled. The headline, navigation and sign-in action remain available immediately. Keyboard and touch users can reach every destination without manipulating the scene.
- [ ] On `/login`, toggle password visibility and try each demo option. Selection fills the form without submitting it. Failed sign-in leaves the form usable and shows an accessible error. A suspended school receives a clear access message.
- [ ] Open every protected route while signed out, then with the wrong role. Expect sign-in or the assigned dashboard respectively, without a flash of restricted content. Sign out and use Back. Protected records remain inaccessible.

### Family and school workflows

- [ ] On `/portal`, submit an application without a previous school or document. Verify a single reference appears. Repeat with a document, interrupt the upload and retry. Submission stays disabled during upload and entered fields survive failure.
- [ ] On `/school-admin`, filter the admissions queue. Only submitted or resubmitted applications allow decisions. Block correction requests without both a flagged field and notes. On the family side, verify the notes and allow edits only to flagged fields. Resubmit and verify the updated queue status.
- [ ] Approve into an explicitly selected class. Confirm one student record and admission number appear in the directory and family view. Transfer an active student to a different class in the same school. Prevent same-class transfers and explain when no destination exists.
- [ ] Create a class and assign a new teacher. Selecting an occupied class must explain who would lose access and allow cancellation. Generate an integration key and check the one-time display and copy failure fallback. Reloading must clear the displayed value.

### Attendance and platform controls

- [ ] On `/teacher`, change class and date rapidly. Only the latest matching register can be saved. Show default Present marks as unsaved. Mark one absence and one late arrival, check totals, then cancel a bulk reset. Failed saves retain edits. After a successful save, reload and compare all marks.
- [ ] Test a past date after a class transfer. The register uses the current active roster. Flag discrepancies with the saved sheet before replacing it. Warn before discarding edits on refresh or class and date changes.
- [ ] On `/external-attendance`, refresh the roster after transfer. Verify membership, class and sync time. Invalid or cross-school requests must clear previous results. An empty roster is distinct from an error.
- [ ] On `/ultra-admin`, register a school, try a duplicate code and add an administrator. Cancel suspension and verify unchanged counts. Confirm suspension and check that school users and roster integrations lose access on their next requests. Reactivate and verify access returns.

### Interaction checks

- [ ] Repeat core tasks at phone and desktop widths using keyboard and touch. Verify visible focus, readable errors and reachable save actions. Each idle dialog traps focus, closes with Escape and restores focus to its trigger.
