# Frontend product and visual design

## Product character

LabSphere is an instrument-control room in software: precise, calm and evidence-led. The memorable element is the equipment status rail, a continuous operational timeline that connects current state to its cause. Avoid generic SaaS gradients, decorative cards and motion everywhere.

## Design tokens

| Token    | Light     | Dark      | Use                    |
| -------- | --------- | --------- | ---------------------- |
| Canvas   | `#F5F7F8` | `#101617` | app background         |
| Surface  | `#FFFFFF` | `#182123` | panels and tables      |
| Ink      | `#15252A` | `#E9F0F1` | primary text           |
| Muted    | `#607278` | `#A8B7BA` | secondary text         |
| Lab teal | `#087F73` | `#53C7B7` | focus/action/selected  |
| Cobalt   | `#2357A5` | `#79A7EE` | links and information  |
| Amber    | `#B56A00` | `#F1B95B` | due soon/warning       |
| Red      | `#B4232D` | `#FF8C95` | blocked/expired/danger |
| Green    | `#167446` | `#68D39A` | compliant/available    |
| Border   | `#CAD5D8` | `#344449` | structure              |

Traffic lights always combine color, icon and text; never color alone. Body contrast targets WCAG 2.1 AA. Focus is a 2px teal ring with 2px offset.

Typography: **IBM Plex Sans** for UI and data, with system fallback; **IBM Plex Mono** only for equipment codes, hashes and trace IDs. Base 16px/1.5; 14px dense tables; 20/25/32px headings. Maximum prose line length 72 characters.

### 2026-11-10 implementation note

The public overview now adds **Satoshi** for display headings, GSAP/Anime.js for
staged entrance and metrics, Lenis for opt-in smooth scrolling, and Motion for
module transitions. Operational screens keep IBM Plex Sans, native scrolling and
no scroll-reveal sequence; `prefers-reduced-motion` disables the motion layer. The
component audit, tokens and screen inventory are recorded in
[the UI redesign note](../frontend/ui-redesign.md) and
[the component-library audit](../frontend/component-library-audit.md).

Spacing uses 4, 8, 12, 16, 24, 32 and 48px. Radii: 4px controls, 8px panels, pill only for compact statuses. Borders create hierarchy; shadows are reserved for overlays.

## Layout

Desktop uses a 240px collapsible navigation, 64px top bar and a fluid content grid. Lists prioritize a table; mobile turns each row into a labeled record, never a horizontal miniature table.

```text
┌ navigation ┬ page title / context / primary action ─────────┐
│ Home       │ status rail: current state -> reason -> action │
│ Equipment  ├ filters/search ────────────────────────────────┤
│ Maintenance│ operational table / timeline / work area      │
│ Calibration│                                                │
└────────────┴────────────────────────────────────────────────┘
```

Left-align UI and data. Center only short empty states/dialogs. Dashboard opens with exceptions and due work, not decorative KPI cards. Counts link to the exact filtered register. Charts complement tables and include text summaries.

## Components and behavior

Core components: AppShell, Breadcrumbs, PageHeader, StatusRail, DataTable, FilterBar, DateRange, EquipmentIdentity, Timeline, WorkflowStepper, MeasurementGrid, DocumentVersions, AlertReason, AuditDiff, ConfirmTransition, ProblemPanel, EmptyState, Skeleton and Toast.

- One clear primary action per page; risky actions live in a labeled menu.
- Forms use persistent labels, help before errors, inline field errors and a summary linked to invalid fields.
- Autosave only drafts. Validations/approvals require explicit action and success receipt.
- Optimistic UI is allowed for preference changes, not stock, calibration, audit or workflow transitions.
- Preserve filter/scroll state on detail return. Use URL query parameters for shareable filters.
- Empty text explains what is absent and offers an authorized next action.
- RFC 7807 errors show a human message plus copyable request ID, never stack traces.

## Motion and data visualization

Spend motion on the status rail: a 250ms state transition highlights the changed cause and timeline entry. Other motion is functional (drawer, disclosure, confirmation), 120–200ms, and disabled with `prefers-reduced-motion`. No scroll-reveal sequence on operational pages.

Use line charts for time, bars for comparisons, and stacked bars sparingly. Never use 3D, gauges or pie charts with many categories. Always show unit, date range, source/update time and accessible table. Status counts use the same semantic palette.

## Responsive, RTL and accessibility

Breakpoints are content-driven near 640/960/1280px. At small widths navigation becomes a drawer, filters a full-screen sheet, actions remain visible and touch targets are at least 44px. Keyboard order follows visual order; modal focus is trapped/restored; live regions announce saves/errors. Test 200% zoom, high contrast, screen readers and reduced motion.

All layout uses logical CSS properties (`margin-inline`, `inset-inline-start`) for future Arabic RTL. Icons that imply direction mirror; scientific symbols, numbers, codes and charts do not. French strings never live inside components; all content uses translation keys and ICU formatting.

## Frontend architecture and acceptance

Feature folders contain route, components, hooks, schema, tests and API adapter. TanStack Query owns server state; local UI state stays local. React Hook Form + Zod validates forms, but the server remains authoritative. Route and button permissions improve UX; backend authorization is mandatory.

Budgets: initial route JS under 250 KiB gzip where achievable, lazy-load charts/editors, LCP under 2.5s on the agreed test device, CLS under 0.1, Lighthouse performance above 85. Each page needs Storybook states or equivalent fixtures, unit/component tests, axe checks, and critical-flow Playwright coverage.

The design is specific to laboratory evidence: dense registers, restrained scientific color, exact codes and the causal status rail. It avoids a generic rounded-card dashboard and ornamental animation.
