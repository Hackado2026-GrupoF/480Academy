---
name: 480Academy
description: Mobile-first video academy with Figtree, neutral surfaces and selective red accents.
---

# 480Academy · Design system

Students arrive at My Courses (“Mis cursos”), open a lesson and can resume where they left off. The interface reserves the main area for content. Optional questions, the forum, assessments and management appear in context. Mobile and desktop views share components across roles.

This specification applies the current conventions and user stories to the [board exported](docs/design/stitch/) on 28 November 2026. The images show reference layouts and states. The [PRD](docs/PRD.md) and [user stories](docs/bitacora/480Academy-user-stories.md) govern behavior. The [Stitch contract](docs/MCP.md) documents provenance and optional remote reads.

## Identity and tokens

The wordmark uses one line with no space between white **480** and red **Academy**, in **Figtree 700** on `#141414`. Keep the proportions, capitalization and colors in every view. Use “480Academy” as the accessible name and present the wordmark consistently in headers and on the sign-in screen.

| Token | Value | Use |
| --- | --- | --- |
| `brand-black` / `on-brand-black` | `#141414` / `#FFFFFF` | Brand band, dark surfaces and high-contrast controls |
| `brand-red` / `brand-red-hover` | `#FF4950` / `#E03A41` | Wordmark, progress and accents. Validate all interactive uses |
| `brand-red-soft` / `on-brand-red-soft` | `#FFF0F0` / `#930019` | Readable, subtle emphasis |
| `primary` / `on-primary` | `#BC1227` / `#FFFFFF` | Primary action and links on light backgrounds |
| `primary-container` / `on-primary-container` | `#FFEDEB` / `#410006` | Selection or contextual notice |
| `surface` / `surface-alt` / `surface-container` | `#FFFFFF` / `#F7F8FA` / `#F3F0EF` | Card, canvas and secondary surface |
| `on-surface` / `on-surface-variant` | `#333333` / `#4D4D4D` | Main text and metadata |
| `outline` / `outline-strong` | `#E5E7EB` / `#C8C6C5` | Decorative separators. Use a shade that meets 3:1 for required borders |
| `success` / `success-container` / `on-success-container` | `#006E2D` / `#C5FFC8` / `#002109` | Correct answer, watched, certificate issued |
| `warning` / `warning-container` / `on-warning-container` | `#904D00` / `#FFEDE3` / `#2F1500` | Attention and pending action |
| `info` / `info-container` / `on-info-container` | `#0053DB` / `#EEF0FF` / `#00174B` | System status and labeled AI interventions |
| `error` / `error-container` / `on-error-container` | `#BA1A1A` / `#FFEDEA` / `#410002` | Validation and recoverable errors |

Use white text on the four solid semantic colors. For normal text in controls, pair white with accessible crimson `#BC1227` or brand black. Red `#FF4950` paired with white gives about **3.3:1**. Target WCAG 2.2 AA, with 4.5:1 for normal text and 3:1 for large text and applicable components. Verify rendered combinations, especially opacity over video, focus states and locked cards.

| Type | Size/line height · weight | Letter spacing |
| --- | --- | --- |
| Display desktop / mobile | 36/44 · 700 / 28/34 · 700 | −0.5 / −0.25 px |
| Large headline desktop / mobile | 28/36 · 700 / 24/30 · 700 | −0.25 px |
| Medium headline | 22/28 · 600 | −0.15 px |
| Large / medium title | 18/24 · 600 / 16/22 · 600 | Normal |
| Large / medium body | 16/24 · 400 / 14/20 · 400 | Normal |
| Large / medium / small label | 14/20 · 600 / 12/16 · 600 / 11/14 · 500 | 0.1 / 0.2 / 0.2 px |

Use Figtree with `system-ui, sans-serif` as a fallback and tabular numerals for timestamps, progress and comparable data. Use Spanish and sentence case in the interface. Figtree can be bundled with verified licensing and provenance if the implementation needs offline fonts.

- **Spacing.** Use a scale of 4, 8, 12, 16, 24, 32 and 48 px. The mobile reference is 390 px wide, with 16 px margins and 12–16 px gaps. Also check reflow at 320 px. Desktop maximum widths are 1120 px for learning, 1200 px for editing and monitoring, and 1280 px for the dashboard or wide playback. Use one fluid column on mobile and two or three where readability permits, preserving reading order.
- **Components.** Use white cards with a 1 px border, 10 px radius and `0 2px 8px rgba(0,0,0,.06)` shadow. Controls have an 8 px radius. Labels and progress tracks are rounded. Use text and icon buttons, with accessible names for icon-only buttons. Fields have persistent labels, associated errors and visible focus. Combine icons and text for states.
- **Navigation.** Use a discreet contextual trigger in the lower-right corner, elevated with `0 8px 24px rgba(20,20,20,.14)`. A fan-out menu or compact list opens on press or keyboard input, closes on selection or Escape, and returns focus to the trigger. Respect safe areas and avoid the corner occupied by the video or active card. Global navigation offers profile, certificates and My Courses. Course navigation offers assessments, forum, progress and authorized management. Video navigation offers the forum and question preference, with editing when applicable. Open, play, resume and mark watched are direct actions.
- **Motion.** Use 120 ms state transitions, 200 ms for opening the menu and 140 ms for closing it. Respect reduced motion and keep order stable during reading or writing. Reorder on entry, refresh or an explicit action.
- **States.** Cover loading, empty, recoverable error, access denied, confirmation and “Datos insuficientes” (Insufficient data). Keep control labels accessible and aim for 44 px touch targets on primary actions, visible focus and unobtrusive feedback announcements. Use fictional or synthetic names in the demo.

## Player and attention questions

The view uses a single custom HTML5 `<video>` element with accessible controls, attribution and `object-fit: contain`. The 16:9 and 9:16 formats illustrate orientations. Use the original aspect ratio from metadata, including for other formats, and calculate layout from available space. Keep the same video element, time and playback state when showing, hiding, answering or disabling the card.

| Video | Available area | Image | Attention question card |
| --- | --- | --- | --- |
| Landscape | Landscape | Largest area that fits | Translucent overlay on the right of the image, with controls accessible. Hide to the right and restore inward |
| Landscape | Portrait | Available width at the top | Below, outside the image |
| Portrait | Portrait | Largest area that fits | Translucent overlay from below, above the controls. Hide downward and restore upward |
| Portrait | Landscape | Greatest height that fits | Beside the video in the remaining space, outside the image |

Keep one card and at most the latest pending question. Provide visible “Ocultar” (Hide) and “Recuperar pregunta” (Restore question) controls as alternatives to gestures. The card lets users ignore or answer the question and receive brief feedback before it closes. Playback continues, and an answered question cannot be restored. Allow interactions outside the card. If there is insufficient space outside the video, suspend the card while playback continues. Layouts that place the card outside the image reserve their space whether a question is present or absent.

Use container fullscreen when available, with the same matrix and a visible exit control. Allow manual rotation. In native video-only fullscreen, suspend questions and navigation and restore context on exit without queuing questions. Browser APIs require verification beyond the controls drawn in the mockups. The [test matrix](docs/TEST_PLAN.md) defines device validation.

## Screens and local references

The screenshots are derived from the twenty HTML files in the ZIP and preserve their hierarchy and tokens. Six externally hosted images were replaced with neutral frames. Sample email addresses and surnames on the board were generalized. The export included styles and scripts and lacked embedded image binaries, original screenshots and `components/*.html` sheets. These WebP references open offline and support component reconstruction. Base widths are 390 px on mobile, 844 px on landscape mobile and 1440 px on desktop.

| Screen or variant | Reference | Application |
| --- | --- | --- |
| Sign-in | [Mobile](docs/design/stitch/acceso.webp) | Email access and registration, with Google when configured. Put the explicit same-email link in the signed-in profile. Show validation and accessible errors |
| My Courses | [Mobile](docs/design/stitch/mis-cursos-movil.webp) · [Desktop](docs/design/stitch/mis-cursos-escritorio.webp) | One list with five logical groups and no visible sections. Add a simulated purchase notice and refresh after a grant |
| Flat course | [Mobile](docs/design/stitch/curso-plano.webp) | Direct video list, resume and watched state. Give the enabled initial test a block above content. Show ordinals only in fixed mode and keep watched items in the same section |
| Topic-based course | [Mobile](docs/design/stitch/curso-tematico-movil.webp) · [Desktop](docs/design/stitch/curso-tematico-escritorio.webp) | Topics and videos have independent modes. Use a master–detail layout on desktop. Keep the initial assessment's available, submitted or closed status by the course header |
| Landscape video in a portrait area | [Mobile](docs/design/stitch/video-horizontal-vertical.webp) | Card and actions below the video |
| Landscape video in a landscape area | [Desktop](docs/design/stitch/video-horizontal-horizontal.webp) | Card overlaid on the right |
| Portrait video in a portrait area | [Mobile](docs/design/stitch/video-vertical-vertical.webp) | Card overlaid from the bottom |
| Portrait video in a landscape area | [Desktop](docs/design/stitch/video-vertical-horizontal.webp) | Card outside the video in the free space beside it |
| Fullscreen | [Desktop](docs/design/stitch/pantalla-completa-escritorio.webp) · [Landscape mobile](docs/design/stitch/pantalla-completa-movil-horizontal.webp) | Custom container. Add portrait mode and restoration after native fullscreen using the rules above |
| Assessments | [Initial and final](docs/design/stitch/evaluaciones.webp) | Enter from the course block or contextual menu. Show the questionnaire, best final score and remaining attempts. Compare only published equivalent versions |
| Forum | [Threads and replies](docs/design/stitch/foro.webp) | Nesting, roles, replies and propagated activity. Identify AI interventions and simulated data |
| Progress, profile and certificates | [Mobile](docs/design/stitch/progreso-perfil-certificados.webp) | Show progress, final grade, eligibility, certificate request and issuance as distinct states. Link to public verification and record the owner's mint interest |
| Teacher editing | [Mobile](docs/design/stitch/docente-edicion-movil.webp) · [Desktop](docs/design/stitch/docente-edicion-escritorio.webp) | Show canonical order, publishing and per-list toggles. Give assigned teachers mixed and assessment-only banks, separate difficulty limits and final attempt and certificate controls |
| Teacher monitoring | [Mobile](docs/design/stitch/docente-seguimiento-movil.webp) · [Desktop](docs/design/stitch/docente-seguimiento-escritorio.webp) | Show one observed or estimated score, or `Datos insuficientes`. Label estimates with confidence and cutoff |
| Administration | [Desktop](docs/design/stitch/administracion.webp) | Keyboard-operable profile filters and selection, with clear previews for bulk changes and purge. Show charts with counts and an origin legend. Warn before resetting the active metrics dataset |

## Alignment with the specifications

| Finding in the board or project log | Implementation rule |
| --- | --- |
| Stitch notes mention YouTube controls. The challenge brief allowed that provider | Use a custom HTML5 player and authorized external sources. The control mockups illustrate layout independently of provider. HU-07, HU-09, RNF-08/11 |
| The board generally omits ordinals, and some lists group watched items | Fixed mode generates ordinals and shows the full canonical order. Adaptive mode omits ordinals, puts the item to resume first and watched items last in the same list. The editor uses canonical order. HU-37/39/49 |
| The My Courses mockup shows illustrative ordering and Welcome lacks its own view | Follow the exact [catalog order](docs/specs/catalog.md) for all three roles. Provide text-based Welcome and a general forum with automatic read access. A locked card is operable and shows a notice without opening course details or recording a visit. HU-06/08/52 |
| Administration emphasizes AI, and the monitoring menu draws “Panel admin (PC)” | Show that link only to administrators. Implement permissions and multiple assignments first. Editing and reporting require an explicit assignment even for administrators. HU-02/42/44/50/51 |
| Certification appears to be manual, and the mockup omits external verification | In a P2 course, issue once after an eligible request. “Copiar enlace” (Copy link) opens public verification with minimum synthetic identification. The pilot's mint action records interest. HU-13/32/33/34 |
| The Google and AI mockups include example accounts, models and values | Show Google and provider-dependent actions when server configuration permits them. Follow the [P2 contract](docs/specs/p2.md) for explicit account linking and model assignments. Use the [media appendix](docs/bitacora/480Academy-anexo-videos-demostrativos.md) and identify experimental figures |

Use these references during implementation. Test text and focus with long content, unauthorized states, cards without images and all player positions. Use that review to refine menu geometry, opacity and gesture thresholds.
