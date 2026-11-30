---
name: 480Academy
description: Mobile-first video academy with Figtree, notebook canvases and light and dark themes.
---

# 480Academy · Design system

Students arrive at My Courses (“Mis cursos”), open a lesson and can resume where they left off. The interface reserves the main area for content. Optional questions, the forum, assessments and management appear in context. Mobile and desktop views share components across roles.

This specification uses the v02 Stitch export supplied on 30 November 2026 for the visual baseline. Its 20 light and eight dark screens illustrate layouts and states. The PRD and user stories govern behavior. The Stitch contract records provenance and remote verification status. [Local references](docs/design/stitch/) · [PRD](docs/PRD.md) · [User stories](docs/bitacora/480Academy-user-stories.md) · [Stitch contract](docs/MCP.md).

## Identity and tokens

The wordmark uses one line with no space between white **480** and red **Academy**, in **Figtree 700** on `#141414`. Keep the proportions, capitalization and colors in every view. Use “480Academy” as the accessible name and present the wordmark consistently in headers and on the sign-in screen.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `brand-black` / `on-brand-black` | `#141414` / `#FFFFFF` | `#141414` / `#FFFFFF` | Wordmark band and video canvas |
| `brand-red` / `brand-red-hover` | `#FF4950` / `#E03A41` | `#FF4950` / `#E03A41` | Wordmark, progress and accents. Verify contrast for interactive uses |
| `brand-red-soft` / `on-brand-red-soft` | `#FFF0F0` / `#930019` | `#3B1216` / `#FFB3B6` | Subtle emphasis |
| `primary` / `on-primary` | `#BC1227` / `#FFFFFF` | `#FF6B70` / `#141414` | Primary action and links |
| `primary-container` / `on-primary-container` | `#FFEDEB` / `#410006` | `#3B1216` / `#FFB3B6` | Selection or contextual notice |
| `surface` / `surface-alt` / `surface-container` | `#FFFFFF` / `#F7F8FA` / `#F3F0EF` | `#1E1E1E` / `#141414` / `#262626` | Cards, canvas, nested panels and tracks |
| `on-surface` / `on-surface-variant` | `#333333` / `#4D4D4D` | `#F3F4F6` / `#B3B3B8` | Main text and metadata |
| `outline` / `outline-strong` | `#E5E7EB` / `#C8C6C5` | `#2E2E32` / `#44444A` | Decorative borders and separators |
| `control-outline` | `#77777F` | `#77777F` | Borders needed to identify controls. Verify against the adjacent surface |
| `focus` | `#BC1227` | `#FF6B70` | Visible focus ring with an offset. Use a white ring on brand and video surfaces |
| `success` / `success-container` / `on-success-container` | `#006E2D` / `#C5FFC8` / `#002109` | `#4ADE80` / `#0D331B` / `#A7F3C0` | Correct answer, watched, certificate issued |
| `warning` / `warning-container` / `on-warning-container` | `#904D00` / `#FFEDE3` / `#2F1500` | `#FBBF24` / `#392A12` / `#FDE68A` | Attention and pending action |
| `info` / `info-container` / `on-info-container` | `#0053DB` / `#EEF0FF` / `#00174B` | `#93C5FD` / `#172554` / `#BFDBFE` | System status and labeled AI interventions |
| `error` / `error-container` / `on-error-container` | `#BA1A1A` / `#FFEDEA` / `#410002` | `#FFB4AB` / `#401A1A` / `#FFDAD6` | Validation and recoverable errors |

Use `#FFFFFF` on solid semantic fills in light mode and `#141414` in dark mode. The table supplies implementation values for the foreground on dark actions, warning and error containers, the solid info and error colors, control borders and focus rings where the export leaves them unspecified. White text on brand red has about **3.3:1** contrast. Target WCAG 2.2 AA with 4.5:1 for normal text and 3:1 for large text and applicable components. Verify rendered combinations including hover and focus, locked cards, charts and overlays on bright and dark video frames.

## Appearance

- **Notebook canvas.** Draw a 1 px red `#FF4950` grid every 24 px over `surface-alt` at 9% opacity in light mode and 11% in dark mode. Keep cards and secondary panels solid. Use the plain brand-black canvas for the video frame and fullscreen.
- **Theme control.** Place a single accessible light and dark switch in the top-right corner of the shared header, including sign-in. Each press immediately alternates the theme. Apply the device or browser preference before the first paint and use light mode if the preference is unavailable. Follow device changes until the first manual choice. Save the last manual choice in the current browser and restore it across navigation, reload and sign-out.
- **Coverage.** Apply semantic theme tokens to controls, panels, inputs, dialogs, focus and feedback across every role and route. This includes light-only reference views such as access, assessments, profile, certificates and teacher monitoring. Use the dark board variants to guide treatment in those views.

## Typography and layout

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
- **Components.** Use solid `surface` cards, 1 px borders, a 10 px radius and `0 2px 8px rgba(0,0,0,.06)` light elevation. In dark mode, rely on surface steps and clear outlines with subtle elevation where needed. Controls have an 8 px radius. Use pill shapes for labels, progress tracks and menu actions. Use icon and text together for states and give icon-only controls accessible names. Fields have persistent labels, associated errors and visible focus.
- **Navigation.** Use three fixed layers on every signed-in page. A floating bottom bar holds the global destinations: My Courses, Forums, My Profile and, for administrators, Administration. Use `0 8px 24px rgba(20,20,20,.14)` elevation in light mode and `0 8px 24px rgba(0,0,0,.45)` in dark mode, respect safe areas and reserve its height below the content so the video controls and active card stay reachable. Inside a course, sticky tabs under the header hold Content, Assessments, My Progress, Forum and, when authorized, Edit Course. The header arrow goes up one level: video to topic or course, topic to course, editor subpage to the editor, account methods to the profile and course tabs to My Courses. Pages do not repeat these links as “Volver…” text. Certificates and sign-out live in the profile. Open, play, resume and mark watched are direct actions; the lesson keeps the question-bank editing link when applicable.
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

Both themes share the same translucent question card, text, focus and controls when the card overlays the video. Use the reference's white surface at 80% opacity with dark text as the starting point. Verify contrast over both bright and dark frames and give individual controls a solid backing where needed. Below the image and in the side column outside it, the card uses the active theme's solid surface, outline, text and action colors. An appearance change preserves the video element, playback time, pause state, card dimensions and pending answer.

Use container fullscreen when available, with the same matrix and a visible exit control. Allow manual rotation. In native video-only fullscreen, suspend questions and navigation and restore context on exit without queuing questions. Browser APIs require verification beyond the controls drawn in the mockups. The [test matrix](docs/TEST_PLAN.md) defines device validation.

## Screens and local references

The 28 offline WebP references come from the v02 ZIP's HTML. The capture uses local Figtree and icon fonts, keeps the layout and tokens, replaces eight external video images with neutral frames and generalizes sample names and email addresses. The ZIP supplies styles and scripts. The WebPs provide the local visual record for an export without original screenshots, embedded media or separate `components/*.html` sheets. Capture widths are 390 px on mobile, 844 px on landscape mobile and 1440 px on desktop.

| Screen or variant | Reference | Application |
| --- | --- | --- |
| Sign-in | [Mobile](docs/design/stitch/acceso.webp) | Email access and registration, with Google when configured. Put the explicit same-email link in the signed-in profile. Show validation and accessible errors |
| My Courses | [Mobile](docs/design/stitch/mis-cursos-movil.webp) · [Desktop](docs/design/stitch/mis-cursos-escritorio.webp) · [Dark mobile](docs/design/stitch/mis-cursos-movil-oscuro.webp) | One list with five logical groups and no visible sections. Use a two-column grid on desktop where space permits. Show progress and labeled locked states. Add a simulated purchase notice and refresh after a grant |
| Flat course | [Light mobile](docs/design/stitch/curso-plano.webp) · [Dark mobile](docs/design/stitch/curso-plano-menu-oscuro.webp) | The references show the retired contextual menu; use the bottom bar and course tabs instead. Use a direct video list, a prominent resume action and a watched state. Give the enabled initial test a block above content. Show ordinals only in fixed mode and keep watched items in the same section |
| Topic-based course | [Mobile](docs/design/stitch/curso-tematico-movil.webp) · [Desktop](docs/design/stitch/curso-tematico-escritorio.webp) · [Dark desktop](docs/design/stitch/curso-tematico-escritorio-oscuro.webp) | Topics and videos have independent modes. Use a master–detail layout with selected topic on desktop. Keep the initial assessment's available, submitted or closed status by the course header |
| Landscape video in a portrait area | [Mobile](docs/design/stitch/video-horizontal-vertical.webp) · [Dark mobile](docs/design/stitch/video-horizontal-vertical-oscuro.webp) | Card and actions below the video, themed with the page |
| Landscape video in a landscape area | [Desktop](docs/design/stitch/video-horizontal-horizontal.webp) | Card overlaid on the right |
| Portrait video in a portrait area | [Mobile](docs/design/stitch/video-vertical-vertical.webp) | Card overlaid from the bottom |
| Portrait video in a landscape area | [Desktop](docs/design/stitch/video-vertical-horizontal.webp) · [Dark desktop](docs/design/stitch/video-vertical-horizontal-oscuro.webp) | Themed card outside the video in the free space beside it |
| Fullscreen | [Desktop](docs/design/stitch/pantalla-completa-escritorio.webp) · [Landscape mobile](docs/design/stitch/pantalla-completa-movil-horizontal.webp) | Custom container. Add portrait mode and restoration after native fullscreen using the rules above |
| Assessments | [Initial and final](docs/design/stitch/evaluaciones.webp) | Enter from the course block or the Assessments tab. Show the questionnaire, best final score and remaining attempts. Compare only published equivalent versions |
| Forum | [Threads and replies](docs/design/stitch/foro.webp) · [Dark mobile](docs/design/stitch/foro-oscuro.webp) | Distinguish thread cards, nested replies, roles and propagated activity. Identify AI interventions and simulated data |
| Progress, profile and certificates | [Mobile](docs/design/stitch/progreso-perfil-certificados.webp) | Show progress, final grade, eligibility, certificate request and issuance as distinct states. Link to public verification and record the owner's mint interest. See the profile extension below |
| Teacher editing | [Mobile](docs/design/stitch/docente-edicion-movil.webp) · [Desktop](docs/design/stitch/docente-edicion-escritorio.webp) · [Dark desktop](docs/design/stitch/docente-edicion-escritorio-oscuro.webp) | Use a canonical video list with a detail panel on desktop. Show publishing and per-list toggles. Give assigned teachers mixed and assessment-only banks, separate difficulty limits and final attempt and certificate controls |
| Teacher monitoring | [Mobile](docs/design/stitch/docente-seguimiento-movil.webp) · [Desktop](docs/design/stitch/docente-seguimiento-escritorio.webp) | Show one observed or estimated score, or `Datos insuficientes`. Label estimates with confidence and cutoff |
| Administration | [Desktop](docs/design/stitch/administracion.webp) · [Dark desktop](docs/design/stitch/administracion-oscuro.webp) | Desktop sidebar and operational panels. Provide keyboard-operable profile filters and selection, with clear previews for bulk changes and purge. Show charts with counts and an origin legend. Warn before resetting the active metrics dataset |

## Profile extension

Group F requested an enriched “Mi perfil” outside the v02 board. Put a personal summary at the top with a circular avatar, the account's display name, role and a direct “Métodos de acceso” link. Use a local generic bust silhouette with a graduation cap for accounts without a photo. Size the avatar at 64 px on mobile and 80 px on desktop, reserve its space before loading and keep the silhouette legible in both themes. Give it empty alternative text when the visible name supplies the identity. Keep it noninteractive until photo customization is available.

Give reputation and interests their own cards, followed by separate course progress and certificates sections. On desktop, place the first two cards side by side when they fit. On mobile, stack them in reading order. Keep the existing edit, progress and certificate actions and useful empty states. A future photo can occupy the same avatar slot and fall back to the silhouette if it is missing or fails to load.

## Administration navigation

Prioritize the Administration frame when applying v02. On desktop, use a persistent left sidebar with a clear current section and an independent content column. Carry the same actions into a compact navigation above the content on narrow screens. My Courses stays reachable from the bottom bar. Make every destination reachable by keyboard and preserve direct links, focus and feedback when scrolling, navigating or submitting a form.

Use the mockup for layout, hierarchy, colors and section states. Use the published Administration panel for content. Its sidebar lists “Usuarios”, “Métricas”, “Generar métricas sintéticas”, “Modelos de IA” and “Cursos” in the existing order. “Alumnos ficticios y copias” sits with “Usuarios”. Keep the metrics reset shortcut prominent and preserve `/admin#generar-metricas`, the preview and confirmation sequence, and the return to the result. Match labels and features to the current panel, including its role and access controls. [Current Administration layout](src/routes/admin/+page.svelte) · [Production evidence](docs/UPDATES.md#p2--production-metrics-initialization).

## Alignment with the specifications

| Finding in the board or project log | Implementation rule |
| --- | --- |
| Stitch notes mention YouTube controls. The challenge brief allowed that provider | Use a custom HTML5 player and authorized external sources. The control mockups illustrate layout independently of provider. HU-07, HU-09, RNF-08/11 |
| v02 adds the notebook grid, dark surfaces and two dark views with cards outside the video | Theme the canvas and out-of-video cards. Keep the in-video card's own treatment and verify all four placements in both themes |
| The board generally omits ordinals, and some lists group watched items | Fixed mode generates ordinals and shows the full canonical order. Adaptive mode omits ordinals, puts the item to resume first and watched items last in the same list. The editor uses canonical order. HU-37/39/49 |
| The My Courses mockup shows illustrative ordering and Welcome lacks its own view | Follow the exact [catalog order](docs/specs/catalog.md) for all three roles. Provide text-based Welcome and a general forum with automatic read access. A locked card is operable and shows a notice without opening course details or recording a visit. HU-06/08/52 |
| Administration emphasizes AI, and the monitoring menu draws “Panel admin (PC)” | Show that link only to administrators. Implement permissions and multiple assignments first. Editing and reporting require an explicit assignment even for administrators. HU-02/42/44/50/51 |
| Certification appears to be manual, and the mockup omits external verification | In a P2 course, issue once after an eligible request. “Copiar enlace” (Copy link) opens public verification with minimum synthetic identification. The pilot's mint action records interest. HU-13/32/33/34 |
| The Google and AI mockups include example accounts, models and values | Show Google and provider-dependent actions when server configuration permits them. Follow the [P2 contract](docs/specs/p2.md) for explicit account linking and model assignments. Use the [media appendix](docs/bitacora/480Academy-anexo-videos-demostrativos.md) and identify experimental figures |

Use these references during implementation. Test text and focus with long content, unauthorized states, cards without images and all player positions. Use that review to refine menu geometry, opacity and gesture thresholds.
