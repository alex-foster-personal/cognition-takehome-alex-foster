# Design assets v2: internal-tools design language for the Meridian KYC review queue

Research date: Thu 20 Aug 2026. Supersedes `design-assets.md` (the Cognition marketing-site brief).

Purpose: restyle the KYC review queue so it reads as an internal tool built inside a financial
institution, not as a startup marketing site. Audience is a fintech VP of Engineering who has
seen the real thing.

---

## 1. VERDICT

**Mimic J.P. Morgan's Salt design system.** Goldman Sachs fails the recency bar and Salt passes
it decisively. Salt is J.P. Morgan's open-source design system, self-described as built to
"create exceptional digital experiences across lines of business," with the default theme aimed
at "CIB digital applications" (Corporate and Investment Bank), which is precisely the
data-dense, high-density-grid, review-queue genre this app lives in
([saltdesignsystem.com/salt/index](https://www.saltdesignsystem.com/salt/index),
[/salt/themes/index](https://www.saltdesignsystem.com/salt/themes/index)). Recency is not
close: `@salt-ds/core@1.70.0` and `@salt-ds/theme@1.45.0` both published **Wed 19 Aug 2026**,
one day before this research, per the npm registry (`registry.npmjs.org/@salt-ds/core`,
`time["1.70.0"] = 2026-08-19T20:04:08Z`) and the
[GitHub releases page](https://github.com/jpmorganchase/salt-ds/releases); the prior release
train was Fri 7 Aug 2026 (`core@1.69.0`, `theme@1.44.0`), so this is a live, weekly-cadence
project, not an abandoned artifact. Goldman, by contrast, has withdrawn its public design
system: `https://design.gs.com/` now returns HTTP 200 serving the plain goldmansachs.com
marketing homepage (`<title>Home | Goldman Sachs</title>`, canonical
`https://www.goldmansachs.com`) with no design-system content, the
`developer.gs.com/blog/posts/engineering-principles-of-the-gs-design-system` post no longer
resolves (curl exit 000), and none of the GS UI Toolkit packages
(`@gs-ux-uitoolkit-react/*`, `@gs-ux-uitoolkit-common/design-system`) exist on the public npm
registry, so the GS UI Toolkit is internal-only and unverifiable. Independent write-ups
corroborate the withdrawal ([designsystems.surf/design-systems/goldmansachs](https://designsystems.surf/design-systems/goldmansachs)).
On the "not ugly" test Salt also wins: the default theme is light mode, sharp-cornered, blue
accent, Open Sans, with a restrained gray/blue neutral ramp and a genuinely modern refreshed
token layer (`theme-next`), so it reads as considered restraint rather than as a 2014
enterprise portal. No fallback firm is needed.

---

## 2. Design tokens to apply

All values below are read directly from the Salt source of truth at
`github.com/jpmorganchase/salt-ds`, `packages/theme/css/next/**` and
`packages/theme/css/foundations/**`, on `main` as of Thu 20 Aug 2026. Salt stores color as RGB
triples; hexes here are converted from those exact triples.

### 2.1 Defaults that define the character

From `packages/core/src/salt-provider/SaltProvider.tsx`
([source](https://github.com/jpmorganchase/salt-ds/blob/main/packages/core/src/salt-provider/SaltProvider.tsx)):

| Setting      | Salt default         | Constant                             |
| ------------ | -------------------- | ------------------------------------ |
| Mode         | **light**            | `DEFAULT_MODE = "light"`             |
| Density      | **medium**           | `DEFAULT_DENSITY = "medium"`         |
| Corner       | **sharp** (radius 0) | `DEFAULT_CORNER: Corner = "sharp"`   |
| Accent       | **blue**             | `DEFAULT_ACCENT: Accent = "blue"`    |
| Heading font | Open Sans            | `DEFAULT_HEADING_FONT = "Open Sans"` |
| Action font  | Open Sans            | `DEFAULT_ACTION_FONT = "Open Sans"`  |

Light default, sharp corners, blue accent. That triple is the whole aesthetic thesis. Keep it.

### 2.2 Background and surface (light mode)

`packages/theme/css/next/foundations/color.css` and `next/palette/background.css`:

| Role                              | Salt token                            | Salt name | Hex       |
| --------------------------------- | ------------------------------------- | --------- | --------- |
| Surface / cards / grid body       | `--salt-palette-background-primary`   | snow      | `#FFFFFF` |
| Page background / secondary panel | `--salt-palette-background-secondary` | marble    | `#F5F7F8` |
| Tertiary panel (rare)             | `--salt-palette-background-tertiary`  | limestone | `#FAF8F2` |
| Inert chrome fill                 | (foundation only)                     | titanium  | `#E2E4E5` |

Dark mode equivalents, if you add the toggle: jet `#101820` (primary), granite `#1A2229`
(secondary), leather `#26292B` (tertiary).

Note the inversion versus a typical startup app: in Salt the **page** is the gray (`#F5F7F8`)
and the **data surface** is pure white. That reads as bank software instantly.

### 2.3 Ink (foreground)

`next/palette/foreground.css`, `next/characteristics/content.css`:

| Role                          | Salt token                                       | Hex (light)            |
| ----------------------------- | ------------------------------------------------ | ---------------------- |
| Primary text                  | `--salt-content-primary-foreground`              | `#000000` (true black) |
| Secondary text / grid headers | `--salt-content-secondary-foreground` (gray-700) | `#4C5157`              |
| Accent text / links           | `--salt-content-accent-foreground` (blue-600)    | `#005EA6`              |
| Attention text                | `--salt-content-attention-foreground` (red-600)  | `#BA1729`              |
| Visited link                  | purple-800                                       | `#491552`              |

Salt uses **true black** for primary ink in light mode, not a softened near-black. That is a
deliberate density/legibility choice and part of the look.

### 2.4 Neutral ramp

`next/foundations/color.css`, gray scale:

`#E6E9EB` (100) / `#D3D5D8` (200) / `#B1B5B9` (300) / `#91959A` (400) / `#72777D` (500) /
`#5F646A` (600) / `#4C5157` (700) / `#3A3F44` (800) / `#292E33` (900)

### 2.5 Accent (blue)

`next/palette/accent.css` with `data-accent="blue"`:

`#EAF6FF` (100, weakest) / `#C7DEFF` (200, weaker) / `#9ABDF5` (300) / `#669CE8` (400, weak) /
**`#0078CF` (500, the accent)** / `#005EA6` (600, strong) / `#00457E` (700, stronger) /
`#002D59` (800, strongest)

Selection and hover in grids derive from this: row hover = accent-weakest `#EAF6FF`, row
selected = accent-weaker `#C7DEFF` (`next/characteristics/selectable.css`).

### 2.6 Semantic colors: approve / reject / escalate / risk

`next/palette/positive.css`, `negative.css`, `warning.css`, `info.css`, and
`next/characteristics/status.css`. Salt's convention is three tiers per sentiment: a `-weakest`
background, a `-strong` informative foreground, and the base for borders and decorative marks.

| Meaning            | App usage                 | Background (`-weakest`) | Border (base)        | Text (`-strong`)     |
| ------------------ | ------------------------- | ----------------------- | -------------------- | -------------------- |
| Positive / success | **Approve**, low risk     | green-100 `#EAF5F2`     | green-500 `#00875D`  | green-600 `#006B48`  |
| Negative / error   | **Reject**, high risk     | red-100 `#FFECEA`       | red-500 `#E52135`    | red-600 `#BA1729`    |
| Warning            | **Escalate**, medium risk | orange-100 `#FFECD9`    | orange-500 `#C75300` | orange-600 `#9E4200` |
| Info               | Pending, in review        | blue-100 `#EAF6FF`      | blue-500 `#0078CF`   | blue-600 `#005EA6`   |
| Neutral            | Unassigned, closed        | gray-100 `#E6E9EB`      | gray-500 `#72777D`   | gray-600 `#5F646A`   |

Two things worth copying exactly. First, Salt's warning color is a **burnt orange** `#C75300`,
not a yellow and not an amber. Yellow is the tell of a consumer app; orange is what risk
tooling uses. Second, Salt's green `#00875D` is a deep teal-leaning green, not the
`#16A34A` Tailwind default, and its red `#E52135` is a saturated signal red rather than a
rose. Using the Tailwind defaults here is the single most detectable giveaway.

Salt also defines whole-row status tints for grids, which map perfectly onto a review queue
(`packages/ag-grid-theme/css/parts/ag-row.css` defines `.error-row`, `.warning-row`,
`.success-row`, each setting `--ag-background-color` to the matching `--salt-status-*-background`).

### 2.7 Typography

`packages/theme/css/foundations/typography.css` and `next/characteristics/text.css`:

- Body and headings: **Open Sans** (`--salt-typography-fontFamily-openSans`). Free on Google
  Fonts, so loadable with no licensing problem.
- Code and numerics: **PT Mono** (`--salt-typography-fontFamily-ptMono`). Also on Google Fonts.
- Amplitude is Salt's alternate brand face and is **JPMC-internal only** (the docs direct
  employees to Self Service, "JPMC Brand Fonts"), so it is not available to us and must not be
  used ([saltdesignsystem.com/salt/foundations/typography](https://www.saltdesignsystem.com/salt/foundations/typography)).

Weights: light 300, regular 400, medium 500, semiBold 600, bold 700, extraBold 800. Body is
regular 400; strong body and headings are semiBold 600; the "action" style (buttons) is
semiBold 600, **uppercase, letter-spacing 0.6px, center-aligned**
(`--salt-text-action-textTransform: uppercase`, `--salt-text-action-letterSpacing: 0.6px`).
That uppercase button convention is a strong, cheap signal of the genre.

Line height is 1.3x font size across all styles, and letter-spacing is `0` for body.

Font sizes by density (from `next/characteristics/text.css`):

| Style                         | high | **medium (default)** | low  |
| ----------------------------- | ---- | -------------------- | ---- |
| Body (`--salt-text-fontSize`) | 11px | **12px**             | 14px |
| Label                         | 10px | **11px**             | 12px |
| H4                            | 11px | **12px**             | 14px |
| H3                            | 12px | **14px**             | 18px |
| H2                            | 14px | **18px**             | 24px |
| H1                            | 18px | **24px**             | 32px |
| Notation (badges, footnotes)  | 8px  | **10px**             | 12px |

12px body is the default and it is a deliberate choice: bank internal tools run small so more
rows fit. Do not inflate to 14px or 16px "for readability" -- that is the marketing-site instinct
and it destroys the effect.

### 2.8 Density and spacing character

`packages/theme/css/foundations/spacing.css` and `size.css`. Salt scales everything off a
single 4px-grid base unit that changes with density:

| Density              | `--salt-spacing-100` | `--salt-size-base` | `--salt-size-icon` |
| -------------------- | -------------------- | ------------------ | ------------------ |
| high                 | 4px                  | 20px               | 10px               |
| **medium (default)** | **8px**              | **28px**           | **12px**           |
| low                  | 12px                 | 36px               | 14px               |
| touch / mobile       | 16px                 | 44px               | 16px               |

Every other spacing step is a multiple: `-25` = 0.25x, `-50` = 0.5x, `-75` = 0.75x, `-150` =
1.5x, up to `-950` = 9.5x. There is also a density-invariant `--salt-spacing-fixed-100..1200`
ladder at literal 1px..12px for hairlines and micro-offsets.

Practical translation at medium density: 8px is the unit. Gutters 16px, section padding 16px,
cell padding 8px, hairline 1px. This is roughly **half** the whitespace of a default Tailwind
app. Tightening the spacing is doing most of the work.

### 2.9 Border radius character

`packages/theme/css/next/palette/corner.css` and `foundations/curve.css`. With the default
`data-corner="sharp"`, every corner token resolves to `--salt-curve-0`, which is `0`. Only
`--salt-palette-corner-strongest` stays at `999px`, reserved for genuinely pill-shaped things
(avatars, toggle knobs).

So: **radius 0 everywhere; full pill only for avatars and switch knobs.** This is the same
convention the v1 Cognition brief used, so the existing global `border-radius: 0` reset carries
over unchanged.

(For reference, if you ever flip to `data-corner="rounded"`, medium density gives 2/4/6/8/10/12px.
Do not. Sharp is the default and sharp is the look.)

### 2.10 Table / data-grid conventions

From `packages/ag-grid-theme/css/parts/ag-root-var.css`, which is Salt's official AG Grid theme
and therefore its explicit statement of how a bank grid should look:

- **Row height** = `--salt-size-base + --salt-spacing-100`. At medium density that is
  **28 + 8 = 36px**; at high density **20 + 4 = 24px**. Header height is the same formula, so
  header and rows are equal height.
- **Header background equals body background** (`--ag-header-background-color:
var(--salt-container-primary-background)`). The header is distinguished by _typography and a
  separator_, not by a gray fill. Header text uses the **secondary** foreground `#4C5157`.
- **Vertical column separators are on** (`--ag-header-column-separator-display: block`,
  width 1px, color = tertiary separator = `rgba(0,0,0,0.20)`), and they are only **half the
  header height**, centered. A small, very characteristic detail.
- **Cell horizontal padding** = `--salt-spacing-100` = 8px at medium.
- **Zebra striping is opt-in, not default.** Plain Salt grids are unstriped; a
  `ag-theme-salt-variant-zebra` class swaps `--ag-background-color` /
  `--ag-odd-row-background-color` between primary `#FFFFFF` and secondary `#F5F7F8`. Recommend
  **no zebra** for the review queue and rely on hairline row separators, which is the default.
- **Row hover** = `--salt-selectable-background-hover` = accent-weakest `#EAF6FF`.
  **Row selected** = `--salt-selectable-background-selected` = accent-weaker `#C7DEFF`, with a
  1px accent `#0078CF` selected-row border.
- **Borders** use alpha black, not solid grays: primary separator `rgba(0,0,0,0.40)`, secondary
  `rgba(0,0,0,0.30)`, tertiary `rgba(0,0,0,0.20)`
  (`next/characteristics/separable.css` plus `next/palette/alpha.css`). Grid borders use the
  secondary; column separators use the tertiary.
- **Value deltas** get sentiment-colored foregrounds (`--ag-value-change-delta-up-color` =
  positive decorative, `-down-` = negative decorative). Useful for a risk-score delta column.
- Font in the grid is the same Open Sans at the same body size. No special grid font.

### 2.11 Status badge conventions

Salt does not use bright filled pills. `next/characteristics/status.css` gives each sentiment a
`-weakest` background, a matching base `borderColor`, and a `-strong` informative foreground.
So the house badge is: **tinted background + 1px same-hue border + darker same-hue text,
square corners, uppercase, small.** Use the `notation` type style (10px at medium density,
semiBold 600) for badge text.

`--salt-status-*-bold-background` exists (solid, full-saturation fill) but is reserved for
loud, single-instance signals such as a count-of-blocking-alerts badge. Use it sparingly, at
most one per screen.

### 2.12 Focus treatment

`next/characteristics/focused.css`: `2px dotted` in accent-stronger `#00457E`, offset 0,
inset 0. A **dotted** focus ring is unusual and instantly reads as accessibility-audited
enterprise software. Worth copying verbatim.

### 2.13 Light or dark default

**Light.** `DEFAULT_MODE = "light"`. Dark is a first-class supported mode, so a toggle is on
message if you want one, but the screenshot that goes in front of the VP of Engineering should
be light.

---

## 3. Pasteable style brief

Hand this section to the implementation agent verbatim.

```
Restyle the Meridian KYC review queue to the J.P. Morgan Salt design language (light mode,
medium density, sharp corners, blue accent). Keep the app's own "Meridian" identity: no bank
names, marks, or logos anywhere.

1.  Fonts: Open Sans (body + headings) and PT Mono (numerics, IDs, hashes, code),
    self-hosted with next/font/local from committed woff2 files. Do NOT use
    next/font/google: it fetches the font CSS at build time, and a network-blocked
    container build fails on it. Fallbacks: system-ui, sans-serif / ui-monospace, monospace.
2.  Type scale: body 12px, label 11px, badge/notation 10px, h4 12px, h3 14px, h2 18px,
    h1 24px. Line-height 1.3 on everything. Body weight 400; strong and headings 600.
    Do not enlarge body text.
3.  Buttons use uppercase text, weight 600, letter-spacing 0.6px, centered.
4.  Surfaces: page background #F5F7F8; cards, panels and the grid body #FFFFFF. Primary text
    true black #000000; secondary text and all table headers #4C5157.
5.  Accent blue #0078CF; accent text and links #005EA6; hover tint #EAF6FF; selected tint
    #C7DEFF.
6.  Semantics: approve/low-risk green base #00875D, text #006B48, tint #EAF5F2. Reject/
    high-risk red base #E52135, text #BA1729, tint #FFECEA. Escalate/medium-risk orange base
    #C75300, text #9E4200, tint #FFECD9. Info/pending blue base #0078CF, text #005EA6, tint
    #EAF6FF. Neutral gray base #72777D, text #5F646A, tint #E6E9EB. Use these exact hexes;
    do not substitute Tailwind's default green-600/red-500/amber-500.
7.  Status badges: tinted background + 1px solid same-hue base border + same-hue -strong text,
    border-radius 0, uppercase, 10px, weight 600, padding 2px 6px. No solid-filled pills except
    at most one loud count badge per screen.
8.  Spacing unit is 8px. Section and card padding 16px, table cell padding 8px vertical rhythm
    in multiples of 8, hairlines 1px. Roughly halve default Tailwind whitespace.
9.  border-radius: 0 globally. Full pill (9999px) only for avatars and toggle knobs.
10. Borders are alpha black, never solid gray: rgba(0,0,0,0.20) for column separators and light
    dividers, rgba(0,0,0,0.30) for panel and table outer edges, rgba(0,0,0,0.40) for the one
    load-bearing edge per view.
11. Queue table: row height 36px, header height 36px, header background SAME as body (#FFFFFF)
    with header text #4C5157 uppercase-optional and a 1px bottom border rgba(0,0,0,0.30).
    1px vertical column separators rgba(0,0,0,0.20) rendered at half the header height,
    vertically centered. NO zebra striping. Row hover #EAF6FF; row selected #C7DEFF with a 1px
    #0078CF top and bottom border. Right-align all numeric and currency columns and set them in
    PT Mono with tabular figures.
12. Whole-row risk tinting: high-risk rows get background #FFECEA, medium-risk #FFECD9,
    cleared #EAF5F2. Row tint and status badge must agree.
13. Focus ring: 2px dotted #00457E, offset 0. Apply to every interactive element. Do not
    replace with a solid ring or a box-shadow glow.
14. Light mode only for the default view. If a dark toggle is added, surfaces are #101820
    (primary), #1A2229 (secondary), #26292B (tertiary), primary ink #FFFFFF, secondary ink
    #B1B5B9, and the semantic bases stay identical while tints move to the -900 steps.
15. No gradients, no drop shadows on flat surfaces, no rounded avatars-as-decoration, no
    marketing hero type, no serif face anywhere. Shadows only on genuinely floating layers
    (menus, modals, popovers).
```

Implementation note for this repo: `app/globals.css` already uses Tailwind v4 with a `:root`
token block plus `@theme inline`, and already has the global `border-radius: 0` reset. Replace
the token values in `:root` and swap the three font variables; the `@theme inline` mapping and
the reset carry over unchanged. The `.eyebrow` utility should be retired or re-pointed at the
notation style (10px, weight 600, uppercase, PT Mono, letter-spacing 0.08em).

---

## 4. What NOT to copy

We are mimicking the **design language of the genre**, which is not protectable, and we are
copying nothing that identifies the firm. Hard rules:

1. **No J.P. Morgan or Chase names, marks, logos, or wordmarks.** Not in the UI, not in a
   favicon, not in an alt attribute, not in a comment that could be screenshotted. The app is
   "Meridian" and stays "Meridian".
2. **No Amplitude font.** It is JPMC's licensed brand face, distributed only to employees via
   internal Self Service, and we have no license. Open Sans is the documented public
   alternative and is what Salt ships as default anyway.
3. **No `--salt-color-logo-brown` (`#3A2206`).** It exists only to render the JPM logo. Never
   reference it.
4. **Do not install `@salt-ds/core` or ship Salt's components.** Two reasons. First, the
   take-home is meant to show your own build; importing a bank's component library is a
   different claim. Second, `@salt-ds/theme` carries brand-approved color that is explicitly
   scoped to J.P. Morgan use ("These are the J.P. Morgan theme colors, approved for digital use
   by the brand team," [foundations/color](https://www.saltdesignsystem.com/salt/foundations/color)).
   Reimplement the _conventions_ in Tailwind with our own token names. Salt is Apache-2.0
   licensed ([LICENSE](https://github.com/jpmorganchase/salt-ds/blob/main/LICENSE)) so reading
   and learning from the source is entirely legitimate; shipping the branded artifact is a
   different question and we simply avoid it.
5. **No claim of affiliation, provenance, or endorsement**, in the README, in the PR
   description, or verbally. The honest framing is the strong one: "I patterned the UI on
   published bank-grade internal-tool conventions, specifically J.P. Morgan's open-source Salt
   system, because the fictional client is a Series C fintech and the reviewers are compliance
   analysts, not consumers." That sentence is a credibility asset. Pretending it is original is
   not.
6. **Do not copy Salt's marketing site chrome** (its docs navigation, its illustration style,
   its landing-page composition). We want the _product_ aesthetic, not the _documentation site_
   aesthetic.
7. **Do not copy the Chase Consumer theme direction** even if you find screenshots. It is a
   retail-banking consumer look (rounded, blue-brand-forward) and it is the wrong genre for a
   compliance review queue, as well as being the most trademark-adjacent of Salt's themes.

---

## 5. Sources

- Salt design system, home and positioning: <https://www.saltdesignsystem.com/salt/index>
- Salt themes overview (J.P. Morgan default, "CIB digital applications"): <https://www.saltdesignsystem.com/salt/themes/index>
- Salt typography foundation (Open Sans / PT Mono / Amplitude, density-linked sizing, 1.3 line height): <https://www.saltdesignsystem.com/salt/foundations/typography>
- Salt color foundation (brand-approval note): <https://www.saltdesignsystem.com/salt/foundations/color>
- Salt repository: <https://github.com/jpmorganchase/salt-ds>
- Salt releases, recency evidence (`core@1.70.0` and `theme@1.45.0` on Wed 19 Aug 2026; `core@1.69.0` / `theme@1.44.0` on Fri 7 Aug 2026): <https://github.com/jpmorganchase/salt-ds/releases>
- npm registry publish timestamp, `@salt-ds/core@1.70.0` = `2026-08-19T20:04:08.334Z`: <https://registry.npmjs.org/@salt-ds/core>
- Color tokens (RGB triples): <https://github.com/jpmorganchase/salt-ds/blob/main/packages/theme/css/next/foundations/color.css>
- Background / foreground / accent / neutral / positive / negative / warning / info palettes: <https://github.com/jpmorganchase/salt-ds/tree/main/packages/theme/css/next/palette>
- Characteristics (content, container, separable, selectable, status, focused, text): <https://github.com/jpmorganchase/salt-ds/tree/main/packages/theme/css/next/characteristics>
- Spacing, size, curve foundations: <https://github.com/jpmorganchase/salt-ds/tree/main/packages/theme/css/foundations>
- Provider defaults (light / medium / sharp / blue / Open Sans): <https://github.com/jpmorganchase/salt-ds/blob/main/packages/core/src/salt-provider/SaltProvider.tsx>
- Grid conventions (row height, header, separators, zebra opt-in, status rows): <https://github.com/jpmorganchase/salt-ds/tree/main/packages/ag-grid-theme/css/parts>
- Goldman Sachs design system withdrawn from public access: <https://designsystems.surf/design-systems/goldmansachs>
- Goldman Sachs, verified Thu 20 Aug 2026: `https://design.gs.com/` returns HTTP 200 serving the goldmansachs.com marketing homepage (`<title>Home | Goldman Sachs</title>`, canonical `https://www.goldmansachs.com`), with no design-system content; `https://developer.gs.com/blog/posts/engineering-principles-of-the-gs-design-system` does not resolve; `@gs-ux-uitoolkit-react/*` and `@gs-ux-uitoolkit-common/design-system` return no `dist-tags` on the public npm registry, i.e. they are not published publicly.
