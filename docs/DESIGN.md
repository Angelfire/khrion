---
name: Khrion
description: A modular personal planner that stays small; everything converges into one daily view.
colors:
  paper: "#eae9e6"
  paper-raised: "#f9f9f7"
  paper-shade: "#f1f0ec"
  paper-deep: "#e3e2dd"
  ink: "#141517"
  ink-soft: "#5f5d57"
  ink-hint: "#6e6c65"
  hairline: "#d5d3cc"
  atardecer: "#ee8a5b"
  atardecer-wash: "#fbe3d5"
  atardecer-tostado: "#a8481c"
  sprout: "#5cb15c"
  sprout-deep: "#3a823a"
  tide-deep: "#23786e"
  ember: "#d9534f"
  ember-deep: "#b8322e"
  on-fill: "#ffffff"
  night: "#0a0d14"
  night-raised: "#111622"
  night-shade: "#1c2434"
  night-ink: "#f8fafc"
  night-ink-soft: "#c2ccd9"
  night-hairline: "#252b38"
  kind-event: "#3d9be0"
  kind-reminder: "#e26d5a"
  kind-workout: "#7c5cd6"
  kind-note: "#e2ac2c"
  kind-med: "#2fa89a"
typography:
  display:
    fontFamily: "Figtree, Google Sans, system-ui, sans-serif"
    fontSize: "clamp(2.4rem, 8vw, 3.2rem)"
    fontWeight: 800
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Figtree, Google Sans, system-ui, sans-serif"
    fontSize: "1.9rem"
    fontWeight: 700
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Figtree, Google Sans, system-ui, sans-serif"
    fontSize: "1.45rem"
    fontWeight: 700
    letterSpacing: "-0.01em"
  item:
    fontFamily: "Figtree, Google Sans, system-ui, sans-serif"
    fontSize: "1.12rem"
    fontWeight: 600
  body:
    fontFamily: "Figtree, Google Sans, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Figtree, Google Sans, system-ui, sans-serif"
    fontSize: "0.88rem"
    fontWeight: 500
  data:
    fontFamily: "ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "0.72rem"
    fontWeight: 500
    letterSpacing: "0.08em"
rounded:
  input: "16px"
  segment: "20px"
  row: "24px"
  card: "26px"
  sheet: "30px"
  pill: "999px"
spacing:
  xs: "0.35rem"
  sm: "0.6rem"
  md: "1rem"
  lg: "1.4rem"
components:
  button:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.2rem"
  button-primary:
    backgroundColor: "{colors.atardecer-tostado}"
    textColor: "{colors.on-fill}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.2rem"
  button-danger:
    backgroundColor: "{colors.ember-deep}"
    textColor: "{colors.on-fill}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.2rem"
  chip:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.45rem 0.95rem"
  card:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "1.25rem 1.4rem"
  agenda-row:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.item}"
    rounded: "{rounded.row}"
    padding: "0.85rem 1.25rem"
  input:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.input}"
    padding: "0.8rem 1rem"
  fab:
    backgroundColor: "{colors.atardecer-tostado}"
    textColor: "{colors.on-fill}"
    size: "4.4rem"
---

# Design System: Khrion

## Overview

**Creative North Star: "La libreta tibia"**

Khrion should feel like a personal notebook kept on a warm desk, not like productivity software. By day the page is warm stone and the cards near-white paper; by night the page turns blue-black like the sky after sunset. In both, text is high-contrast ink and one orange, Atardecer, marks what matters right now. Everything else stays quiet so that the one list of the day can be read in a glance.

Softness carries the warmth: generous radii, pill shapes, almost no shadow, and tonal steps of paper instead of lines and boxes. Color is a signal, never decoration. Each item kind (task, event, habit, reminder, workout, note, medication) owns one hue that appears as an icon, a tint or a check, so the day reads by color before it reads by word. Copy is short, informal Spanish ("tú"), and the interface never asks for more than the moment needs.

Rejected: dashboards dense with numbers, gamified streak pressure, cold blue-gray SaaS chrome, and anything that copies the reference app's mascot or brand.

**Key Characteristics:**
- Warm stone by day, blue-black by night, one accent, per-kind hues used as tints.
- High-contrast text in both modes: even secondary text stays well above AA.
- Rounded everything: pills for actions, 24–30px corners for surfaces.
- Flat in dark mode, whisper shadows in light mode.
- Mobile-first single column (max 640px), thumb-reachable bottom nav and composer.

## Colors

Two neutral worlds (warm stone by day, blue-black by night, after time.io) with a single sunset orange and a small set of kind hues that only ever appear as tints, icons and checks.

### Primary
- **Atardecer** (#ee8a5b): the accent for focus borders, selected rows, active chips and decorative highlights. It is too light to carry text on paper, so never use it for text or text-bearing fills.
- **Atardecer tostado** (#a8481c light, #ee8a5b dark): fills that carry text or icons (primary buttons, FAB, accent round buttons) and accent used as text (active nav item, focus ring).
- **Atardecer wash** (#fbe3d5 light, #3b2a22 dark): text selection and the soft focus halo on inputs.

### Neutral
- **Paper** (#eae9e6 stone / night #0a0d14): the page and sheets.
- **Paper raised** (#f9f9f7 / #111622): cards, rows, inputs, chips, dialogs.
- **Paper shade** (#f1f0ec / #1c2434) and **paper deep** (#e3e2dd / #263044): hover states, segmented tracks, sheet handle.
- **Ink** (#141517 / #f8fafc) and **ink soft** (#5f5d57 / #c2ccd9): text and secondary text (≥ 5:1 by day, ≥ 8:1 by night on every surface).
- **Ink hint** (#6e6c65 / #8b95a7): placeholders only.
- **Hairline** (#d5d3cc / #252b38): 1–1.5px borders.

### Kind hues
Task #ee8a5b, event #3d9be0, habit #5cb15c, reminder #e26d5a, workout #7c5cd6, note #e2ac2c, medication #2fa89a. Calendars and goal categories add their own hues on the same principle. Components receive them through the `--c` custom property.

### Named Rules
**The Strong Fill Rule.** Any fill that carries text or an icon uses a `-strong` token (`--accent-strong`, `--success-strong`, `--teal-strong`, `--danger-strong`) with `--on-fill` on top; all pass WCAG AA (≥ 4.5:1). Light kind hues are for tints, icons and borders only.

**The Tint, Don't Paint Rule.** Kind colors reach surfaces as `color-mix(in srgb, var(--c) 14–16%, var(--surface))` and reach text as `color-mix(in srgb, var(--c) 62%, var(--text))`. Never a solid saturated block behind body text.

## Typography

**Font:** Figtree (Google Fonts, weights 400–800), falling back to Google Sans and system UI. One family throughout; hierarchy comes from weight and size, not from a second face.

**Data font:** the platform monospace (`--font-mono`: ui-monospace, SF Mono, Menlo, Consolas) with tabular numerals, for counts, times and measurements only.

### Hierarchy
- **Display** (800, clamp 2.4–3.2rem, -0.03em): the greeting and big timer numbers only.
- **Headline** (700, 1.9rem, -0.02em): screen titles (h1).
- **Title** (700, 1.45rem, -0.01em): section headings and sheet titles (h2); h3 cards use 1.08rem.
- **Item** (600, 1.12rem): agenda row titles, the thing the user acts on.
- **Body** (400, 17px, line-height 1.45; 16px under 480px).
- **Label** (500, 0.88rem, ink soft): field labels, metadata, chip text (0.92rem).
- **Data** (mono 500, 0.72rem, +0.08em, uppercase, ink soft): progress counters ("3 DE 3 HECHOS"). Times in rows and tab counts use mono at body size (`.num`), not uppercase.

**The Data-Only Mono Rule.** Monospace marks numbers the user reads as data (times, counts, streaks). It never labels a section, never sits above a heading as an eyebrow, and never sets a sentence (status messages are muted body text).

## Layout

Single column, centered, max-width 640px; app padding 1.5rem 1.25rem (1rem under 480px) with bottom padding that clears the nav (`--nav-h` 96px). Vertical rhythm is a flex column with 1rem gaps between blocks and 0.6–0.75rem inside cards. Chip and button rows wrap with 0.5–0.6rem gaps. Sheets cap at 640px wide and 88dvh tall. One breakpoint (480px) tightens padding and type; there are no multi-column layouts.

## Elevation & Depth

Depth is tonal first: paper, paper raised and paper shade separate layers, and hairline borders define edges. Shadows are a whisper in light mode and disappear in dark mode (`--shadow: none`).

**Shadow Vocabulary:**
- `--shadow` (0 1px 2px rgba(60,40,20,.04), 0 6px 18px rgba(60,40,20,.05)): cards, agenda rows, the active segment.
- Floating nav (0 8px 30px rgba(60,40,20,.1)) with a 92% surface and 14px backdrop blur.
- FAB glow (0 6px 18px of accent-strong at 40%), light mode only. In dark mode the FAB is flat like every other surface.
- Overlays: toast (0 10px 30px rgba(0,0,0,.2)) and confirm dialog (0 12px 40px rgba(20,14,8,.18)) over a dimmed backdrop.

**The Warm Shadow Rule.** Shadows are tinted brown (rgba 60,40,20), never neutral gray, and never stack beyond the two-layer `--shadow`.

## Shapes

Soft, rounded forms everywhere. Actions are pills (999px) or circles; surfaces scale their radius with their size: inputs 16px, segmented tracks 20px (16px items), agenda rows 24px, cards 26px, bottom sheet top corners 30px. Borders are 1px on surfaces and 1.5px on interactive outlines (buttons, chips, round buttons, check circles).

## Components

### Buttons
Friendly pills. `.btn` is paper raised with a 1.5px hairline border and 600 weight; hover steps to paper shade and press scales to 0.97. Variants: **primary** (Atardecer tostado fill, on-fill text), **success**, **danger-fill** (ember deep, only for confirming destruction), **ghost** (transparent), **danger** (ember text on ghost), **small**, **big**, **block**. Disabled drops to 45% opacity. `.round-btn` (3.4rem circle) and `.icon-btn` (2.4rem, ink soft, no border) cover icon actions.

### Chips
Selection pills (0.45rem 0.95rem, 1.5px border, 0.92rem/500). Active chips tint with their `--c` at 16%, take a `--c` border and go to 700 weight. Built on Base UI: single choice is a RadioGroup, on/off is a ToggleGroup; action-only chips stay plain buttons.

### Cards and agenda rows
Cards: paper raised, hairline border, 26px radius, `--shadow`, padding 1.25rem 1.4rem, internal gap 0.75rem. Agenda rows: min-height 4.6rem, 24px radius, kind icon on the left, item title, optional tinted tag, and a check circle on the right that fills with the kind hue when done.

### Inputs
Paper raised, 1px hairline, 16px radius, 0.8rem 1rem padding. Focus swaps the border to Atardecer and adds a 3px Atardecer wash halo instead of an outline.

### Segmented controls and tabs
Paper shade track (20px radius, 0.3rem padding); the active item is paper raised with `--shadow`. The **big** variant spaces items as separate 22px tiles.

### Navigation
A floating pill bar (Hoy · + · Módulos), 5.4rem tall, max 560px, translucent with blur. The center FAB (4.4rem circle, Atardecer tostado) opens the add sheet. The active nav item gets a paper shade pill and Atardecer tostado text.

### Overlays
**Bottom sheet** (Base UI Drawer): paper, 30px top corners, handle, swipe down to close, focus returns to its opener. **Confirm dialog** (Base UI AlertDialog): centered, 22rem, paper raised, Cancelar first and focused, destructive action in danger-fill. **Toast** (Base UI Toast): inverted (ink background, paper text), 20px radius, above the nav; sticky for reminders and doses.

### Focus
`:focus-visible` draws a 2.5px Atardecer tostado outline at 2px offset on everything except text fields, which use their halo.

## Do's and Don'ts

### Do:
- **Do** put text and icons on `-strong` fills only, with `--on-fill` on top.
- **Do** pass kind colors through `--c` and tint them with `color-mix` at 14–16%.
- **Do** use pills (999px) for actions and chips, and 16–30px radii for surfaces by size.
- **Do** separate layers with paper tones and hairlines before reaching for a shadow.
- **Do** use the easing cubic-bezier(0.16, 1, 0.3, 1) for entrances and honor `prefers-reduced-motion`.
- **Do** build interactive primitives on Base UI so keyboard, focus and screen reader behavior come for free.

### Don't:
- **Don't** set text in Atardecer (#ee8a5b) or any light kind hue on paper.
- **Don't** use neutral gray or stacked heavy shadows; in dark mode use none.
- **Don't** add a second typeface beyond Figtree and the data monospace, or weights outside 400–800.
- **Don't** use monospace for labels, headings or decoration.
- **Don't** use bounce or elastic easing.
- **Don't** use the browser's `confirm()` or `alert()`; use the confirm dialog and toasts.
- **Don't** copy the reference app's mascot, brand or name; the mark is the original sprout 🌱.
