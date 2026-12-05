export type CrossingStyle = "4-way" | "t-junction";
export type HopOrientation = "h-over-v" | "v-over-h";
export type RotationDeg = 0 | 90 | 180 | 270;
export type StrokeWeightPreset = 2 | 4 | 6;
export type SizePreset = 64 | 100 | 140;
export type CardinalDirection = "north" | "east" | "south" | "west";

export interface ColorSwatch {
  readonly option: string;
  readonly tooltip: string;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface IntersectorConfig {
  readonly style: CrossingStyle;
  readonly isRaised: boolean;
  readonly orientation: HopOrientation;
  readonly rotation: RotationDeg;
  readonly color: string;
  readonly strokeWeight: StrokeWeightPreset;
  readonly size: SizePreset;
}

export interface BarRect {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ArcSpec {
  readonly bulgeDir: CardinalDirection;
  readonly radius: number;
  readonly gap: number;
  readonly strokeMargin: number;
  readonly pathData: string;
  readonly viewMinX: number;
  readonly viewMinY: number;
  readonly viewWidth: number;
  readonly viewHeight: number;
  readonly viewBox: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly svg: string;
  readonly endpointsInFrame: readonly [Point2D, Point2D];
  readonly apexInFrame: Point2D;
}

export interface IntersectorLayout {
  readonly size: SizePreset;
  readonly strokeWeight: StrokeWeightPreset;
  readonly color: string;
  readonly gap: number;
  readonly arcRadius: number;
  readonly bars: readonly BarRect[];
  readonly arc: ArcSpec | null;
  readonly tStemDirection: CardinalDirection | null;
}

export const COLOR_SWATCHES: readonly ColorSwatch[] = [
  { option: "#1E1E1E", tooltip: "Charcoal" },
  { option: "#475569", tooltip: "Slate" },
  { option: "#2563EB", tooltip: "Blue" },
  { option: "#0D9488", tooltip: "Teal" },
  { option: "#D97706", tooltip: "Amber" },
  { option: "#DC2626", tooltip: "Crimson" },
  { option: "#5D1049", tooltip: "Plum" }
];

export const STROKE_WEIGHT_PRESETS: readonly StrokeWeightPreset[] = [2, 4, 6];
export const SIZE_PRESETS: readonly SizePreset[] = [64, 100, 140];
export const ROTATION_STEPS: readonly RotationDeg[] = [0, 90, 180, 270];

export const DEFAULT_CONFIG: IntersectorConfig = {
  style: "4-way",
  isRaised: true,
  orientation: "h-over-v",
  rotation: 0,
  color: "#1E1E1E",
  strokeWeight: 4,
  size: 100
};

const VALID_COLORS = new Set(COLOR_SWATCHES.map((s) => s.option));
const DIRECTION_CYCLE: readonly CardinalDirection[] = ["north", "east", "south", "west"];

export function nextRotation(current: RotationDeg): RotationDeg {
  const next = (current + 90) % 360;
  if (next === 90 || next === 180 || next === 270) {
    return next;
  }
  return 0;
}

export function flipOrientation(current: HopOrientation): HopOrientation {
  return current === "h-over-v" ? "v-over-h" : "h-over-v";
}

export function parseCrossingStyle(value: string | undefined): CrossingStyle {
  return value === "t-junction" ? "t-junction" : "4-way";
}

export function parseHopOrientation(value: string | undefined): HopOrientation {
  return value === "v-over-h" ? "v-over-h" : "h-over-v";
}

export function parseRotation(value: number | undefined): RotationDeg {
  if (value === 90 || value === 180 || value === 270) {
    return value;
  }
  return 0;
}

export function parseStrokeWeight(value: string | number | undefined): StrokeWeightPreset {
  const n = typeof value === "number" ? value : Number(value);
  if (n === 2 || n === 4 || n === 6) {
    return n;
  }
  return DEFAULT_CONFIG.strokeWeight;
}

export function parseSizePreset(value: string | number | undefined): SizePreset {
  const n = typeof value === "number" ? value : Number(value);
  if (n === 64 || n === 100 || n === 140) {
    return n;
  }
  return DEFAULT_CONFIG.size;
}

export function parseColorSwatch(value: string | undefined): string {
  if (value && VALID_COLORS.has(value)) {
    return value;
  }
  return DEFAULT_CONFIG.color;
}

export function sanitizeConfig(partial: Partial<IntersectorConfig>): IntersectorConfig {
  return {
    style: parseCrossingStyle(partial.style),
    isRaised: Boolean(partial.isRaised),
    orientation: parseHopOrientation(partial.orientation),
    rotation: parseRotation(partial.rotation),
    color: parseColorSwatch(partial.color),
    strokeWeight: parseStrokeWeight(partial.strokeWeight),
    size: parseSizePreset(partial.size)
  };
}

/**
 * Compute proportional gap diameter for the raised semicircle arc.
 * Scales smoothly with both widget size (64 / 100 / 140) and stroke weight (2 / 4 / 6)
 * so the inner arc clears the crossed bar with crisp visible breathing room while
 * remaining an even integer (exact integer radius r = gap / 2).
 */
export function computeProportionalGap(
  size: SizePreset,
  strokeWeight: StrokeWeightPreset
): number {
  const sizeScaled = Math.round((size * 0.18) / 2) * 2;
  const weightMinimum = strokeWeight * 3 + 4;
  const maxAllowed = Math.floor((size * 0.45) / 2) * 2;
  return Math.min(maxAllowed, Math.max(sizeScaled, weightMinimum));
}

export function rotateDirectionCW(
  dir: CardinalDirection,
  quarterTurns: number
): CardinalDirection {
  const idx = DIRECTION_CYCLE.indexOf(dir);
  const nextIdx = (((idx + quarterTurns) % 4) + 4) % 4;
  return DIRECTION_CYCLE[nextIdx];
}

export function rotateRectCW(rect: BarRect, size: number, quarterTurns: number): BarRect {
  const steps = ((quarterTurns % 4) + 4) % 4;
  let { x, y, width, height } = rect;
  for (let i = 0; i < steps; i++) {
    const nextX = size - (y + height);
    const nextY = x;
    const nextW = height;
    const nextH = width;
    x = nextX;
    y = nextY;
    width = nextW;
    height = nextH;
  }
  return { id: rect.id, x, y, width, height };
}

/**
 * Build the SVG arc specification for a semicircle of radius r = gap / 2.
 *
 * Fixes both original geometry bugs:
 * 1. Uses exact endpoints (-r, 0) -> (+r, 0) with radius r (NOT -r * 2 -> +r * 2!).
 * 2. Expands viewBox symmetrically by strokeMargin = strokeWeight / 2 and offsets
 *    the SVG element's (x, y) by -strokeMargin so SVG origin (0, 0) lands on the
 *    exact frame center (cx, cy) and arc endpoints join the bar centerlines flush
 *    with zero stroke clipping.
 */
export function buildArcSpec(
  cx: number,
  cy: number,
  gap: number,
  strokeWeight: number,
  color: string,
  bulgeDir: CardinalDirection
): ArcSpec {
  const r = gap / 2;
  const strokeMargin = strokeWeight / 2;

  let pathData: string;
  let viewMinX: number;
  let viewMinY: number;
  let viewWidth: number;
  let viewHeight: number;
  let x: number;
  let y: number;
  let endpointsInFrame: readonly [Point2D, Point2D];
  let apexInFrame: Point2D;

  switch (bulgeDir) {
    case "north":
      pathData = `M ${-r},0 A ${r},${r} 0 0 1 ${r},0`;
      viewMinX = -r - strokeMargin;
      viewMinY = -r - strokeMargin;
      viewWidth = r * 2 + strokeMargin * 2;
      viewHeight = r + strokeMargin * 2;
      x = cx - r - strokeMargin;
      y = cy - r - strokeMargin;
      endpointsInFrame = [
        { x: cx - r, y: cy },
        { x: cx + r, y: cy }
      ];
      apexInFrame = { x: cx, y: cy - r };
      break;

    case "south":
      pathData = `M ${-r},0 A ${r},${r} 0 0 0 ${r},0`;
      viewMinX = -r - strokeMargin;
      viewMinY = -strokeMargin;
      viewWidth = r * 2 + strokeMargin * 2;
      viewHeight = r + strokeMargin * 2;
      x = cx - r - strokeMargin;
      y = cy - strokeMargin;
      endpointsInFrame = [
        { x: cx - r, y: cy },
        { x: cx + r, y: cy }
      ];
      apexInFrame = { x: cx, y: cy + r };
      break;

    case "east":
      pathData = `M 0,${-r} A ${r},${r} 0 0 1 0,${r}`;
      viewMinX = -strokeMargin;
      viewMinY = -r - strokeMargin;
      viewWidth = r + strokeMargin * 2;
      viewHeight = r * 2 + strokeMargin * 2;
      x = cx - strokeMargin;
      y = cy - r - strokeMargin;
      endpointsInFrame = [
        { x: cx, y: cy - r },
        { x: cx, y: cy + r }
      ];
      apexInFrame = { x: cx + r, y: cy };
      break;

    case "west":
      pathData = `M 0,${-r} A ${r},${r} 0 0 0 0,${r}`;
      viewMinX = -r - strokeMargin;
      viewMinY = -r - strokeMargin;
      viewWidth = r + strokeMargin * 2;
      viewHeight = r * 2 + strokeMargin * 2;
      x = cx - r - strokeMargin;
      y = cy - r - strokeMargin;
      endpointsInFrame = [
        { x: cx, y: cy - r },
        { x: cx, y: cy + r }
      ];
      apexInFrame = { x: cx - r, y: cy };
      break;
  }

  const viewBox = `${viewMinX} ${viewMinY} ${viewWidth} ${viewHeight}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${viewWidth}" height="${viewHeight}" viewBox="${viewBox}"><path d="${pathData}" fill="none" stroke="${color}" stroke-width="${strokeWeight}" stroke-linecap="round" /></svg>`;

  return {
    bulgeDir,
    radius: r,
    gap,
    strokeMargin,
    pathData,
    viewMinX,
    viewMinY,
    viewWidth,
    viewHeight,
    viewBox,
    x,
    y,
    width: viewWidth,
    height: viewHeight,
    svg,
    endpointsInFrame,
    apexInFrame
  };
}

/**
 * Compute the complete bar rectangles and optional raised SVG arc for any
 * combination of style, raised toggle, orientation, 90° rotation, color,
 * stroke weight, and widget size.
 */
export function buildIntersectorLayout(input: Partial<IntersectorConfig>): IntersectorLayout {
  const cfg = sanitizeConfig(input);
  const { size, strokeWeight, color, style, isRaised, orientation, rotation } = cfg;
  const cx = size / 2;
  const cy = size / 2;
  const m = strokeWeight / 2;
  const gap = computeProportionalGap(size, strokeWeight);
  const r = gap / 2;
  const quarterTurns = rotation / 90;

  const baseBars: BarRect[] = [];
  let baseArcDir: CardinalDirection | null = null;
  let tStemDirection: CardinalDirection | null = null;

  if (style === "4-way") {
    if (orientation === "h-over-v") {
      // Unbroken vertical bar
      baseBars.push({ id: "under-bar", x: cx - m, y: 0, width: strokeWeight, height: size });
      if (isRaised) {
        baseBars.push(
          { id: "over-seg-a", x: 0, y: cy - m, width: cx - r, height: strokeWeight },
          { id: "over-seg-b", x: cx + r, y: cy - m, width: cx - r, height: strokeWeight }
        );
        baseArcDir = "north";
      } else {
        baseBars.push({ id: "over-full", x: 0, y: cy - m, width: size, height: strokeWeight });
      }
    } else {
      // Unbroken horizontal bar; vertical bar jumps over it
      baseBars.push({ id: "under-bar", x: 0, y: cy - m, width: size, height: strokeWeight });
      if (isRaised) {
        baseBars.push(
          { id: "over-seg-a", x: cx - m, y: 0, width: strokeWeight, height: cy - r },
          { id: "over-seg-b", x: cx - m, y: cy + r, width: strokeWeight, height: cy - r }
        );
        baseArcDir = "east";
      } else {
        baseBars.push({ id: "over-full", x: cx - m, y: 0, width: strokeWeight, height: size });
      }
    }
  } else {
    // T-junction: canonical 0° = T-north (stem extends north from center, crossbar runs W-E).
    // Rotating 0 / 90 / 180 / 270 produces T-north / T-east / T-south / T-west.
    tStemDirection = rotateDirectionCW("north", quarterTurns);
    if (isRaised) {
      baseBars.push(
        { id: "t-stem", x: cx - m, y: 0, width: strokeWeight, height: cy },
        { id: "over-seg-a", x: 0, y: cy - m, width: cx - r, height: strokeWeight },
        { id: "over-seg-b", x: cx + r, y: cy - m, width: cx - r, height: strokeWeight }
      );
      baseArcDir = orientation === "h-over-v" ? "north" : "south";
    } else {
      baseBars.push(
        { id: "t-stem", x: cx - m, y: 0, width: strokeWeight, height: cy + m },
        { id: "over-full", x: 0, y: cy - m, width: size, height: strokeWeight }
      );
    }
  }

  const rotatedBars = baseBars.map((bar) => rotateRectCW(bar, size, quarterTurns));
  const rotatedArcDir = baseArcDir ? rotateDirectionCW(baseArcDir, quarterTurns) : null;
  const arc = rotatedArcDir
    ? buildArcSpec(cx, cy, gap, strokeWeight, color, rotatedArcDir)
    : null;

  return {
    size,
    strokeWeight,
    color,
    gap,
    arcRadius: r,
    bars: rotatedBars,
    arc,
    tStemDirection
  };
}
