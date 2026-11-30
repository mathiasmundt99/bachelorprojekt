import type { Pattern } from "../../types/pattern";
import type { CanvasSettings } from "../../types/canvasSettings";
import type { DMCColor } from "../../services/colorPaletteService";

import { createDmcCodeMap } from "../colors/colorUtils";

import { createStitchSymbolMap, getStitchSymbol } from "./stitchSymbols";

import { drawPattern, CELL_SIZE, type Viewport } from "./drawPattern";

// ========================================
// TYPES
// ========================================

export type FinishDisplayMode = "numbers" | "symbols" | "colors";

export type FinishColor = {
  hex: string;
  code: string;
  name: string;
  symbol: string;

  count: number;

  fullStitches: number;
  halfStitches: number;
  backstitches: number;
  frenchKnots: number;
};

type StitchCountType =
  | "fullStitches"
  | "halfStitches"
  | "backstitches"
  | "frenchKnots";

// ========================================
// COLOR STATISTICS
// ========================================

export function getFinishColors(
  pattern: Pattern,
  allColors: DMCColor[],
): FinishColor[] {
  const dmcCodeByHex = createDmcCodeMap(allColors);

  const stitchSymbols = createStitchSymbolMap(dmcCodeByHex);

  const dmcLookup = new Map(
    allColors.map((color) => [color.hex.toLowerCase(), color]),
  );

  const counts = new Map<string, FinishColor>();

  function addColor(color: string, stitchType: StitchCountType) {
    const hex = color.toLowerCase();

    let entry = counts.get(hex);

    if (!entry) {
      const dmc = dmcLookup.get(hex);

      entry = {
        hex,
        code: dmc?.code ?? hex,
        name: dmc?.name ?? "Custom color",

        symbol: getStitchSymbol(hex, stitchSymbols),

        count: 0,

        fullStitches: 0,
        halfStitches: 0,
        backstitches: 0,
        frenchKnots: 0,
      };

      counts.set(hex, entry);
    }

    entry.count += 1;
    entry[stitchType] += 1;
  }

  // FULL STITCHES

  for (const row of pattern.stitches) {
    for (const color of row) {
      if (!color) continue;

      addColor(color, "fullStitches");
    }
  }

  // HALF STITCHES

  for (const stitch of pattern.halfStitches ?? []) {
    addColor(stitch.color, "halfStitches");
  }

  // BACKSTITCHES

  for (const stitch of pattern.backstitches ?? []) {
    addColor(stitch.color, "backstitches");
  }

  // FRENCH KNOTS

  for (const knot of pattern.frenchKnots ?? []) {
    addColor(knot.color, "frenchKnots");
  }

  // SORT BY DMC CODE

  return [...counts.values()].sort(
    (a, b) =>
      a.code.localeCompare(b.code, undefined, {
        numeric: true,
      }) || a.hex.localeCompare(b.hex),
  );
}

// ========================================
// RENDER OPTIONS
// ========================================

type RenderOptions = {
  canvas: HTMLCanvasElement;
  pattern: Pattern;

  allColors: DMCColor[];

  mode: FinishDisplayMode;
  highlightedHex: string | null;

  viewport?: Viewport;

  width?: number;
  height?: number;

  forExport?: boolean;
};

// ========================================
// RENDER FINISHED PATTERN
// ========================================

export function renderFinishPattern({
  canvas,
  pattern,
  allColors,
  mode,
  highlightedHex,

  viewport,

  width,
  height,

  forExport = false,
}: RenderOptions) {
  const dmcCodeByHex = createDmcCodeMap(allColors);

  const stitchSymbols = createStitchSymbolMap(dmcCodeByHex);

  const settings: CanvasSettings = {
    displayMode: mode,

    showGrid: true,
    showMajorGrid: true,
    majorGridInterval: 10,
  };

  const padding = CELL_SIZE;

  const renderViewport: Viewport = forExport
    ? {
        zoom: 1,
        offsetX: padding,
        offsetY: padding,
      }
    : (viewport ?? {
        zoom: 1,
        offsetX: padding,
        offsetY: padding,
      });

  const renderWidth = forExport
    ? pattern.width * CELL_SIZE + padding * 2
    : (width ?? pattern.width * CELL_SIZE + padding * 2);

  const renderHeight = forExport
    ? pattern.height * CELL_SIZE + padding * 2
    : (height ?? pattern.height * CELL_SIZE + padding * 2);

  drawPattern({
    canvas,
    pattern,

    viewport: renderViewport,

    width: renderWidth,
    height: renderHeight,

    settings,

    dmcCodeByHex,
    stitchSymbols,

    highlightedHex: forExport ? null : highlightedHex,

    forceLabels: forExport,

    showCoordinates: true,

    pixelRatio: forExport ? 1 : window.devicePixelRatio || 1,

    referenceImage: null,
    imageElement: null,
    backstitchPreview: null,
  });

  // WHITE EXPORT BACKGROUND

  if (forExport) {
    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    ctx.save();

    ctx.setTransform(1, 0, 0, 1, 0, 0);

    ctx.globalCompositeOperation = "destination-over";

    ctx.fillStyle = "#ffffff";

    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.restore();
  }
}
