# Data Display Components

Tables and charts should use the shared data-display primitives instead of one-off card styling.

## Core Components

- `frontend/components/ui/data-display.tsx`
  - `DataPanel` wraps analytics surfaces with the Karworks rounded glass panel.
  - `DataPanelHeader`, `DataPanelTitle`, and `DataPanelBody` define the standard title/metric/body layout.
  - `DataMetric` is the compact numeric summary block used in chart and table headers.
  - `DataEmptyState` keeps empty chart/table states visually consistent.
  - `ScoreToken` is the canonical score badge for CV, interview, and overall scores.
- `frontend/components/ui/table.tsx`
  - `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, and `TableCell` now define the global Karworks table style.

## Usage Rules

- Wrap every table or chart in `DataPanel`.
- Put title, description, and summary metrics in `DataPanelHeader`.
- Use `DataEmptyState` instead of a plain empty card.
- Use `ScoreToken` for numeric interview scores so score colors and shape stay consistent.
- Do not create local `Th`, `Td`, `Score`, or chart-card helpers inside feature components unless the shared primitive cannot express the requirement.
- Chart series should prefer emerald as the primary signal color, with blue/amber/red reserved for secondary, warning, and danger semantics.

## Current References

- `frontend/components/dashboard/progress-chart.tsx`
- `frontend/components/dashboard/interview-history-table.tsx`
