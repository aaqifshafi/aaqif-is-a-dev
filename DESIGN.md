# Design System: Aaqif — Design Engineer Portfolio

> Single source of truth for this build. Read it before generating or editing any UI.
> Tokens live in `src/app/globals.css`. The site is a **hybrid**: a clean, spacious,
> modern portfolio (in the spirit of chanhdai.com / creativesky.me) that keeps a few
> deliberate "design-engineer" signatures rather than a full terminal/IDE costume.

## 1. Visual theme & atmosphere

Clean, calm, **single-column** personal portfolio. Modern and tasteful first; personality
second. The few signatures that carry the "builds software" identity: a **Geist Pixel**
wordmark/name, small **mono `//` kickers** above section headings, a **single electric-blue
accent**, an emerald **live-status** color, a ⌘K command menu, a GitHub-style contribution
graph, and a **dithered Kashmir sky** that opens every page (the Pir Panjal under the moon by
night, under the sun by day). A **blueprint grid frames** the page: two dashed hairline rails at the content column's
edges, solid full-bleed rules between sections, and diagonal hatching in the margins beside
each section header. This is structure, deliberately — it is what gives a narrow single column an
architectural read instead of leaving it floating in space. Density stays **low-to-moderate**,
and the frame does the structural work.

- **Whitespace is moderate, never generous: frames hug their content.** A widget (the contribution
  graph, a card's media) sits close to the edge of its frame, with no empty band of padding around
  it, and a section's padding is the only gap between sections.
  Why: too much space reads as unfinished, not calm.
  <!-- 2026-12-06: "It looks like so much space, it doesn't look polished." / earlier: "there is so much padding in this GitHub graph we need to improve that also" -->
- **A reference is a brief, not a template.** When building from something Aaqif shares (a
  screenshot, another site), keep its idea and rebuild it from this site's own parts: `SectionShell`,
  the `//` kicker, the `01` index list, the cards in §4. Add one touch only this site has. Never
  reproduce a reference's layout, structure or copy.
  Why: a Hire Me section copied from a reference was sent back, to be made better in the site's own
  taste and with unique bits.
  <!-- 2026-12-06: "You have completely copied the hire me section I gave you can you make it better according to out taste unique bits" -->

History: this replaced an earlier dense "Monolith Engine" terminal aesthetic (blueprint grid,
line-number gutter, `const x = [ … ];` code-bar section framing, sharp 0px corners, two-column
app shell). All of that was intentionally retired for the calmer, more modern direction. The
grid frame was later reintroduced as deliberate page structure — it is *not* a revival of the
retired gutter or code-bars, which stay banned (§9); it is a single quiet frame around an
otherwise unchanged, calm layout.

## 2. Color & roles

Near-monochrome on **warm neutrals** (stone, not zinc) with **two semantic colors**. Light and dark
both first-class. The warm base is deliberate: brand-colored chips and logos glow on it instead of
clashing with a cold blue-grey.

- **Background / surface ramp:** `--background` → `--surface` → `--surface-container` give depth
  by tonal layering plus 1px `--border` lines. Dark base `#0c0c0b`; light base `#faf8f4` (paper).
- **Text (three steps, no more):** `--primary` (headings/active; warm off-white `#f5f1ea`, never pure `#fff`), `--on-surface` (body), `--on-surface-variant`
  (secondary, ≤65ch), `--outline` (mono meta: dates, tags, issuers, kickers; ≥4.5:1 in
  both themes). Hover/focus borders use `--border-strong`, one step up from `--border`, never
  `--outline`, so meta text can stay legible without brightening every border.
- **Blue — `--accent-blue` `#0070f3`:** the single *interactive/marker* accent — section `//`
  kickers, focus rings, the certifications check, links. <5% of surface.
- **Emerald — `#10b981`:** the *live-status* color only — availability dot, the active-job dot.
  Reserving a separate hue for "live/available" reads instantly and keeps blue meaning "interactive".
- **Scrim — `--scrim`:** the one dim behind dialogs and sheets (a 14% warm dim in light, 50% black
  in dark). A plain dim, never a backdrop blur.
  Why: a blurred backdrop is the glossy legacy look, and it repaints the whole page behind it on
  every frame of the fade.
  <!-- 2026-12-06: ⌘K palette rebuild, "it still follows legacy design" -->
- **Heatmap ramp:** `--heat-0…4` (less → more). Tech-stack glyphs may carry incidental brand tints
  at ≤14px; those are glyph colors, not palette.

## 3. Typography — Geist Mono + Geist Pixel

Loaded via the official `geist` npm package (self-hosted, zero layout shift). **One text voice:**
everything set as text is Geist Mono; Geist Pixel is the display face. Geist Sans is retired from the
UI (it survives only in the generated OG images). `--font-body` and `--font-sans` both point at mono, so
nothing can fall back to a system face.

- **Mono scale, three steps:** `11px` meta (kickers, status line, dates, tags, nav, pills, issuers) ·
  `12px` UI and secondary prose (tech chips, card blurbs, cert titles, the title line) · `13px → 14px`
  lead prose (hero bio, contact intro), `leading-[1.8]`. Keycaps may sit at 10px; nothing else does.
  Adjacent 1px steps (10/11/12/13/14 at once) are banned: they read as inconsistency, not hierarchy.
- **Inline brand chips** in running text are `12px` mono in a `20px` pill (`h-5`), `align-middle`, a
  10% wash of the brand color with a per-theme ink; they sit inside the line, never on top of it.
- **Signature — Geist Pixel Square (`font-pixel`):** used **sparingly, ≥16px** — the `AQ` wordmark,
  the hero name, section titles, case-study and card names. Never at 9–11px.
- **Banned:** Inter; serifs; system-font fallbacks; any family outside Geist Mono / Geist Pixel in UI.

## 4. Layout

- **Single centered column:** `mx-auto max-w-2xl` (~672px), `px-5 sm:px-6`. The footer shares the
  same max-width. Content is left-aligned.
- **No top bar.** The site has few pages, so ⌘K search *is* the navigation (every section, project,
  case study and page is in it). The only chrome is the **control dock** (`control-dock.tsx`): one
  floating glass capsule with Search · sound · theme.
- **Structure:** `SiteHeader` (`SkyScene`, then the dock's **sticky rail**: a zero-height
  `sticky` row at `z-40` holding the dock at the column's right edge, so it sits on the profile row
  under the sky and then holds to the top right as the page scrolls) → `ProfileHeader` (photo
  overlapping the sky's bottom edge, name, status line, bio, contact row) → stacked sections →
  `SiteFooter`. Inner pages show a small photo as the home link in place of the profile.
- **Sky height is a token:** `--sky-h` (9.5rem → 12rem at `sm`) in `globals.css`. The rails start
  at `--sky-h` so the frame never cuts through the scene. Change it there, never in a component.
- **Grid frame:** every block renders a `GridColumn` (`src/components/grid-frame.tsx`) — a centered
  `max-w-2xl` box — and `GridRails` draws the two **dashed** vertical rails that frame them.
  The rails are one absolutely-positioned element spanning `<body>`, not a border per block: a
  dashed border restarts its phase on every element, which would stutter at each section seam.
  Being a body child (not `fixed`) keeps their width on the content width, clear of the scrollbar.
  Rails show at every width. From `md:` they frame the column in the page's margins; below it the
  column is full-bleed, so they sit flush on the viewport edges and frame the screen itself. They sit
  at `z-[45]` — above the dock's sticky rail (`z-40`) so the frame wraps the whole page, below dialogs
  and tooltips (`z-50`).
  A `GridBand` is the full-bleed variant: it hatches the margins (`bg-hatch`, gated to `md:`)
  and lets the column read as a clean window cut through them. Its `border-y` rules stay **solid**,
  so horizontal lines read as structure against the dashed vertical guides. Where a rule crosses a
  rail, a 4px **node square** marks the junction at `z-[46]`, one layer above the rails so a passing
  dash never lightens it, and nudged half a pixel off its box corner so it centres on the *lines*
  rather than the corner (the rules are borders outside the padding box; the rails sit inside the
  column edge). Weight hierarchy, strongest to faintest: `--grid-node` (junctions) →
  `--grid-line` (rails and rules) → `--grid-hatch` (stripes). `bg-rail` and `bg-hatch` are utilities in `globals.css`, whose dash and stripe
  geometry is tuned through the four named knobs in the **GRID FRAME — TUNE HERE** block there
  (`--rail-dash`, `--rail-gap`, `--hatch-line`, `--hatch-gap`). `GridDivider` is a band with
  no content (`h-6`): where a seam carries no heading of its own — above the footer — it renders as
  a **double divider**, rule + hatched strip + rule, instead of a lone hairline.
- **Sections:** each is a `SectionShell` — a `GridBand` carrying a mono `// kicker` (accent-blue)
  over a Geist heading (and, through its `action` slot, a control on the right such as the layout
  toggle), then a `GridColumn` of content. No code-bar framing, no closing brackets.
  Sections butt directly against each other with **no gap**: vertical rhythm lives inside each
  section's own padding, and each band's top border is the divider.
- **Cards:** soft-cornered (`rounded-xl`), 1px `--border`, `bg-surface/40` (`bg-surface` for cards
  that move in a layout morph, so they never show through each other), hover one step up
  (tonal, not shadow). Cards top out at ~14px radius; pills are `rounded-full`. **No** nested cards.
- **Radius:** `--radius: 0.625rem` (10px); shadcn `sm/md/lg/xl` scale derives from it.
- **Nothing is square-cornered.** Tooltips `rounded-lg`; dialogs and the ⌘K palette `rounded-xl`;
  bottom sheets `rounded-t-2xl`;
  menu and list item highlights `rounded-lg`; buttons `rounded-lg`; keycaps (`data-slot="kbd"`)
  `rounded-sm`; buttons inside a field `rounded-md`. `rounded-none` is allowed only on the
  underline-only fields (`Input`, `Textarea`, `InputGroup`), which have no corners to show. ESLint
  enforces it (`no-restricted-syntax` in `eslint.config.mjs`).
  Why: square corners are the retired terminal look and read as unfinished next to rounded cards
  and pills.
  <!-- 2026-12-06: "fix this pointy theme toggle and all give some border radius to this… if we are using more pointy things anywhere else fix there also" -->
- **Tooltips have no arrow.** Popover surface, 1px `--border`, `shadow-(--glass-shadow)`, text-xs;
  a shortcut inside is a `data-slot="kbd"` chip. Restyle `components/ui/tooltip.tsx`, never one call site.
  Why: the arrow was the "pointy" part; an arrowless, rounded tooltip reads cleaner.
  <!-- 2026-12-06: "fix this pointy theme toggle… make it a little bit cleaner" -->

## 5. Signature features

- **Live clock** (`live-clock.tsx`): real local time for `profile.timezone`, mono + `tabular-nums`
  so it never jitters; hydration-safe, ticks each second. In the header status line.
  - **Time gap** (`time-gap.tsx`): right after the header clock, how far it is from the visitor's own
    clock, in `--outline`: `// 5h 30m ahead`, `// 3h 30m behind`, or `// same time as you`. Screen
    readers get it in words ("5 hours 30 minutes ahead of your clock"). The server can't know the
    visitor's timezone, so it renders an empty slot that the browser fills in after hydration. The
    slot is always 19ch wide (the longest text), so the status line never re-wraps when it fills.
    Header only: the Hire me card keeps the bare clock, because the Cal booker already shows slots in
    the visitor's time.
    <!-- 2026-12-11: idea taken from chanhdai.com's `// 1h ahead`; "Do 5" -->
    Why: someone hiring from another timezone can see at a glance whether it's a sensible hour in Kashmir.
- **Availability** (`availability-badge.tsx`): `● Available for work` with a soft pulsing emerald
  dot (`motion-safe:animate-ping`). **Header only** — it is the highest-value signal for the hiring
  audience, so it sits in the first viewport and is not diluted by a second copy in the footer.
- **Visit counter** (`visitor-count.tsx`): `◉ N views` in the footer bottom bar, against the public
  CountAPI instance. One increment per browser session, and it renders *nothing* on failure — a
  third-party ornament must leave no trace when it breaks. It owns its own separator (side set by
  the `separator` prop) because the parent cannot know whether it will render.
- **Magnetic** (`magnetic.tsx`): spring-smoothed pointer pull on contact chips; **fine-pointer only**
  and disabled under reduced motion.
- **⌘K palette** (`command-menu.tsx` opens it, `command-palette.tsx` is the list; built on
  `ui/command`, `ui/dialog`, `ui/drawer`). It is the site's navigation, and it should feel like the
  platform's own search, not a web modal:
  - **Wide screens (≥48rem):** a Spotlight-style panel near the top (`top-[max(4.5rem,14vh)]`,
    `max-w-xl`, `rounded-xl`). Its top edge never moves; the list's height follows the results
    (`--cmdk-list-height`); a footer names what Enter will do (`Open site ↵`). **Phones:** a Vaul
    bottom sheet at 85dvh with a grabber, a filled search field and a Cancel button, like iOS search.
  - **Rows:** 40px (44px on touch), a 24px tile for the icon (a project's logo blooms to its brand
    color while its row is selected: `WorkLogoTile bloomOn="selected"`), the label, then a quiet
    11px detail that shows in full or not at all (it wraps onto a clipped second line, never
    squeezing the label into an ellipsis). Group labels are sentence case, 11px `--outline`, and hold
    to the top of the list while their rows scroll under; the list's top scroll padding equals a
    label's height so the arrow keys never park a row beneath one. Selection is one tonal step
    (`bg-primary/6`), pressed one more.
  - **Search** matches the start of words, as Spotlight does (`match` in `command-palette.tsx`),
    never cmdk's fuzzy subsequence; the group holding the best match leads, so its top row is what
    Enter (or the phone keyboard's Go key) opens.
  - **Phone:** the field waits for a tap, so the keyboard doesn't cover the list on open; while
    browsing no row is highlighted (a row darkens only while pressed); with a query the top hit is.
  - **Focus:** closing returns focus to what had it before opening (the Search button when it was
    clicked or tapped), or to the section a jump landed on. The Search tooltip stays off while the
    palette is open and for 800ms after (`useSearchTip` in `control-dock.tsx`).
  Why: the old palette was the stock shadcn dialog (uppercase tracked labels, square corners, an
  underline field, a blurred backdrop) at every width, which read as a web modal on a phone.
  <!-- 2026-12-06: "This doesn't feel native at all. We have to make it feel native. And loooks like it still follows legacy design bring it to life make it feel native" -->
- **Contribution heatmap** is sized to fit the column (9px cells, 2px gaps) and opens scrolled to
  the latest week when it does overflow.
- **Kashmir sky** (`sky-scene.tsx`, drawn by `src/lib/dither/kashmir-sky.ts`): procedural,
  seeded, no image assets. Ordered (8×8 Bayer) dithering (`src/lib/dither/bayer.ts`): every layer
  is a tone map, and a dot is inked where its tone beats the fixed Bayer threshold, so gradients
  read as clean graduated texture and nothing shimmers when a layer moves. Each dot is a whole
  number of device pixels (3 on retina, 2 otherwise), upscaled with `image-rendering: pixelated`.
  Ink is `--primary` and bodies are the page color, so both themes come free; a theme flip
  repaints before the view-transition snapshot. A layer can also set its ink strength per dot
  (`alpha` as a `Float32Array` in `bayer.ts`): that is how a crest fades on its shaded side and
  valley mist sits dimmer than snow.
  - Night, a stippled nocturne: a crescent moon in a soft glow (a faint line keeps its dark side
    round), faces turned to the moon lit and their crests bright, crests dimming on the shaded
    flanks, mist glowing in the valleys, the near ridge a black silhouette with deodars, stars on
    three layers (two twinkle out of phase), the odd shooting star.
    <!-- 2026-12-06: "in Dark the mountains etc looks very bad"; then "https://backgrounds.supply/wallpapers/nocturne Try taking inspiration from this" -->
  - Day, an aquatint: shaded faces washed in and fading into haze, snow caps on the high peaks,
    inked deodars on the near ridge, the sun as a ring with eight rays (the toggle's icon), and
    outline clouds drifting across, starting clear of the sun.
  - **Crests are always full tone**, an unbroken outline (a dot is crest when the dot above or
    beside it is sky). Dim a crest with per-dot ink, never by lowering its tone.
    Why: a crest tone under the Bayer threshold breaks the line into dashes.
  - Avoid flat low tones over large areas: Bayer turns them into an even mesh of dots. Shade with
    gradients, or leave the area bare. A glow falls off as a gaussian; a long, low tail turns boxy.
  - Never let a tone boundary run straight down a slope: Bayer lines its sparse dots up into
    vertical seams. Slant and wander it (the spur lean in `lightOf`).
  - **The moon and the sun are a second theme toggle, and show it.** A floating hint
    (`// lights on` at night, `// lights off` by day; see Floating hints, below) points a pixel arrow
    at the orb 1.8s after the sky comes into view, and stays. Pointing at the orb also brings up its
    halo (night) or longer rays (day) after the 140ms hover delay. A click grows the new theme out of
    the orb.
    Why: nothing showed that the orb switches the theme.
    <!-- 2026-12-06: "we can have something to show moon and sun can turn things into dark and light mode" -->
    <!-- 2026-12-13: the hover-only "Lights on" label and its once-per-visitor cue (`sky-cue-seen`) were replaced by the floating hint, which never goes away: "The hints should no go away" -->
- **Floating hints** (`floating-hint.tsx`): anything you can click, drag or hover that doesn't look
  like a control carries a `FloatingHint`, a `// note` with a pixel arrow pointing at it. Today that
  is the moon/sun, the name, the santoor strings (the hatched margins of the band under the header)
  and the resident. The note says what to do (`// hover over my name`, `// drag across the
  strings`), and the thing reacts visibly the first time it's tried. A hint shows on every visit,
  however often its thing is used: never hide one after use and never store a "seen" flag. The one
  exception is the resident's, which fades while the resident has walked off and draws again on
  return (its `ready` prop). Being in ⌘K alone doesn't make a feature discoverable.
  Why: otherwise people can't know the thing exists, and one that doesn't react when tried can't be
  understood.
  <!-- 2026-12-10: "how will people know there is something like that exists"; 2026-12-12: "Add those floating arrow hints for whatever we can", "I couldn't understand that bunny thing you have added what to do with that that's not moving. I tried everything nothing changed with that."; 2026-12-13: "The hints should no go away" -->
- **Liquid glass** (`glass` utility + `--glass-*` tokens): translucent fill, backdrop blur+saturate,
  inset edge highlights, a masked gradient rim and a faint sheen. Used for the control dock only.
  - **Frosted, never glossy:** the fill is at least 74% opaque (`--glass-fill`), the backdrop is at
    most `blur(12px) saturate(120%)`, and the sheen is at most 0.16 (light) / 0.035 (dark). Tune only
    the `--glass-*` tokens in `globals.css`, never per component.
    Why: more transparency, saturation or sheen reads as glossy.
    <!-- 2026-12-06: "the search thing and other buttons you added, it's too glossy. Give it a little bit less glassy." -->
  Never on something that moves every frame (the hover preview): backdrop blur would repaint each
  frame. The element must be positioned.
- **List / grid views** (`view-mode.tsx`, `work-collection.tsx`, `cert-collection.tsx`): Work and
  Certifications each have a layout toggle in their title band (a radio group: arrow keys move,
  Tab lands on the checked option). List is the default. Work's grid is one large card per row, led by
  its product clip; Certifications' grid shows the certificates themselves (real scans and exports in
  `public/assets/certs`, one per `Certification.image`), each captioned with title, issuer and year.
  Never stand in a drawn or placeholder card for a real credential.
  - **A layout toggle's icon shows the layout it opens:** `ViewToggle grid="rows"` for one card per
    row, the tiles glyph (default) only for a real multi-column grid.
    Why: a tiles icon that opens a single column misleads.
    <!-- 2026-12-06: "The icons also should be like that" (the list/grid toggle) -->
- **Hover preview** (`hover-preview.tsx`): a small window (title bar with the site's host or the
  issuer, then the clip or document) trails the pointer beside the hovered item. Fine pointers
  only; keyboard focus opens it beside the focused item. Content mounts on first hover and only the
  item on show plays its clip. Decorative (`aria-hidden`).
  - **One window wherever a project is named:** Work's rows (list view) and the product chips in
    the bio's "Currently building" line both go through `WorkHoverPreview` (`work-preview.tsx`);
    anything inside marked `data-preview-id={slug}` opens it. Never a second kind of hover card.
    Why: the bio's chips had their own hover card, which didn't match Work's window.
    <!-- 2026-12-06: "we are using different hover window in currently building line in the bio. Use the same as we have used in work and other places." -->
- **One component per job.** When the same action or element appears in more than one place, every
  instance uses the one existing component, never a lookalike. Copying text goes through `useCopy`
  (`src/hooks/use-copy.ts`) with a `status`, so the dock island (the control dock's status capsule,
  `dock-island.tsx`; `announce` in `src/lib/dock-status.ts`) confirms it. Other status changes, like
  sound on/off, announce there too. Project previews go through `WorkHoverPreview` (above). ESLint
  allows `navigator.clipboard` only inside `use-copy.ts`.
  Why: the Hire Me copy button confirmed differently from the header's email pill, and the bio's
  chips had their own hover card. Both were sent back to match the original.
  <!-- 2026-12-11: "Copy button from the Hire me section why is that not doing same dynamic island action"; 2026-12-06: "we are using different hover window in currently building line in the bio. Use the same as we have used in work and other places." -->
- **The profile photo follows the theme** (`avatar-image.tsx`): `profile.photo` is the portrait for
  the dark theme and `profile.photoLight` one made for the paper background. The swap is CSS on the
  `dark` class with both preloaded, so the right photo is there from the first paint and changes
  inside the theme reveal. The photo is cropped square: keep the face in the centre square. While
  `photoLight` is `null`, both themes show `photo`.
  Why: the dark portrait looked heavy in the light theme.
  <!-- 2026-12-06: "main goal is to switch based on theme cuz current one looks very bad in light mode as it's dark" -->
  - **Never make a version of the photo yourself:** no regrade, cut-out, filter, halftone, dither or
    generated portrait. `photoLight` is only ever a photo Aaqif supplies; until then both themes show
    `photo`. When an image can't be made polished, say so first and hand over a prompt for GPT or
    Gemini instead.
    Why: a daylight regrade and a dot portrait made from the photo were both rejected, and Aaqif had
    asked for a prompt rather than a weak attempt.
    <!-- 2026-12-06: "if you are not good at generating images give me the prompt to give GPT or gemini"; on the regrade: "Not nice at all"; on the dot portrait: "For now keep the old image only. This is very bad… I'll give you a new picture later." -->
- **Hire Me** (`hire-me.tsx` + `hire-actions.tsx`): a one-line lead, what working together looks like
  as a numbered list in the site's `01` index style, then one card: a status line (availability dot,
  location and the live time) over two action rows, **Copy email** (`E`) and **Book a call** (`B`).
  The keys work from anywhere on the page, like `T` and `M`, and show a keycap only where there's a
  keyboard. Copy lives in `hire` in `portfolio-data.ts`. No pricing, and **no message form**: email
  and a booked call are what people hiring use, and a form adds a backend for nothing.

## 6. Motion

- Shared values in `src/lib/motion.ts`; app-wide `MotionProvider` (`reducedMotion="user"`). The CSS
  guard in `globals.css` is the no-JS fallback.
- Principles (Emil Kowalski): transform/opacity/blur only; UI durations <300ms (one exception:
  hover-opened floating windows, below, open over ~340ms on request; don't speed them back up); ease-out for
  entrances (`--ease-snappy` = `cubic-bezier(0.23,1,0.32,1)`); exits faster than enters; springs for
  the magnetic/“alive” bits; **never** animate the ⌘K keyboard action; press feedback `active:scale-[0.97]`.
- **Every animation can be interrupted.** A click, tap, key or hover during an animation takes
  effect at once, and the motion turns around from where it is. Never make input wait for an
  animation to finish, and never use keyframes for anything that can be triggered again before it
  ends (toggles, the dock island, hover states): use transitions or springs, which retarget.
  Why (inferred, not yet confirmed by Aaqif): a page that ignores you until its motion ends feels
  slow and broken.
  <!-- 2026-12-10: "most importantly we need to /interrupt-ui wherever it's possible in the app every where" -->
- Page-load: a coordinated boot cascade (`bootDelay` in motion.ts) reveals profile → dock →
  status line → bio → contact row. On scroll: gentle `Reveal` (rise+fade+de-blur), tech-pill stagger, heatmap wave. Every
  effect has a reduced-motion path (collapse to instant/opacity; content always visible).
- Sky: painted once per size and theme; nothing runs per frame on the main thread. Layers fade in
  once (700ms) and the ranges settle into place back to front. All motion is CSS on the compositor:
  the layers sink at different rates as the page scrolls (`sky-depth`, a scroll-driven animation:
  the moon sets behind the ridges), two star layers twinkle (`sky-twinkle`), clouds drift
  (`sky-drift`), a meteor crosses now and then (`sky-meteor`). Reduced motion: no parallax, and the
  global rule ends every loop on a still frame. The orb's halo or rays fade in over 200ms after the
  140ms hover delay and start leaving the moment the pointer does. Touch has no hover, so there the
  orb's floating hint does the job.
- Theme switch: a circular View Transitions reveal (1s) that grows out of the control that was
  clicked, the dock's toggle or the sky's orb (`setThemeWithTransition(setTheme, next, origin)`
  with `centreOf(element)`); `T` and ⌘K grow it from the centre. Mask size and position animate
  together so the circle stays centred on its origin. Reduced motion: instant swap.
- List ↔ grid morph: every item is the same element in both layouts, so it travels and resizes to
  its new place (Motion `layout`, radius corrected through `style`); headers slide unscaled
  (`layout="position"`); grid-only content fades in late and clears almost at once
  (`popLayout`); the section's height follows on the same curve (`useHeightMorph`, WAAPI) so the
  page below glides. One shared timing: `morph` (450ms, `--ease-drawer`); the toggle's thumb uses it
  too. Reduced motion: instant swap.
- **⌘K palette:** opened with a click, the panel settles in from 97% and 4px up while its scrim
  fades (200ms, `--ease-snappy`) and leaves faster (150ms); opened or closed from the keyboard (⌘K,
  Enter or Space on the trigger, Esc, Enter on a row) it appears and goes at once. One entrance per
  container: rows never stagger in, and the selection highlight jumps, never slides. The phone
  sheet is Vaul's own motion (500ms on `--ease-drawer`, following the finger, the scrim fading
  with it). Reuse `--animate-palette-*` and `--animate-scrim-*` in `globals.css`. Reduced motion:
  the global rule makes all of it instant.
  Why: a keyboard tool used many times a day shouldn't make its user wait, and a stagger slows
  every use after the first.
  <!-- 2026-12-06: /choreograph on the ⌘K palette, "make it feel native" -->
- **Anything that opens on hover and floats near the pointer** (preview windows, hover cards) waits
  at least 140ms before opening, opens over ~340ms, and trails the pointer on the `preview.follow`
  spring, never tracking it 1:1. Reuse `preview` from `src/lib/motion.ts`; don't invent new values.
  Why: fast tracking and an instant open feel twitchy.
  <!-- 2026-12-06: "the hover window should have a little bit of delay, it's too fast moving… it's coming too fast. Increase the delay a bit." -->
- Hover preview: drifts after the pointer on a soft, critically damped spring (`preview.follow`,
  about a third of a second behind). It waits 140ms before opening (a quick sweep across the list
  doesn't flash it), then opens over 340ms from the side nearest the pointer (scale 0.92 + 4px blur
  → 1); it closes at once in 180ms. Between rows (gaps included) it stays up and crossfades its
  content (280ms). Reduced motion: no spring, opacity only.
- **Feedback: every clickable control shows a pointer and makes a sound on click.** `cursor: pointer`
  comes from the global rule in `globals.css` (`@layer base`); never override it with
  `cursor-default` on something clickable. The sound comes from `sound()` / `play()` in
  `@/lib/sound`. A toggle sounds both ways (rising on, falling off).
  Why: a silent control, or one with the arrow cursor, feels broken next to the ones that respond.
  <!-- 2026-12-06: "these buttons should get pointer sound" -->
- **Sounds play on click or press only, never on hover.**
  Why: people found hover sounds noisy.
  <!-- commit ae4f8e1: "remove hover sounds everywhere (feedback: people found them noisy)" -->

## 7. Responsive

- Mobile-first. Single column throughout. Touch targets ≥44px. The dock is the same capsule at
  every width. Touch screens get the taller buttons and no ⌘K hint at any width; the compact dock
  with the ⌘K hint is for a mouse or trackpad from `md` up (`md:pointer-fine:`), so an iPad gets the
  phone's dock.
  - A control that draws smaller than 44px gets the `tap-target` utility (`globals.css`): on a
    coarse pointer an invisible `::before` grows its hit area to 44 × 44 around its centre, and
    nothing changes how it looks. Controls side by side (dock buttons, rows of chips) use
    `tap-target-y`, 44px tall at their own width, so a tap never lands on the neighbour. Rows of
    chips 8px apart share the gap between them, so there's no dead zone; the upper row's area comes
    to about 38px. The control must be positioned and must not draw with `::before`. Links inside
    running text are exempt.
- **Text fields are 16px wherever they can be tapped.** iOS zooms into anything smaller and doesn't
  zoom back out; never "fix" that with `maximum-scale` or `user-scalable=no`. The ⌘K field is 16px at
  every width. `ui/input` and `ui/textarea` (unused today) step down to 14px from `md`, which an
  iPad would zoom into: step them down with `pointer-fine:` instead when they're first used.
- **Sheets (Vaul) pin the page on iOS** while open and scroll it back on close. Keep the
  `html:has([data-vaul-drawer]) { scroll-behavior: auto }` rule in `globals.css`, or that restore
  glides; an action that moves the page from a sheet runs after it closes (`close(then)` in
  `command-menu.tsx` waits two frames).
- The sky recomposes on narrow widths (moon and hero peak move in, fewer clouds and bright stars).
- Grids: Work is one large card per row at every width (its toggle shows a rows glyph, not tiles); Certifications two, then three. No hover preview
  on touch. Work opens in its card view (`ViewModeProvider defaultMode="grid"`); Certifications
  opens as a list.
  <!-- 2026-12-06: "Change this the default view to this" (Work, the large video cards) -->

- **Cards led by a video or screenshot run the full column width, one per row, at every width.**
  Multi-column grids are only for small, text-light tiles (the certificate scans).
  Why: the clip is the content; two-up in the ~672px column shrinks it to ~300px.
  <!-- 2026-12-06: "I think the grid mode should be like this", then chose one card per row over two-column options -->
- Headlines scale via `clamp()`/responsive steps; body ≥16px. No horizontal overflow (heatmap keeps
  its own `overflow-x-auto`). Test 360 / 768 / 1280 / 1440.

## 8. Routes

- Every route renders `SiteHeader` + content + `SiteFooter`, so every page opens under the sky,
  even the sparse ones.
- `/` → `PortfolioShell` (`ProfileHeader` + `Workspace`: `TechStack`, `ContributionsHeatmap`,
  `Work`, `Certifications`, `Reading`, `Contact` (Hire Me)).
- `/work/[slug]` → case study (header, media, product, what I built, stack).
- **Work cards link out.** A Work card opens the live product in a new tab (`liveUrl`); only a
  project with no live site opens its `/work/[slug]` case study. Case studies are reached from ⌘K's
  "Case studies" rows and their own "Work" back link; the view-transition morph between a card and
  its case study plays only on those routes and on browser back. Keep it this way until Aaqif says
  the cards should open the case studies.
  Why: the cards stay as they are in production; opening the case study from a card is "not needed
  for now".
  <!-- 2026-12-11: "make sure we keep the click as links for now as it is in prod instead of going to case study page as that's not needed for now" -->
- `/blog` → terminal-window placeholder card (the one place the terminal motif still earns its keep).
- Any other path → the 404 (`NotFoundSection`): one `SectionShell` whose title is the page's `h1`
  (`titleAs="h1"`), a line of explanation and a link home.
- There are no nav links: ⌘K search reaches every section, project, case study and page.

## 9. Anti-patterns (banned)

No emojis. No Inter/serif. No second styling system or font family outside Geist. No gradient display
text. No nested cards. No over-rounding (cards ≤14px), and no square corners either (`rounded-none`
only on underline-only fields). No tooltip arrows. No hover sounds. No glossy glass. No reviving the line-number gutter, `const=[]`
section bars, or the two-column app shell. No em dashes in copy (ESLint enforces it in `src`). Keep
the accent discipline: blue = interactive, emerald = live status, everything else neutral. No
section copied from a reference. No floating hint that hides after use. No made-up versions of the
profile photo. No second component for a job one already does.

## 10. Copy

- **Where Aaqif is based: Kashmir and Bengaluru, working remotely with teams anywhere.** Copy that
  says where Aaqif is (bio, status line, `llms.txt`, share text, the GitHub README) names both places
  and the remote work, like the README's `Kashmir ↔ Bengaluru, shipping with teams anywhere`. Never
  Kashmir alone. The Kashmir sky and its scene are design, not a location claim, and stay.
  Why: copy shouldn't make it "feel like I am rigid to Kashmir only"; Kashmir is part of the
  identity, not all of it.
  <!-- 2026-12-09 (GitHub README): "Kashmir India is fine but somewhere I need to mention that I am often in Bangalore … it shouldn't feel like I am rigid to Kashmir only working remote only. Mention it in a cooler sense. Don't make Kashmir my identity, just a part of it." -->
- **Stack and skills lists name only tools Aaqif listed or confirmed** (`TechStack`, case-study
  stacks, `llms.txt`, the README). Never add one to round out a set or to stand in for a missing
  icon.
  Why: Three.js was added to the README to fill a gap in an icon set, and Aaqif doesn't know it
  well enough to list it.
  <!-- 2026-12-09: "remove 3js? I don't know that completely. That's completely claw generated." -->
- **Describe a product in its own words.** Before writing a line about one of Aaqif's products
  (Designfolio, People of Bengaluru, Tapaway, Gistr), read that product's own site or repo copy and
  reuse its wording. Never describe a product from memory or add details its copy doesn't state.
  Why: Aaqif asked for the products to be described the way their own copy describes them.
  <!-- 2026-12-09: "Do you have the repository access? Just see what we are saying, writing in copies." -->
