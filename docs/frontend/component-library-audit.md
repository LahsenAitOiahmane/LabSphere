# Component and animation library audit

Date 2026-11-10 (Africa/Casablanca).

## Purpose

The frontend redesign had to use real, free components and animation primitives,
not invented placeholders. This audit records what each requested site offers,
which part is free, what was actually installed, and what was deliberately left
out. Prices and licence pages change; the links and the decision date are part of
the evidence. Paid assets were not copied into this repository.

## Summary of what was integrated

| Package              | Version            | Licence                                                              | Used for                                                            |
| -------------------- | ------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `animejs`            | 4.5.0              | MIT                                                                  | Animated metrics and the slow hero orbit                            |
| `gsap`               | 3.15.1             | Free standard GSAP licence (Webflow), all plugins free               | Hero entrance, scroll reveals, magnetic buttons                     |
| `lenis`              | 1.3.27             | MIT                                                                  | Opt-in smooth scrolling on the overview only                        |
| `lucide-react`       | 1.71.0             | ISC (Feather-derived icons MIT)                                      | All interface icons                                                 |
| `motion`             | 14.12.0            | MIT core                                                             | Module page transition and the public overview shell                |
| Satoshi (Fontshare)  | 400/500/700 WOFF2  | Free for personal and commercial use under the Fontshare/ITF licence | Display headings only; body remains IBM Plex Sans                   |
| Unsplash photographs | 6 local JPEG files | Unsplash licence                                                     | Hero, laboratory detail, people, pipette, industry and cell imagery |

The visual layer is plain CSS in `frontend/src/design.css`. Tailwind, shadcn/ui
and a component registry were **not** added, because the existing Vite app already
has a working CSS system and adding a second styling runtime would have increased
the review and bundle surface without improving the laboratory workflows.

## The 22 sites

### 1. Aceternity UI — <https://ui.aceternity.com>

- **Offer:** 100+ free animated React/Next.js/Tailwind/Framer Motion components
  (spotlight, background beams, 3D card, aurora, bento grid, text effects) plus
  premium blocks, landing pages, templates and interactions.
- **Free:** The free plan gives access to all 100+ free components and MCP access.
  Premium blocks/templates are paid: 1-year licence at $169 (regular $249),
  lifetime at $199 (regular $299), team at $1,590.
- **Used:** Visual reference for the hero spotlight, bento grid and animated
  background. No Aceternity source was copied because the project does not use
  Tailwind or shadcn/ui.
- **Not used:** Premium blocks and templates.

### 2. 21st.dev — <https://21st.dev>

- **Offer:** Community marketplace of React/Tailwind/shadcn components, themes,
  templates, UI inspiration, icons and an AI component assistant.
- **Free:** Hobby plan at $0 with full browsing, the component/theme/icon
  libraries, two free component copies per day and five design reviews. Builder
  starts at $6/month billed yearly; individual templates may be sold separately
  by their authors.
- **Used:** Reference for command-palette and card patterns. Licence varies per
  author, so no marketplace code was copied without a specific licence check.
- **Not used:** Paid plans and third-party templates.

### 3. React Bits — <https://reactbits.dev>

- **Offer:** Large collection of animated React components: text animations,
  backgrounds, buttons, cards, navigation and scroll effects. React Bits Pro adds
  blocks, app UI, Next.js templates and an agent kit.
- **Free:** The component library is free under “MIT + Commons Clause v1.0”. The
  clause allows commercial use inside an application but forbids selling,
  sublicensing or redistributing the components themselves. Pro is a separate
  paid product.
- **Used:** Reference for staggered text, spotlight cards and scroll reveal
  timing. Components that depend on Three.js or a different styling runtime were
  not imported.
- **Not used:** Pro blocks/templates.

### 4. Skiper UI — <https://skiper-ui.com>

- **Offer:** 106+ animated components for shadcn/ui built with Motion and
  Tailwind: image reveals, hover members, dynamic island, cursor trails, tooltips,
  token swap and more.
- **Free:** A small free component set is available; most components are labelled
  “Premium”. Pro is $129 one-time, with an exclusive $549 tier that adds Figma and
  website templates.
- **Used:** Interaction reference for the magnetic button, command palette and
  hover states, reimplemented with the project's own primitives.
- **Not used:** Premium component source.

### 5. Anime.js — <https://animejs.com>

- **Offer:** MIT-licensed JavaScript animation engine (v4) with timelines, stagger,
  SVG/line drawing, WAAPI integration and a small footprint.
- **Free:** Entire library, MIT.
- **Used:** `animejs@4.5.0` for `AnimatedNumber` and the rotating hero orbit in
  `frontend/src/motion.tsx` and `frontend/src/OverviewPage.tsx`.
- **Not used:** Nothing paid; there is no paid tier.

### 6. MotionSites — <https://motionsites.ai>

- **Offer:** A paid library of AI prompts, sections, animated backgrounds,
  templates and an MCP integration for building landing pages with AI tools.
- **Free:** No meaningful free component licence. Plans are $129 per three months,
  $279 per year or $399 lifetime; prompt packs start at $49.
- **Used:** Not used. The product is a prompt/template library, not a component
  dependency, and the paid content was not copied.
- **Not used:** All paid prompts and templates.

### 7. GSAP — <https://gsap.com>

- **Offer:** Professional JavaScript animation platform: core, timelines,
  ScrollTrigger, Flip, Draggable, SplitText, MorphSVG and other plugins.
- **Free:** GSAP is free for everyone under the standard “no charge” licence,
  including the plugins that used to be members-only. The licence prohibits using
  GSAP to build a visual animation builder that competes with Webflow; normal
  commercial websites and applications are permitted.
- **Used:** `gsap@3.15.1` with ScrollTrigger for the hero entrance, section
  reveals, magnetic buttons and cleanup via `gsap.context`.
- **Not used:** No paid membership is required.

### 8. Kokonut UI — <https://kokonutui.com>

- **Offer:** 116 free, open-source React components built with Tailwind, Motion and
  shadcn/ui: backgrounds, cards, navigation, inputs, AI patterns, feedback, text
  and buttons. Kokonut UI Pro adds 120+ components and templates.
- **Free:** The public catalogue is MIT licensed. Pro is $119 one-time.
- **Used:** Reference for the command palette, metric cards, tabs and drawer
  behaviour.
- **Not used:** Pro components and templates.

### 9. Componentry — <https://componentry.dev>

- **Offer:** 54 animated React components with editable source, installed through
  the shadcn CLI or MCP: gradients, ASCII effects, aurora, kinetic text, image
  trails, liquid chrome, magnetic dock, scroll choreography and more.
- **Free:** MIT licence (verified in the GitHub repository).
- **Used:** Reference for the spotlight/bento composition and scroll
  choreography. No source was copied because the project does not use the shadcn
  registry.
- **Not used:** MCP/CLI installation.

### 10. 8bitcn — <https://8bitcn.com>

- **Offer:** Open-source 8-bit-style components and blocks for shadcn/ui, with
  themes and a retro game aesthetic.
- **Free:** MIT licence.
- **Used:** Not used. The pixel/retro language would conflict with the calm
  laboratory identity and the accessibility target.
- **Not used:** All components.

### 11. Cult UI — <https://www.cult-ui.com>

- **Offer:** 154 free animated components for shadcn/ui, including dynamic island,
  kanban, globe, fluted glass, analytics chart, device mockups and AI patterns.
- **Free:** MIT licensed; the separate AI SDK Agents product is paid.
- **Used:** Reference for the drawer, tabs, command palette and card hover
  treatment.
- **Not used:** AI SDK Agents blocks.

### 12. Animmaster Lib — <https://animmasterlib.dev>

- **Offer:** 300 “PRO-level” animated UI components: scroll animations, mouse
  effects, page transitions, grids, sliders, heroes, WebGL shaders, 3D, physics
  and SVG.
- **Free:** No free component licence. PRO is $4.99 (regular $10); Premium is $8
  (regular $20), both one-time.
- **Used:** Not used. The components are paid and the site explicitly markets them
  as a commercial product.
- **Not used:** All paid components.

### 13. Fontshare — <https://www.fontshare.com>

- **Offer:** Free professional fonts from the Indian Type Foundry, including
  Satoshi, General Sans, Switzer and Clash Display.
- **Free:** Fonts are free for personal and commercial use under the applicable
  Fontshare/ITF licence. Individual font pages should be checked before
  redistribution.
- **Used:** Satoshi 400/500/700 WOFF2 files in `frontend/public/fonts/` for display
  headings. Body text stays IBM Plex Sans, already part of the product identity.
- **Not used:** Other font families.

### 14. Lucide — <https://lucide.dev>

- **Offer:** Open-source icon set with 1,000+ consistent stroke icons and React
  bindings.
- **Free:** ISC licence; the Feather-derived icons are MIT.
- **Used:** `lucide-react@1.71.0` throughout the shell, modules, empty states and
  status panels.
- **Not used:** Nothing paid.

### 15. Godly — <https://godly.website>

- **Offer:** Curated gallery of high-quality web design, launch videos, websites,
  OG images, app screenshots and icons.
- **Free:** Browsing is free. It is an inspiration showcase, not a component or
  asset marketplace; the featured work remains the property of its authors.
- **Used:** Visual reference for editorial hierarchy and restrained motion.
- **Not used:** No third-party site assets were copied.

### 16. Responsively App — <https://responsively.app>

- **Offer:** Free, open-source desktop browser for previewing a site across many
  device sizes at once, with mirrored interactions, screenshots and a unified
  inspector.
- **Free:** Entire application, open source.
- **Used:** Methodology reference for responsive verification. The repository does
  not add it as a dependency; browser checks remain manual and are reported as
  such.
- **Not used:** No runtime integration.

### 17. Spline — <https://spline.design>

- **Offer:** Browser-based 3D design tool with real-time scenes, material and
  audio libraries, AI generation and web embeds.
- **Free:** Free plan with limited personal files, unlimited viewers, watermarked
  web exports and access to the Spline library. Paid plans: Hobby $12–15/seat/
  month, Pro $25–30, Max $60–70.
- **Used:** Not used. The product does not need a 3D scene, and a Spline runtime
  would add weight and a paid-export dependency to a laboratory register.
- **Not used:** All Spline scenes and exports.

### 18. Lenis — <https://lenis.darkroom.engineering>

- **Offer:** MIT smooth-scroll library with wheel, touch and anchor handling.
- **Free:** Entire library, MIT.
- **Used:** `lenis@1.3.27` only on the editorial overview. Operational tables and
  drawers keep native scrolling. The hook is disabled when
  `prefers-reduced-motion: reduce` is set.
- **Not used:** Global scroll hijacking.

### 19. Unicorn Studio — <https://www.unicorn.studio>

- **Offer:** No-code WebGL animation and shader tool with embeddable scenes.
- **Free:** A free tier exists alongside paid plans; the exact limits should be
  checked before production use.
- **Used:** Not used. WebGL shaders were out of scope for the operational screens
  and would increase the bundle and device-support surface.
- **Not used:** All scenes and embeds.

### 20. Uiverse — <https://uiverse.io>

- **Offer:** 7,466 community-made UI elements (buttons, loaders, cards, forms,
  tooltips, patterns) copyable as HTML/CSS, Tailwind, React and Figma.
- **Free:** MIT licence; the site states that all elements are free for personal
  and commercial use.
- **Used:** Reference for button and loader micro-interactions. The final controls
  were written in the project's own CSS to keep the teal/lime system consistent.
- **Not used:** No third-party element was copied verbatim.

### 21. Haikei — <https://haikei.app>

- **Offer:** Web app with 15 free SVG generators for waves, blobs, peaks, grids,
  gradients and backgrounds; exports SVG and PNG.
- **Free:** Basic plan is free with no signup and allows personal and commercial
  use of generated designs. A Pro plan is announced but not generally available.
- **Used:** Not used in the final build. The hero orbit, grid and sparks are
  hand-written CSS/SVG so they can be themed and animated with the same tokens.
- **Not used:** Generated background files.

### 22. Motion — <https://motion.dev>

- **Offer:** Open-source React/JavaScript animation library (formerly Framer
  Motion) with layout animations, gestures, springs and scroll effects. Motion+
  adds 520+ examples, Motion UI components, Studio and an AI kit.
- **Free:** The core library is MIT. Motion+ is a separate one-time paid product
  ($399 for one developer at the time of the audit); its examples and components
  are MIT once added to a project.
- **Used:** `motion@14.12.0` for the module transition in `App.tsx` and the
  reduced-motion-aware shell animation. Motion+ content was not used.
- **Not used:** Motion+ examples, components and Studio.

## What was not copied and why

- **Paid component packs:** Skiper Pro, Animmaster Lib, Aceternity premium
  blocks/templates, Kokonut UI Pro, React Bits Pro and MotionSites prompts.
- **Assets with unclear provenance:** Godly showcase work, 21st.dev
  author-owned components, and any screenshot or video from a paid product.
- **Extra runtimes:** Tailwind, shadcn/ui, Three.js, Spline and WebGL scenes. The
  existing app is a Vite + React + plain CSS application; adding these would have
  changed the build and review model without being required by the screens.

## Free assets and attribution

- **Satoshi:** Fontshare, free for personal and commercial use. Files are stored
  locally so the production build does not depend on a third-party font CDN.
- **Unsplash photographs:** Downloaded into `frontend/public/media/` under the
  Unsplash licence. They are illustrative laboratory imagery, not evidence of
  CAC-UCA equipment or staff.
- **Lucide icons:** ISC/MIT; no attribution is required in the UI, but the
  licence is recorded here and in the package metadata.
- **GSAP, Motion, Anime.js, Lenis:** licences are recorded above; no paid
  membership or private registry is used.

## Verification

- Licence and pricing pages were checked on 2026-11-10. Prices are shown for
  context and may change.
- `frontend/package.json` and the committed lockfile are the source of truth for
  installed versions.
- The production build was run after the integration; see the journal entry
  `docs/journal/2026-11-10-frontend-redesign-and-module-screens.md` for the exact
  validation results.
