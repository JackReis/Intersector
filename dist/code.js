"use strict";
(() => {
  // widget-src/geometry.ts
  var COLOR_SWATCHES = [
    { option: "#1E1E1E", tooltip: "Charcoal" },
    { option: "#475569", tooltip: "Slate" },
    { option: "#2563EB", tooltip: "Blue" },
    { option: "#0D9488", tooltip: "Teal" },
    { option: "#D97706", tooltip: "Amber" },
    { option: "#DC2626", tooltip: "Crimson" },
    { option: "#5D1049", tooltip: "Plum" }
  ];
  var STROKE_WEIGHT_PRESETS = [2, 4, 6];
  var SIZE_PRESETS = [64, 100, 140];
  var DEFAULT_CONFIG = {
    style: "4-way",
    isRaised: true,
    orientation: "h-over-v",
    rotation: 0,
    color: "#1E1E1E",
    strokeWeight: 4,
    size: 100
  };
  var VALID_COLORS = new Set(COLOR_SWATCHES.map((s) => s.option));
  var DIRECTION_CYCLE = ["north", "east", "south", "west"];
  function nextRotation(current) {
    const next = (current + 90) % 360;
    if (next === 90 || next === 180 || next === 270) {
      return next;
    }
    return 0;
  }
  function flipOrientation(current) {
    return current === "h-over-v" ? "v-over-h" : "h-over-v";
  }
  function parseCrossingStyle(value) {
    return value === "t-junction" ? "t-junction" : "4-way";
  }
  function parseHopOrientation(value) {
    return value === "v-over-h" ? "v-over-h" : "h-over-v";
  }
  function parseRotation(value) {
    if (value === 90 || value === 180 || value === 270) {
      return value;
    }
    return 0;
  }
  function parseStrokeWeight(value) {
    const n = typeof value === "number" ? value : Number(value);
    if (n === 2 || n === 4 || n === 6) {
      return n;
    }
    return DEFAULT_CONFIG.strokeWeight;
  }
  function parseSizePreset(value) {
    const n = typeof value === "number" ? value : Number(value);
    if (n === 64 || n === 100 || n === 140) {
      return n;
    }
    return DEFAULT_CONFIG.size;
  }
  function parseColorSwatch(value) {
    if (value && VALID_COLORS.has(value)) {
      return value;
    }
    return DEFAULT_CONFIG.color;
  }
  function sanitizeConfig(partial) {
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
  function computeProportionalGap(size, strokeWeight) {
    const sizeScaled = Math.round(size * 0.18 / 2) * 2;
    const weightMinimum = strokeWeight * 3 + 4;
    const maxAllowed = Math.floor(size * 0.45 / 2) * 2;
    return Math.min(maxAllowed, Math.max(sizeScaled, weightMinimum));
  }
  function rotateDirectionCW(dir, quarterTurns) {
    const idx = DIRECTION_CYCLE.indexOf(dir);
    const nextIdx = ((idx + quarterTurns) % 4 + 4) % 4;
    return DIRECTION_CYCLE[nextIdx];
  }
  function rotateRectCW(rect, size, quarterTurns) {
    const steps = (quarterTurns % 4 + 4) % 4;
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
  function buildArcSpec(cx, cy, gap, strokeWeight, color, bulgeDir) {
    const r = gap / 2;
    const strokeMargin = strokeWeight / 2;
    let pathData;
    let viewMinX;
    let viewMinY;
    let viewWidth;
    let viewHeight;
    let x;
    let y;
    let endpointsInFrame;
    let apexInFrame;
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
  function buildIntersectorLayout(input) {
    const cfg = sanitizeConfig(input);
    const { size, strokeWeight, color, style, isRaised, orientation, rotation } = cfg;
    const cx = size / 2;
    const cy = size / 2;
    const m = strokeWeight / 2;
    const gap = computeProportionalGap(size, strokeWeight);
    const r = gap / 2;
    const quarterTurns = rotation / 90;
    const baseBars = [];
    let baseArcDir = null;
    let tStemDirection = null;
    if (style === "4-way") {
      if (orientation === "h-over-v") {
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
    const arc = rotatedArcDir ? buildArcSpec(cx, cy, gap, strokeWeight, color, rotatedArcDir) : null;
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

  // widget-src/code.tsx
  var { widget } = figma;
  var {
    Frame,
    Rectangle,
    SVG,
    useSyncedState,
    usePropertyMenu,
    useStickableHost
  } = widget;
  var ICON_RAISED = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2V14" stroke="white" stroke-width="1.5" stroke-linecap="round"/><path d="M2 8H4.5A3.5 3.5 0 0 1 11.5 8H14" stroke="white" stroke-width="1.5" stroke-linecap="round"/></svg>`;
  var ICON_FLIP = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 5H13M10.5 2.5L13 5L10.5 7.5" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 11H3M5.5 8.5L3 11L5.5 13.5" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  var ICON_ROTATE = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M12.5 8A4.5 4.5 0 1 1 11.2 4.8" stroke="white" stroke-width="1.5" stroke-linecap="round"/><path d="M11.5 2.5V5.5H8.5" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function RaisedIntersectionWidget() {
    const [style, setStyle] = useSyncedState("style", DEFAULT_CONFIG.style);
    const [isRaised, setIsRaised] = useSyncedState("raised", DEFAULT_CONFIG.isRaised);
    const [orientation, setOrientation] = useSyncedState(
      "orientation",
      DEFAULT_CONFIG.orientation
    );
    const [rotation, setRotation] = useSyncedState(
      "rotation",
      DEFAULT_CONFIG.rotation
    );
    const [color, setColor] = useSyncedState("color", DEFAULT_CONFIG.color);
    const [strokeWeight, setStrokeWeight] = useSyncedState(
      "strokeWeight",
      DEFAULT_CONFIG.strokeWeight
    );
    const [size, setSize] = useSyncedState("size", DEFAULT_CONFIG.size);
    const safeStyle = parseCrossingStyle(style);
    const safeIsRaised = Boolean(isRaised);
    const safeOrientation = orientation === "v-over-h" ? "v-over-h" : "h-over-v";
    const safeRotation = rotation === 90 || rotation === 180 || rotation === 270 ? rotation : 0;
    const safeColor = parseColorSwatch(color);
    const safeStrokeWeight = parseStrokeWeight(strokeWeight);
    const safeSize = parseSizePreset(size);
    usePropertyMenu(
      [
        {
          itemType: "dropdown",
          propertyName: "style",
          tooltip: "Crossing style",
          selectedOption: safeStyle,
          options: [
            { option: "4-way", label: "4-Way" },
            { option: "t-junction", label: "T-Junction" }
          ]
        },
        {
          itemType: "toggle",
          propertyName: "raised",
          tooltip: safeIsRaised ? "Raised hop: On" : "Raised hop: Off",
          isToggled: safeIsRaised,
          icon: ICON_RAISED
        },
        {
          itemType: "action",
          propertyName: "flip",
          tooltip: safeOrientation === "h-over-v" ? "Flip orientation (H-over-V \u2192 V-over-H)" : "Flip orientation (V-over-H \u2192 H-over-V)",
          icon: ICON_FLIP
        },
        {
          itemType: "action",
          propertyName: "rotate",
          tooltip: `Rotate 90\xB0 (${safeRotation}\xB0)`,
          icon: ICON_ROTATE
        },
        {
          itemType: "separator"
        },
        {
          itemType: "color-selector",
          propertyName: "color",
          tooltip: "Stroke color",
          selectedOption: safeColor,
          options: COLOR_SWATCHES.map((swatch) => ({
            option: swatch.option,
            tooltip: swatch.tooltip
          }))
        },
        {
          itemType: "dropdown",
          propertyName: "strokeWeight",
          tooltip: "Stroke weight",
          selectedOption: String(safeStrokeWeight),
          options: STROKE_WEIGHT_PRESETS.map((weight) => ({
            option: String(weight),
            label: `${weight}px`
          }))
        },
        {
          itemType: "dropdown",
          propertyName: "size",
          tooltip: "Widget size",
          selectedOption: String(safeSize),
          options: SIZE_PRESETS.map((preset) => ({
            option: String(preset),
            label: `${preset}px`
          }))
        }
      ],
      ({ propertyName, propertyValue }) => {
        switch (propertyName) {
          case "style":
            setStyle(parseCrossingStyle(propertyValue));
            break;
          case "raised":
            setIsRaised((prev) => !prev);
            break;
          case "flip":
            setOrientation((prev) => flipOrientation(prev));
            break;
          case "rotate":
            setRotation((prev) => nextRotation(prev));
            break;
          case "color":
            setColor(parseColorSwatch(propertyValue));
            break;
          case "strokeWeight":
            setStrokeWeight(parseStrokeWeight(propertyValue));
            break;
          case "size":
            setSize(parseSizePreset(propertyValue));
            break;
        }
      }
    );
    if (figma.editorType === "figjam") {
      useStickableHost();
    }
    const layout = buildIntersectorLayout({
      style: safeStyle,
      isRaised: safeIsRaised,
      orientation: safeOrientation,
      rotation: safeRotation,
      color: safeColor,
      strokeWeight: safeStrokeWeight,
      size: safeSize
    });
    return /* @__PURE__ */ figma.widget.h(Frame, { name: "Intersector", width: layout.size, height: layout.size }, layout.bars.map((bar) => /* @__PURE__ */ figma.widget.h(
      Rectangle,
      {
        key: bar.id,
        name: bar.id,
        x: bar.x,
        y: bar.y,
        width: bar.width,
        height: bar.height,
        fill: layout.color
      }
    )), layout.arc ? /* @__PURE__ */ figma.widget.h(
      SVG,
      {
        name: "hop-arc",
        src: layout.arc.svg,
        x: layout.arc.x,
        y: layout.arc.y,
        width: layout.arc.width,
        height: layout.arc.height
      }
    ) : null);
  }
  widget.register(RaisedIntersectionWidget);
})();
