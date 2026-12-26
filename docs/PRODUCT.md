# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Web is the current prototype; the confirmed long-term destination is native iOS and Android apps. Design decisions on web should not assume web-only affordances (hover, wide screens, keyboard) as the primary path.

## Users

People who have tried planners and productivity apps and abandoned them because they felt like too much: too many screens, too much setup, too much to maintain. This includes people with ADHD, but ADHD is not the explicit focus and the product does not name or market itself around it.

Their job: get what is in their head out and into one place, see what today asks of them, and keep a few routines going without the tool itself becoming another obligation.

## Product Purpose

Khrion is a personal planner built from modules (tasks, calendar, habits, notes, reminders, medication, pomodoro, goals, journal, library, gym) that the user turns on only when they need them. Everything the enabled modules produce converges into a single daily view.

Success means the user keeps opening it: the planner stays small enough to not be abandoned, and grows only as the user chooses.

## Positioning

These three are the confirmed differentiators and must be preserved by any future work:

1. **Modules on demand.** Start with little; activate only what you need. What is not enabled does not exist in the interface (no disabled tabs, no empty sections for unused features).
2. **One list: Hoy.** Items from every module (tasks, events, habits, reminders, doses, workouts) appear together in one daily view instead of being split per app section.
3. **Private and local.** Data lives on the device. An account is optional and only for syncing between devices.

## Operating Context

- Used mostly on a phone, in short bursts throughout the day: capturing something quickly, checking what is next, ticking things off.
- Capture happens three ways: free text in natural language ("¿Qué tienes en mente?"), the + quick-add sheet, and inside each module.
- Navigation is three fixed destinations: Hoy · + · Módulos. Módulos holds the user's modules and "Añadir más" to activate new ones; Ajustes hangs off Módulos.
- Reminders and medication alerts rely on notifications; on web they only fire while the tab is open.

## Capabilities and Constraints

- Natural-language capture (Spanish and English) turns text into drafts (event, task, habit, reminder, note) shown for review; nothing is saved until the user approves. This exists and works, but the user did not list it as a core differentiator; treat it as a capture method, not the product's identity.
- When a draft's ideal module is not enabled, it is saved in a compatible one (e.g. reminder → task) or the user is offered to activate the module.
- Calendar imports and exports .ics (Apple Calendar / Google Calendar interop by file, no live sync yet).
- Medication: schedules, dose logging (taken/skipped), adherence history. Not medical advice.
- All state is in browser localStorage under `khrion:*` keys; export/import JSON backup in Ajustes.
- Voice dictation was deliberately removed; do not reintroduce it without asking.
- Undecided: accounts and sync, monetization (free vs. Pro), widgets, language strategy (UI is Spanish today; whether English UI ships is open).

## Brand Commitments

- Name: **Khrion**.
- Assistant/avatar: an original sprout mark (not the reference app's mascot). Do not copy the reference app's brand, mascot, or name.
- UI copy is Spanish, informal "tú", short and warm ("Nada por aquí. Respira", "Revisa antes de guardar").

## Evidence on Hand

- No real users, testimonials, metrics, pricing, or press. Do not fabricate any.
- Reference material: screenshots and text from a Reddit post (r/ProductivityApps, "I have ADHD and every planner felt like too much") used as UX inspiration only.

## Product Principles

1. **Less by default.** Every screen, option, and module must earn its place; adding is always the user's choice.
2. **Today first.** The question the product answers first is "what does today ask of me?"; everything else is one step away.
3. **Nothing happens behind your back.** Automated interpretation is always previewed and approved; removing a module keeps its data.
4. **Forgiving, not judging.** Missed days and unfinished items are not punished; streaks and progress encourage without shaming.
5. **Your data stays yours.** Local first; sync is opt-in.

## Accessibility & Inclusion

- Target WCAG 2.2 AA (contrast, visible focus, labelled controls, touch targets).
- Low cognitive load matters for the core audience: few choices per screen, plain language, no reliance on memory between screens.
