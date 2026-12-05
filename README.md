# Intersector for Figma & FigJam

Intersector is a diagramming widget for **FigJam** and **Figma** inspired by the Hopper plugin. Drop it at any line crossing or T-junction to show a clean, flush raised hop without awkwardly crashing strokes.

![Example](hop.png)

## Features

- **Crossing Styles**: `4-Way` cross and `T-Junction` (rotatable to T-North, T-East, T-South, and T-West)
- **Raised Hop Toggle**: switch smoothly between flat intersection and raised semicircle hop
- **Flip Orientation**: toggle `H-over-V` vs `V-over-H` (and flip hop bulge side on T-junctions)
- **90° Rotation Cycle**: `0°` / `90°` / `180°` / `270°` in place without shifting widget bounds
- **Curated Diagram Colors**: Charcoal (`#1E1E1E`), Slate (`#475569`), Blue (`#2563EB`), Teal (`#0D9488`), Amber (`#D97706`), Crimson (`#DC2626`), and Plum (`#5D1049`)
- **Stroke Weight & Size Presets**: `2px / 4px / 6px` strokes and `64px / 100px / 140px` sizes with proportional gap/arc scaling

## Installation

1. Install [Node.js](https://nodejs.org/en/download/) (includes npm).
2. Run `npm install` to install development dependencies.
3. Build the widget with `npm run build` (outputs `dist/code.js`).
4. In Figma or FigJam, choose **Import widget from manifest** and select `manifest.json` from this repository.

## Development

- `npm test` – run unit tests for `widget-src/geometry.ts`.
- `npm run tsc` – typecheck `widget-src/`.
- `npm run lint` – run ESLint + Figma widget rules.
- `npm run build` – typecheck and bundle `widget-src/code.tsx` to `dist/code.js`.
- `npm run watch` – rebuild automatically on file changes.

## License

This project is released under the MIT License. See [LICENSE](LICENSE) for details.
