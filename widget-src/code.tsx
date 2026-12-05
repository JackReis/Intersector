import {
  COLOR_SWATCHES,
  CrossingStyle,
  DEFAULT_CONFIG,
  HopOrientation,
  RotationDeg,
  SIZE_PRESETS,
  STROKE_WEIGHT_PRESETS,
  SizePreset,
  StrokeWeightPreset,
  buildIntersectorLayout,
  flipOrientation,
  nextRotation,
  parseColorSwatch,
  parseCrossingStyle,
  parseSizePreset,
  parseStrokeWeight
} from "./geometry";

const { widget } = figma;
const {
  Frame,
  Rectangle,
  SVG,
  useSyncedState,
  usePropertyMenu,
  useStickableHost
} = widget;

const ICON_RAISED = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2V14" stroke="white" stroke-width="1.5" stroke-linecap="round"/><path d="M2 8H4.5A3.5 3.5 0 0 1 11.5 8H14" stroke="white" stroke-width="1.5" stroke-linecap="round"/></svg>`;

const ICON_FLIP = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 5H13M10.5 2.5L13 5L10.5 7.5" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 11H3M5.5 8.5L3 11L5.5 13.5" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ICON_ROTATE = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M12.5 8A4.5 4.5 0 1 1 11.2 4.8" stroke="white" stroke-width="1.5" stroke-linecap="round"/><path d="M11.5 2.5V5.5H8.5" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function RaisedIntersectionWidget() {
  const [style, setStyle] = useSyncedState<CrossingStyle>("style", DEFAULT_CONFIG.style);
  const [isRaised, setIsRaised] = useSyncedState<boolean>("raised", DEFAULT_CONFIG.isRaised);
  const [orientation, setOrientation] = useSyncedState<HopOrientation>(
    "orientation",
    DEFAULT_CONFIG.orientation
  );
  const [rotation, setRotation] = useSyncedState<RotationDeg>(
    "rotation",
    DEFAULT_CONFIG.rotation
  );
  const [color, setColor] = useSyncedState<string>("color", DEFAULT_CONFIG.color);
  const [strokeWeight, setStrokeWeight] = useSyncedState<StrokeWeightPreset>(
    "strokeWeight",
    DEFAULT_CONFIG.strokeWeight
  );
  const [size, setSize] = useSyncedState<SizePreset>("size", DEFAULT_CONFIG.size);

  const safeStyle = parseCrossingStyle(style);
  const safeIsRaised = Boolean(isRaised);
  const safeOrientation: HopOrientation =
    orientation === "v-over-h" ? "v-over-h" : "h-over-v";
  const safeRotation: RotationDeg =
    rotation === 90 || rotation === 180 || rotation === 270 ? rotation : 0;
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
        tooltip:
          safeOrientation === "h-over-v"
            ? "Flip orientation (H-over-V → V-over-H)"
            : "Flip orientation (V-over-H → H-over-V)",
        icon: ICON_FLIP
      },
      {
        itemType: "action",
        propertyName: "rotate",
        tooltip: `Rotate 90° (${safeRotation}°)`,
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

  // useStickableHost is FigJam-only; guarding by editorType (constant per document)
  // keeps dual Figma + FigJam support runtime-safe.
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

  return (
    <Frame name="Intersector" width={layout.size} height={layout.size}>
      {layout.bars.map((bar) => (
        <Rectangle
          key={bar.id}
          name={bar.id}
          x={bar.x}
          y={bar.y}
          width={bar.width}
          height={bar.height}
          fill={layout.color}
        />
      ))}
      {layout.arc ? (
        <SVG
          name="hop-arc"
          src={layout.arc.svg}
          x={layout.arc.x}
          y={layout.arc.y}
          width={layout.arc.width}
          height={layout.arc.height}
        />
      ) : null}
    </Frame>
  );
}

widget.register(RaisedIntersectionWidget);
