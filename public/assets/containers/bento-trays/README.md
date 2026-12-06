# Bento tray templates

Trays are not bitmaps: each tray is pure geometry in `src/data/boxes.ts` (outer size, rim, and one
rounded-rect or ellipse per compartment, in tray units where width = 1000). `trayGeometry()` turns that
into SVG paths, which `BentoBox` uses for the clip mask of every compartment.

To add a tray: add a `BoxType` with its `layouts`, measured from a top-down photo of an **empty** tray
(record the measurement in `geometrySource`). No renderer changes are needed.

Current trays traced from reference photos:
- `everyday` — grey three-well meal-prep tray (left column 39.4 % of the interior, split 47.8 / 50.3 %).
- `glass` — glass box, T-divider (left well 38.7 %, right split 47.1 / 46.3 %) and two-well layouts.
