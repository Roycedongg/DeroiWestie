# DeRoi Grooming Design System

## Direction

Natural, precise, and quietly premium. The homepage pairs a deep forest hero with warm white and pale mint content surfaces. It should feel like a specialist studio with real kennel knowledge—not a generic pet salon.

## Color

- Forest 950 `#07140d`: hero, navigation, and footer foundations.
- Forest 900 `#0d2818`: primary dark surfaces.
- Forest 700 `#315b42`: primary actions.
- Leaf 500 `#78b779`: interactive accents.
- Mint 100 `#eaf6e7`: supporting sections.
- Warm white `#fbfcf8`: primary reading surface.
- Ink `#132219`: primary text; secondary text is a forest tint, never neutral gray.

All body text must maintain at least 4.5:1 contrast. Focus uses a light mint ring on dark surfaces and forest on light surfaces.

## Typography

- Handwritten display: Knewave, used for “Welcome to DeRoi” and the homepage’s major section headings.
- Chinese homepage display: Shang Shou Shu Lan Ti, self-hosted and subset for selected showcase, pathway, benefit, and consultation headings that mirror Knewave’s informal handwritten character.
- Editorial headings: Georgia with Chinese Songti fallbacks.
- Interface and body: Nunito with platform Chinese sans-serif fallbacks.
- Display tracking never exceeds `-0.04em`; body copy targets 65–75 characters per line.

## Layout

- Shared content width: 1170px with 24px desktop and 20px mobile gutters.
- Section spacing: 80–112px desktop, 64–72px mobile.
- Related content stays compact; section transitions receive visibly larger spacing.
- Sticky navigation offsets are included in section scroll margins.

## Components

- Primary and secondary actions share height and visual weight because booking and consultation are equal goals.
- Buttons use 12–16px radii; pills are limited to compact metadata and language controls.
- Content cards use one depth cue only: border or shadow, not both.
- Icons use one authored outline family with consistent stroke weight.
- Photography preserves natural proportions and uses intentional focal positioning.
- The public footer uses oversized editorial navigation, a near-black framed brand block, live Pacific time, and the Knewave wordmark as its closing signature.

## Motion

- The hero is the authored moment: copy and photography reveal in a short stagger.
- Supporting sections reveal once as they enter the viewport.
- Accordion transitions communicate state with transform and opacity; no decorative looping motion.
- All motion is disabled or reduced under `prefers-reduced-motion: reduce`.

## Naming

- Use “DeRoi Grooming” for the public studio and general grooming services.
- Use “DeRoi Westie Kennel” only for kennel, show, breeding, puppy, and placement contexts.
- The primary wordmark is uppercase `DEROI` in Knewave, set in mint white on forest backgrounds; use the compact responsive component in navigation and footer identity areas.

## Workflow

Marketing and showcase surfaces follow a comp-first workflow: approve responsive visual direction before production implementation.
