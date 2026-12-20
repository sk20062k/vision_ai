# VISION AI — design improvement pass

You are improving the **visual design and usability** of an existing, working frontend in this folder. It is a
React + TypeScript + Vite + Tailwind 4 app (Radix dialogs and tabs, Lucide icons, TanStack Query, Zustand) for a
self-hosted video intelligence platform. Read `README.md` first.

The app works and its browser tests pass. The job is to make it feel like a well-made professional tool: clear
hierarchy, calm density, and footage that is the centre of attention. References: Linear, Vercel, Frame.io.

## Ground rules

- **Design only.** Do not change API calls, request or response handling, routes, polling, or what an action does.
  Do not add features that need data the backend does not give. `src/types/api.ts` is the contract: there are no
  confidence scores, bounding boxes, user accounts or PDF endpoint.
- **Keep the honesty.** Warnings that results are AI output, that incident and accident detection is unreliable,
  and that deletion is permanent must stay, with their numbers and meaning. You may make them quieter and better
  placed, never hidden or softened.
- **Keep the accessible names.** `e2e/app.spec.ts` finds controls by role, label and text. If you rename one on
  purpose, update the test in the same change. Never weaken an assertion to make it pass.
- No new runtime dependency unless it replaces something awkward; no CDN, web fonts or third-party requests.
- Dark theme only. No decorative gradients, charts for their own sake, or animation beyond 150–200 ms transitions
  that respect `prefers-reduced-motion`.

## Start by looking

```bash
./e2e/start-backend.sh      # the real backend with stand-in AI models
CHROME_PATH=<chromium> npm run e2e
```

This writes screenshots of every screen to `e2e/screenshots/`. Study all of them before changing anything, and copy
them to `e2e/screenshots-before/` for comparison.

## 1. Foundations (do these first)

- **Type scale:** 12 / 13 / 14 / 16 / 20 px. Remove the 10 and 11 px text. Tabular numerals for times and counts.
- **Spacing:** a 4 px grid; 12–16 px inside cards, 16–24 px between sections.
- **Surfaces:** keep the colour tokens in `src/index.css` (background `#0B0D12`, sidebar `#10131A`, card `#151922`,
  raised `#1B202B`, border `#272D39`, primary `#3B82F6`, secondary `#22D3EE`). Use borders or background shift for
  depth, not both heavily. Check 4.5:1 contrast for all text, including muted text on raised surfaces.
- **Components:** one consistent set for buttons, inputs, selects, date-time fields, badges, tables, cards, tabs,
  menus and toasts. Native selects and date inputs currently look foreign to the rest.
- **States:** every interactive element has hover, focus-visible, active and disabled states. Skeletons must match
  the shape of what is loading.
- **Thumbnails:** they show as blank grey boxes while loading. Add a shimmer placeholder, a fade-in and a clear
  "no preview" state, with fixed aspect ratios so nothing jumps.
- **Times:** one format everywhere, in the viewer's time zone. Accident titles from the server contain a UTC
  timestamp while the line below shows local time, which reads as a contradiction: show a short title built from
  `fields.collision_type` and `camera_id` or `filename`, and one local timestamp. Keep `title` as the accessible
  name or tooltip where a test relies on it.

## 2. Problems on each screen, and what good looks like

**Shell and sidebar.** All items look equal although Knowledge, Video Explorer and the two search modes matter most.
Group them, make the active item unmistakable, and let the sidebar collapse to icons. The health dot says only
"Degraded": make it open a small popover naming what is down and what that stops.

**Connect.** A small card adrift in a large blank page. Give it presence and a one-glance explanation of the product,
and show the connection steps (server, services) as they happen.

**Overview.** Six equal tiles and large half-empty panels. Lead with what needs a person (items to review, failures,
processing), keep counts compact, make recent videos visual, and collapse health to one line when all is well.
Design the first-run state: no Knowledge yet, with one clear next step.

**Knowledge list.** The four-slot thumbnail mosaic looks broken for one or two videos: adapt the layout to the
count. Make the whole card clickable and move Edit and Delete into a menu.

**Knowledge detail.** A finished upload panel stays large above the videos. Collapse it to a summary line. Make
rows scannable (aligned columns for length, camera, recorded time, status) and the grid view image-led. Allow
dropping files anywhere on the page.

**Video Explorer (most important).** The five tabs wrap onto two lines at 1600 px; widen the panel or restyle the
tabs. Give the player the most room and keep it in view while the side panel scrolls. Make the timeline easier to
read: a legend, hover previews of time and label, larger hit targets, and the current segment highlighted in both
timeline and list.

**Knowledge Chat.** A large empty area and a cramped history column. Centre the conversation at a readable width,
make the composer prominent, show citation chips inline with a hover preview of the clip, and highlight the matching
source card. Make the streaming and "looking through the footage" states feel alive without being busy.

**Video Search.** Six filter fields are always open above the results. Show the query box large, put filters behind
a "Filters" control with removable chips, and make results image-led.

**Investigations.** Filters dominate and the Investigator panel feels unrelated. Use chips for category and status,
make rows reviewable at a glance (thumbnail, category, time, status), offer keyboard review (next, previous,
confirm, reject), and turn the assistant into a drawer.

**Accidents and Reports.** Titles repeat the same long sentence on every card and row. Lead with the footage, then
type, camera and time. Reports should read as a list of documents with status.

**Accident detail.** The content is good but flat. Make the video and the before / impact / after story the spine,
facts a compact table with quiet source labels, and keep Confirm and Reject always reachable.

**Processing Jobs.** Nine ticks with "0s" per video is noise. Show a four-segment progress bar for the four stage
groups, open the stage detail only on demand, and put failures first with their error and Retry.

**Warnings.** The same wide amber banner tops several screens and will soon be ignored. Make it a compact one-line
notice with a "Why" disclosure holding the full text; keep it visible without scrolling.

## 3. Responsive and accessibility

Work well from 390 px to 1920 px: below `lg` the sidebar becomes a drawer, three-column layouts stack with the video
first, and tables become cards. Full keyboard operation, visible focus, focus returned after dialogs, landmarks and
headings in order, status never by colour alone, `aria-live` for streaming and upload progress.

## 4. Order of work

1. Foundations and shared components.
2. Video Explorer, Knowledge Chat, Knowledge detail.
3. Overview, Knowledge list, Search.
4. Accidents, accident detail, Investigations, Reports, Processing.
5. Narrow screens and an accessibility pass.

## Done means

- `npm run build`, `npm test` and `npm run e2e` pass.
- New screenshots at 1440 px and 390 px, compared with the "before" set; no overlapping or clipped content.
- A short summary per screen of what changed and why, and anything you chose not to do.
- Nothing under "Ground rules" was broken.
