# Design System — PlaceMate (Swiss Monograph)

## Aesthetic Direction

**Swiss Monograph** draws from architectural signage, Swiss technical publishing, and high-precision editorial studios. Rather than a grey monochrome admin template with a 248px left sidebar, PlaceMate anchors every portal with a **committed Deep Botanical Pine top studio command bar** above a **mineral alabaster canvas** and **crisp white dossier panes** separated by quiet 1px architectural hairlines.

## Color System

### Light Mode (Primary — designed for campus daylight & studio reading)
- **Canvas Ground (`--background`):** `#F4F5F2` (mineral alabaster)
- **Dossier Surface (`--card`):** `#FFFFFF` (crisp archival white)
- **Secondary Surface (`--muted`):** `#EAECE7` (cool stone wash)
- **Committed Shell (`--shell`):** `#0E261F` (deep botanical pine)
- **Shell Ink (`--shell-foreground`):** `#F4F6F3` (chalk white)
- **Shell Muted (`--shell-muted`):** `#9DB5AB` (muted lichen)
- **Shell Border (`--shell-border`):** `#1C3D33` (pine hairline)
- **Primary Ink (`--foreground`):** `#111916` (deep forest charcoal)
- **Muted Ink (`--muted-foreground`):** `#52605A` (slate sage)
- **Hairline Border (`--border`):** `#DCE0D9` (architectural rule)
- **Primary Action (`--primary`):** `#0D6E52` (verdigris pine)
- **Primary Hover:** `#0A5842`

### Dark Mode (Supported cleanly via toggle)
- **Canvas Ground (`--background`):** `#0B1210` (deep pine-charcoal)
- **Dossier Surface (`--card`):** `#111B17` (matte slate-pine)
- **Secondary Surface (`--muted`):** `#17241F`
- **Committed Shell (`--shell`):** `#081612` (obsidian pine)
- **Primary Ink (`--foreground`):** `#EDF2EF`
- **Muted Ink (`--muted-foreground`):** `#8FA39A`
- **Hairline Border (`--border`):** `#20322B`
- **Primary Action (`--primary`):** `#23A67E` (luminous verdigris)

### Semantic State Tokens (Meaning Only — Never Decoration)
- **Positive / Verified / Placed (`--positive`):** `#0D6E52` (light) / `#34D399` (dark)
- **Warning / Review / Deadline (`--warning`):** `#B45309` (light) / `#FBBF24` (dark)
- **Negative / Ineligible / Declined (`--negative`):** `#BE123C` (light) / `#FB7185` (dark)
- **Info / Interviewing (`--info`):** `#1D4ED8` (light) / `#60A5FA` (dark)

## Typography

- **UI & Editorial Sans:** `Schibsted Grotesk` (400, 500, 600, 700) — authoritative Swiss neo-grotesk carrying page titles, prose, navigation, tables, and controls.
- **Data & Measurement Mono:** `JetBrains Mono` (400, 500, 600) — reserved strictly for tabular figures: roll numbers, CGPA, CTC/stipends, match scores, dates, and live countdown timers. Never used for decorative labels.
- **Scale & Hierarchy:** Fixed rem/px scale (`28px` workspace titles, `18px` section headings, `14.5px` body, `13px` dense tables, `12px` metadata). No all-caps eyebrows above headings. Balanced heading wrapping (`text-wrap: balance`) and readable prose measures (`65–72ch`).

## Layout & Signature Moves

1. **Top Studio Command Bar (56px sticky):** Replaces the generic 248px left sidebar. Holds the architectural PlaceMate mark, role context pill, crisp horizontal navigation links with live notification counts, theme toggle, user identity, and sign-out.
2. **Master-Detail Dossier Split Panes:** Used for Student Drives (`/student`) and PC Profile Approvals (`/pc/approvals`) — eliminates repetitive modal hopping by placing the searchable index alongside the live reading & decision dossier.
3. **Stage-Rail Application Progression:** Replaces flat status text with a visual 4-stage horizontal rail (`Applied → Shortlisted → Interview → Offer`) for Students and a Drive-filterable Kanban/Table pipeline for Placement Cell.
4. **Executive Seasonal Ledger:** Gives TPO a structured cohort report with live MCA vs MSc placement comparison bars, stage-to-stage conversion percentages, and one-click CSV export.

## Craft Floor Rules

- Zero all-caps eyebrows above headings.
- Zero nested cards or icon-box marketing grids.
- Zero cryptic rows of unlabeled icon buttons — every primary workflow action has an explicit, active-voice label.
- Zero raw `window.confirm()` browser popups — use clean inline or modal confirmations.
- Custom-themed text selection, scrollbars, focus rings, carets, and tabular numerals.
