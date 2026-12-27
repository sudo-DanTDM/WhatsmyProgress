# EduCore redesign: "One school day"

Implementation plan, 27 December 2026. **Built on the branch `redesign/one-school-day`, then changed at your request from the light campus to a realistic night design for the opening page, sign-in and dashboards.** It replaces the visual direction in `IMPLEMENTATION_PLAN.md` (First Bell). Two changes from the plan: the scroll timeline is written directly instead of using GSAP, so less code ships, and demo sign-ins appear only in local development unless `VITE_SHOW_DEMO=true` is set at build time.

## 1. The idea

EduCore already has a campus with a clock tower. The new opening page builds that campus in real 3D, out of glass and white porcelain in bright daylight. **Your scroll moves the clock.** The page starts at 7:30 in the morning and ends at 3:30 in the afternoon. The sun crosses the sky, shadows turn, and the building opens to show what EduCore does at that point in the day.

The scene stays fixed behind the page and scrolling drives every movement. Scroll back up and the day runs backwards. It is bright from start to finish, with no dark sections.

After sign-in the same glass, colours and depth carry into the dashboards. There the 3D becomes something you use: a teacher marks attendance on a 3D classroom, and a school admin places students into floors of a building.

### What stays the same

- All seven routes, four user roles, Firebase sign-in, file upload and every API call.
- The server code. This is a `client/` redesign only.
- The EduCore name.

## 2. Look and feel

| Colour | Hex | Use |
|---|---|---|
| Morning sky | `#EAF3FC` | Page background. Shifts slightly warmer through the day. |
| Porcelain | `#FFFFFF` | Working surfaces, tables, forms |
| Deep ink | `#17205C` | Text (13.4:1 on sky) |
| Slate | `#4A5685` | Secondary text (6.3:1 on sky) |
| Ultramarine | `#2F3FE0` | Buttons, links, active states (white text 7.2:1) |
| Blossom | `#FF6F6B` | Campus trees, front steps, highlights. Decoration only; never small text (2.4:1 on sky). |
| Sun | `#FFC83A` | Clock hands, sunlight, "now" markers. Ink text on top (9.7:1). |

Status colours always come with an icon and a word: present `#0B5F4A` on `#D8F5EA`, late `#7A4A00` on `#FFF0C7`, absent `#A3243B` on `#FFE3E6`. All pass 6:1.

**Type.** *Anybody* for headlines. It is a variable font whose letters can physically widen, so headlines stretch open as you scroll. *Atkinson Hyperlegible Next* for everything else; it was designed for legibility, which suits registers and forms. Both are free (OFL) and served from your own site.

**Depth.** Three levels only: ground (sky), surface (white panels), lifted (whatever you are acting on). Shadows are tinted blue and follow the same sun direction everywhere.

## 3. Opening page, scene by scene

```
 +--------------------------------------------------+
 | EduCore                          Motion  Sign in |  fixed
 |                                                  |
 |  The school day,              /\                 |
 |  all in one place            |07|   glass campus |  3D canvas,
 |                         _____|:3|____            |  fixed behind
 |  [Sign in]             |  |  | 0|  |  |           |
 |                       /____steps______\          |
 |--7:30----o---------------------------------3:30--|  scroll = time
 +--------------------------------------------------+
```

| Time | What scrolling does | Real feature shown |
|---|---|---|
| **7:30 Arrival** | The campus assembles from floating pieces on load, once. Then the camera drops from the sky to the front steps. | Headline and Sign in |
| **8:15 Admissions** | The gate opens. An application sheet glides up the steps; one field lights up for correction, is fixed, and gets approved. | Apply, request correction, resubmit, approve |
| **9:00 Classes** | The roof lifts off and the floors slide apart into classrooms. The approved student lands in one. | Class placement and transfers |
| **9:30 Register** | The camera dives into one classroom. Desks light up as they are marked. **Visitors can click desks** to change present, late and absent. | Teacher register |
| **12:00 Connected** | The building turns to glass and lines of light carry the roster out to another app. | Roster API and Rollcall page |
| **3:30 Home** | The building closes, light turns golden, and four paths leave the gate. | Four role cards, final Sign in |

**Effects:** refracting glass on the clock tower, moving sun and shadows, drifting blossom petals that scatter from the cursor, soft glow on lit desks, small camera tilt that follows the mouse.

**Honest content.** The current page advertises family messages, schedules and notices that the app does not have. The new page shows only real features, and example data is labelled as an example.

**Scroll rules.** Normal browser scrolling, never hijacked, so the scrollbar, keyboard and touch all work. The time bar doubles as navigation: click 9:30 to go there.

## 4. Sign-in and dashboards

**Sign in.** The camera arrives at the front doors, made of frosted glass, and the form sits on them. On success the doors open into the dashboard. This never delays entry: the dashboard loads underneath.

**Shared frame.** A slim floating glass rail on the left replaces the top bar (a bottom bar on phones). It holds the sections for that role, the school name, account, Rollcall and sign out. The school admin sections move from in-page tabs into this rail.

| Dashboard | 3D centrepiece you can use | Working screens, all redesigned |
|---|---|---|
| **Teacher** `/teacher` | **Classroom.** One desk per student; click to cycle present, late, absent. Desks rise and change colour. | Class and date picker, list view, live totals, mark all present. A save bar that stays in view and says "Not saved yet" or the saved time. |
| **School admin** `/school-admin` | **Admissions lanes.** Applications stand as glass sheets in lanes by status. **Building view** for classes: floors are grades, rooms are classes. | Review panel with side-by-side flagging, notes, approve and place; directory with class filter; transfer; create class; create teacher; API key create and copy |
| **Platform admin** `/ultra-admin` | **Skyline.** One building per school. Active schools are lit, suspended ones are frosted. | School list, totals, register school, suspend or activate, manage admins |
| **Family** `/portal` | **Path to school.** Each child's application is a walk from gate to classroom, stopped at its current status. | New application in short steps, document upload, corrections with only flagged fields open, student records |
| **Rollcall** `/external-attendance` | Roster cards deal out when the sync finishes | Key and class form, roster, errors |

Every 3D view has a plain list or table beside it showing the same data. The list is the default on phones and for screen readers, and for classes too large for the room view.

**Restraint where people work.** Inside dashboards, motion happens only in response to an action. Nothing drifts behind a form or table.

## 5. How it is built

- **Three.js** directly for the campus, on the opening page and sign-in only. The current React wrapper for Three.js needs React 19 and this app is on React 18, so using Three.js directly avoids an upgrade.
- **GSAP ScrollTrigger** ties one timeline to the scroll position.
- **CSS 3D** for the dashboard centrepieces. They are real buttons, so they work with a keyboard and stay sharp and fast.
- **The campus is built in code**, not a downloaded model. No Blender work and no large model file.
- Each page loads its own code, so a teacher never downloads the campus scene.

```
client/src/
  scene/        campus, materials, sun, petals, timeline, quality levels
  landing/      page, chapters, time bar
  ui/           rail, panel, button, field, table, dialog, status, toast
  spaces/       Classroom, Lanes, Building, Skyline, Path  (CSS 3D)
  pages/        the seven pages; existing data logic kept, new layout
  styles/       tokens, base, landing, workspace
```

The old landing CSS, wave canvas and login artwork are removed at the end, once nothing uses them.

**Performance limits**

| Item | Target |
|---|---|
| Text and Sign in visible | Before any 3D loads |
| 3D code (compressed) | Under 250 KB, loaded after the text |
| Dashboard code | No Three.js |
| Frame rate | 60 fps on a normal laptop, 30+ on a mid-range phone |

If the frame rate drops, the scene steps down by itself: fewer petals, simpler glass, lower resolution. If 3D is unavailable, or the visitor prefers reduced motion, they get still campus images with the same content. The Motion switch stays.

## 6. Cloudflare

The repository contains no Cloudflare settings, only a Render config, and I found no trace of this project in this computer's Wrangler logs. So **I can't tell how it is connected today**. The redesign is safe for either likely setup, because it changes only static files:

| If today's setup is | Effect of the redesign |
|---|---|
| Cloudflare in front of the Node server (proxy or tunnel) | Nothing to change. Build and deploy as now. |
| Cloudflare Pages serving `client/dist`, API elsewhere | Same build command and output folder. Whatever forwards `/api` stays as it is. |

Rules I will hold to: keep `npm run build` and `client/dist`; keep API calls on relative `/api` paths; keep the same environment variable names; load no fonts, scripts or models from other sites; keep every file far below the 25 MB Pages limit; test refreshing on a deep link such as `/teacher`.

I will not deploy or push unless you ask.

## 7. Build order

| Phase | Work | Done when |
|---|---|---|
| **0. Safety** | New branch. Commit your current uncommitted redesign work first so nothing is lost. | Old design can be restored |
| **1. Foundation** | Colours, fonts, shared controls, rail, page-by-page loading | All old pages still work |
| **2. Campus** | 3D model, glass, sun, load-in, quality levels | Runs smoothly at every time of day |
| **3. Opening page** | Six scenes, time bar, clickable desks, phone layout, still version | Full scroll works both ways |
| **Your review** | You look at the opening page locally | You approve the look |
| **4. Sign-in and teacher** | Doors, form, classroom, save bar | Mark, save, reload, still correct |
| **5. School admin** | Lanes, review, directory, building, keys | Every current action works |
| **6. Family, platform, Rollcall** | Path, forms, uploads, skyline, roster | Every current action works |
| **7. Finish** | Remove old code, full checks | Checklist below passes |

The review comes after phase 3 because the look is cheapest to change before the dashboards copy it.

**Time:** the code is roughly 75,000 tokens, about 10 minutes of my writing time. Builds, browser checks and visual corrections come on top and are harder to predict. Your review time is separate.

### Final checklist

- Client build and existing server tests pass.
- All seven routes checked at 360, 768, 1440 and 1920 px wide.
- Each role: sign in, open every section, empty, loading and error states.
- Keyboard only, reduced motion, and 3D switched off.
- Production build served by the Node server, including deep-link refresh.
- **No test writes to your live data without your OK.** Local runs use your real Firebase project, so saving a register or creating a school changes real records. I would test those with mocked responses, or on a test school you name.

## 8. Found along the way

These are existing issues, outside the redesign unless you want them included:

1. **Public demo passwords.** The sign-in page includes five demo accounts, one of them platform admin, with their shared password in the public code. If those accounts exist in your live Firebase project, any visitor can sign in as platform admin. I recommend removing them from the public site and changing the passwords.
2. **Rejecting an application is not possible.** "Rejected" exists as a status and a filter, but the server has no action that sets it. The redesign shows the status but no Reject button.
3. **A new register looks finished.** Every student starts as Present, so an unsaved register looks the same as a saved one. The new save bar fixes this.
4. **Two unrelated-looking PDFs** sit untracked in `server/`. I will leave them out of commits.

## 9. Decisions for you

| Decision | My recommendation |
|---|---|
| Approve the "One school day" direction? | Yes, then review again after phase 3 |
| Demo accounts on the sign-in page? | Remove from the public site, keep for local development |
| How is Cloudflare connected? | Tell me "Pages" or "proxy/tunnel" before you deploy. Building can start without it. |
