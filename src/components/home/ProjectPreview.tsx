import { useEffect, useRef } from "react";

import type { Project } from "../../types/project";
import type { CanvasSettings } from "../../types/canvasSettings";

import { drawPattern, CELL_SIZE } from "../../utils/canvas/drawPattern";

import { createEmptyPattern } from "../../utils/canvas/createEmptyPattern";

// ========================================
// PROPS
// ========================================

interface ProjectPreviewProps {
  project: Project;
}

// ========================================
// PREVIEW SETTINGS
// ========================================

const PREVIEW_PADDING = 0;

const MIN_GRID_CELL_SIZE = 8;

const EMPTY_COLOR_MAP = new Map<string, string>();

// ========================================
// FABRIC COLORS
// ========================================

const fabricColors: Record<string, string> = {
  "Antique White": "#F5F0E6",
  White: "#FFFFFF",
  Cream: "#F5E6C8",
  Natural: "#D9C7A5",
  "Light Blue": "#D7E9F0",
  Black: "#292929",
};

// ========================================
// PROJECT PREVIEW
// ========================================

function ProjectPreview({ project }: ProjectPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const fabricColor =
    fabricColors[project.fabric_color ?? "Antique White"] ??
    fabricColors["Antique White"];

  // ========================================
  // RENDER PREVIEW
  // ========================================

  useEffect(() => {
    const container = containerRef.current;

    const canvas = canvasRef.current;

    if (!container || !canvas) return;

    const pattern =
      project.pattern_data ?? createEmptyPattern(project.width, project.height);

    if (pattern.width <= 0 || pattern.height <= 0) {
      return;
    }

    function renderPreview() {
      if (!container || !canvas) return;

      const width = container.clientWidth;

      const height = container.clientHeight;

      if (width <= PREVIEW_PADDING * 2 || height <= PREVIEW_PADDING * 2) {
        return;
      }

      // ========================================
      // PATTERN DIMENSIONS
      // ========================================

      const patternWidth = pattern.width * CELL_SIZE;

      const patternHeight = pattern.height * CELL_SIZE;

      const availableWidth = width - PREVIEW_PADDING * 2;

      const availableHeight = height - PREVIEW_PADDING * 2;

      // ========================================
      // FIT PATTERN
      // ========================================

      const zoom = Math.min(
        availableWidth / patternWidth,
        availableHeight / patternHeight,
      );

      const scaledWidth = patternWidth * zoom;

      const scaledHeight = patternHeight * zoom;

      const offsetX = (width - scaledWidth) / 2;

      const offsetY = (height - scaledHeight) / 2;

      // ========================================
      // PREVIEW SETTINGS
      // ========================================

      const showGrid = CELL_SIZE * zoom >= MIN_GRID_CELL_SIZE;

      const settings: CanvasSettings = {
        displayMode: "colors",
        showGrid: false,
        showMajorGrid: false,
        majorGridInterval: 10,
      };

      // ========================================
      // DRAW PATTERN
      // ========================================

      drawPattern({
        canvas,
        pattern,

        viewport: {
          zoom,
          offsetX,
          offsetY,
        },

        width,
        height,

        settings,

        dmcCodeByHex: EMPTY_COLOR_MAP,
        stitchSymbols: EMPTY_COLOR_MAP,

        highlightedHex: null,
        forceLabels: false,
        showCoordinates: false,

        pixelRatio: Math.min(window.devicePixelRatio || 1, 2),

        backgroundColor: fabricColor,
      });
    }

    // ========================================
    // INITIAL RENDER
    // ========================================

    renderPreview();

    // ========================================
    // RESPONSIVE PREVIEW
    // ========================================

    const resizeObserver = new ResizeObserver(() => {
      renderPreview();
    });

    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, [project.pattern_data, project.width, project.height, fabricColor]);

  // ========================================
  // RENDER
  // ========================================

  return (
    <div
      ref={containerRef}
      className="project-preview-container"
      style={{ backgroundColor: fabricColor }}>
      <canvas
        ref={canvasRef}
        className="project-preview-canvas"
        aria-hidden="true"
      />
    </div>
  );
}

export default ProjectPreview;
