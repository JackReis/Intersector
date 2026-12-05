import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  COLOR_SWATCHES,
  CrossingStyle,
  DEFAULT_CONFIG,
  HopOrientation,
  ROTATION_STEPS,
  SIZE_PRESETS,
  STROKE_WEIGHT_PRESETS,
  buildArcSpec,
  buildIntersectorLayout,
  computeProportionalGap,
  flipOrientation,
  nextRotation,
  sanitizeConfig
} from "../widget-src/geometry";

function assertClose(actual: number, expected: number, eps = 1e-9, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${msg ? `${msg}: ` : ""}expected ${actual} to be within ${eps} of ${expected}`
  );
}

describe("Intersector SVG arc geometry fix", () => {
  it("uses exact radius r = gap / 2 in path M -r,0 A r,r 0 0 1 r,0 (not -r * 2)", () => {
    const gap = 18;
    const r = gap / 2;
    const strokeWeight = 4;
    const strokeMargin = strokeWeight / 2;
    const arc = buildArcSpec(50, 50, gap, strokeWeight, "#1E1E1E", "north");

    assert.equal(arc.radius, 9);
    assert.equal(arc.strokeMargin, 2);
    assert.equal(arc.pathData, `M ${-r},0 A ${r},${r} 0 0 1 ${r},0`);
    assert.ok(!arc.pathData.includes(String(-r * 2)), "must never use broken -r * 2 span");

    // Symmetric viewBox expanded by strokeMargin on all sides
    assert.equal(arc.viewMinX, -r - strokeMargin);
    assert.equal(arc.viewMinY, -r - strokeMargin);
    assert.equal(arc.viewWidth, r * 2 + strokeMargin * 2);
    assert.equal(arc.viewHeight, r + strokeMargin * 2);
    assert.equal(arc.viewBox, "-11 -11 22 13");

    // SVG x/y offset by -strokeMargin so SVG (0,0) maps exactly to frame center (50, 50)
    assert.equal(arc.x, 50 - r - strokeMargin);
    assert.equal(arc.y, 50 - r - strokeMargin);
    const frameXOfSvgOrigin = arc.x - arc.viewMinX;
    const frameYOfSvgOrigin = arc.y - arc.viewMinY;
    assertClose(frameXOfSvgOrigin, 50, 1e-9, "SVG origin X maps to frame center");
    assertClose(frameYOfSvgOrigin, 50, 1e-9, "SVG origin Y maps to frame center");

    // Arc endpoints meet split horizontal bar ends at (50 - r, 50) and (50 + r, 50)
    assert.deepEqual(arc.endpointsInFrame, [
      { x: 41, y: 50 },
      { x: 59, y: 50 }
    ]);
    assert.deepEqual(arc.apexInFrame, { x: 50, y: 41 });
  });

  it("aligns SVG arc endpoints flush with bar centerlines across all 4 bulge directions and presets", () => {
    for (const size of SIZE_PRESETS) {
      for (const strokeWeight of STROKE_WEIGHT_PRESETS) {
        const cx = size / 2;
        const cy = size / 2;
        const gap = computeProportionalGap(size, strokeWeight);
        const r = gap / 2;
        const m = strokeWeight / 2;

        for (const bulgeDir of ["north", "east", "south", "west"] as const) {
          const arc = buildArcSpec(cx, cy, gap, strokeWeight, "#2563EB", bulgeDir);

          // SVG origin (0,0) always maps to exact frame center (cx, cy)
          assertClose(arc.x - arc.viewMinX, cx, 1e-9, `${size}/${strokeWeight}/${bulgeDir} originX`);
          assertClose(arc.y - arc.viewMinY, cy, 1e-9, `${size}/${strokeWeight}/${bulgeDir} originY`);

          // Zero clipping: viewBox covers arc bounds plus strokeMargin on all 4 sides
          assert.ok(arc.width === arc.viewWidth);
          assert.ok(arc.height === arc.viewHeight);
          assert.ok(arc.x >= 0 && arc.y >= 0, "SVG stays inside top-left of frame");
          assert.ok(
            arc.x + arc.width <= size && arc.y + arc.height <= size,
            "SVG stays inside bottom-right of frame"
          );

          // Distance from center to apex equals exact radius r
          const apexDist = Math.hypot(arc.apexInFrame.x - cx, arc.apexInFrame.y - cy);
          assertClose(apexDist, r, 1e-9, "apex distance == radius");

          // Inner clearance over the crossed bar > 0 (arc does not collide with crossed bar)
          assert.ok(r - m > m, `inner radius (${r - m}) must exceed half crossed bar (${m})`);
        }
      }
    }
  });
});

describe("Intersector diagramming widget layout & state transitions", () => {
  it("provides the exact 7 curated diagram color swatches and size/weight presets", () => {
    assert.deepEqual(
      COLOR_SWATCHES.map((c) => c.option),
      ["#1E1E1E", "#475569", "#2563EB", "#0D9488", "#D97706", "#DC2626", "#5D1049"]
    );
    assert.deepEqual([...STROKE_WEIGHT_PRESETS], [2, 4, 6]);
    assert.deepEqual([...SIZE_PRESETS], [64, 100, 140]);
  });

  it("cycles 90° rotation cleanly and flips H-over-V <-> V-over-H", () => {
    assert.equal(nextRotation(0), 90);
    assert.equal(nextRotation(90), 180);
    assert.equal(nextRotation(180), 270);
    assert.equal(nextRotation(270), 0);

    assert.equal(flipOrientation("h-over-v"), "v-over-h");
    assert.equal(flipOrientation("v-over-h"), "h-over-v");
  });

  it("rotates T-junction through T-north, T-east, T-south, and T-west", () => {
    const expected = {
      0: "north",
      90: "east",
      180: "south",
      270: "west"
    } as const;

    for (const rot of ROTATION_STEPS) {
      const flat = buildIntersectorLayout({
        style: "t-junction",
        isRaised: false,
        rotation: rot,
        size: 100,
        strokeWeight: 4
      });
      assert.equal(flat.tStemDirection, expected[rot]);
      assert.equal(flat.arc, null);
      assert.equal(flat.bars.length, 2);

      const raised = buildIntersectorLayout({
        style: "t-junction",
        isRaised: true,
        rotation: rot,
        size: 100,
        strokeWeight: 4
      });
      assert.equal(raised.tStemDirection, expected[rot]);
      assert.ok(raised.arc);
      assert.equal(raised.bars.length, 3);
    }
  });

  it("joins split bar segments flush to arc endpoints for every style, orientation, and rotation", () => {
    const styles: readonly CrossingStyle[] = ["4-way", "t-junction"];
    const orientations: readonly HopOrientation[] = ["h-over-v", "v-over-h"];

    for (const style of styles) {
      for (const orientation of orientations) {
        for (const rotation of ROTATION_STEPS) {
          const layout = buildIntersectorLayout({
            style,
            isRaised: true,
            orientation,
            rotation,
            size: 100,
            strokeWeight: 4,
            color: "#5D1049"
          });
          assert.ok(layout.arc, "raised layout must include arc");

          const segA = layout.bars.find((b) => b.id === "over-seg-a");
          const segB = layout.bars.find((b) => b.id === "over-seg-b");
          assert.ok(segA && segB, "split over-bar segments must exist");

          // Verify both segments stay within [0, size] x [0, size]
          for (const bar of layout.bars) {
            assert.ok(bar.x >= 0 && bar.y >= 0, `bar ${bar.id} >= 0`);
            assert.ok(bar.x + bar.width <= layout.size, `bar ${bar.id} right <= size`);
            assert.ok(bar.y + bar.height <= layout.size, `bar ${bar.id} bottom <= size`);
          }

          // Check that the two arc endpoints touch the inner faces of segA and segB on their centerlines
          const [ep1, ep2] = layout.arc.endpointsInFrame;
          const isHorizHop = layout.arc.bulgeDir === "north" || layout.arc.bulgeDir === "south";
          if (isHorizHop) {
            const leftBar = segA.x < segB.x ? segA : segB;
            const rightBar = segA.x < segB.x ? segB : segA;
            assertClose(leftBar.x + leftBar.width, ep1.x, 1e-9, "left bar meets left arc endpoint");
            assertClose(leftBar.y + leftBar.height / 2, ep1.y, 1e-9, "left bar centerline matches arc");
            assertClose(rightBar.x, ep2.x, 1e-9, "right bar meets right arc endpoint");
            assertClose(rightBar.y + rightBar.height / 2, ep2.y, 1e-9, "right bar centerline matches arc");
          } else {
            const topBar = segA.y < segB.y ? segA : segB;
            const bottomBar = segA.y < segB.y ? segB : segA;
            assertClose(topBar.y + topBar.height, ep1.y, 1e-9, "top bar meets top arc endpoint");
            assertClose(topBar.x + topBar.width / 2, ep1.x, 1e-9, "top bar centerline matches arc");
            assertClose(bottomBar.y, ep2.y, 1e-9, "bottom bar meets bottom arc endpoint");
            assertClose(bottomBar.x + bottomBar.width / 2, ep2.x, 1e-9, "bottom bar centerline matches arc");
          }
        }
      }
    }
  });

  it("scales gap proportionally across 64 / 100 / 140px sizes and 2 / 4 / 6px stroke weights", () => {
    for (const weight of STROKE_WEIGHT_PRESETS) {
      const g64 = computeProportionalGap(64, weight);
      const g100 = computeProportionalGap(100, weight);
      const g140 = computeProportionalGap(140, weight);
      assert.ok(g64 <= g100 && g100 <= g140, "gap must be monotonically non-decreasing with size");
      assert.equal(g64 % 2, 0);
      assert.equal(g100 % 2, 0);
      assert.equal(g140 % 2, 0);
    }

    // Strict increase between smallest and largest widget sizes
    assert.ok(computeProportionalGap(64, 4) < computeProportionalGap(140, 4));
  });

  it("sanitizes invalid or nullish persisted synced state gracefully", () => {
    const clean = sanitizeConfig({
      style: "invalid" as CrossingStyle,
      isRaised: undefined,
      orientation: "bad" as HopOrientation,
      rotation: 45 as unknown as 0,
      color: "#ZZZZZZ",
      strokeWeight: 99 as unknown as 4,
      size: 999 as unknown as 100
    });
    assert.deepEqual(clean, {
      ...DEFAULT_CONFIG,
      isRaised: false
    });
  });

  it("produces clean flat 4-way and flush T-junction geometry across all 144 combinations with valid SVG", () => {
    const styles: readonly CrossingStyle[] = ["4-way", "t-junction"];
    const orientations: readonly HopOrientation[] = ["h-over-v", "v-over-h"];

    let checked = 0;
    for (const style of styles) {
      for (const isRaised of [false, true]) {
        for (const orientation of orientations) {
          for (const rotation of ROTATION_STEPS) {
            for (const size of SIZE_PRESETS) {
              for (const strokeWeight of STROKE_WEIGHT_PRESETS) {
                const layout = buildIntersectorLayout({
                  style,
                  isRaised,
                  orientation,
                  rotation,
                  size,
                  strokeWeight,
                  color: "#0D9488"
                });

                for (const bar of layout.bars) {
                  assert.ok(bar.width > 0 && bar.height > 0, "positive bar dimensions");
                  assert.ok(bar.x >= 0 && bar.y >= 0, "bar inside top-left");
                  assert.ok(
                    bar.x + bar.width <= size && bar.y + bar.height <= size,
                    "bar inside bottom-right"
                  );
                }

                if (isRaised) {
                  assert.ok(layout.arc);
                  assert.ok(layout.arc.svg.includes('xmlns="http://www.w3.org/2000/svg"'));
                  assert.ok(layout.arc.svg.includes('stroke="#0D9488"'));
                  assert.ok(layout.arc.svg.includes(`stroke-width="${strokeWeight}"`));
                  assert.ok(layout.arc.svg.includes('fill="none"'));
                } else {
                  assert.equal(layout.arc, null);
                  assert.equal(layout.bars.length, 2);
                }

                checked++;
              }
            }
          }
        }
      }
    }

    assert.equal(checked, 288);
  });
});
