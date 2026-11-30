import { useEffect, useMemo, useRef, useState } from "react";

import { useNavigate } from "react-router-dom";

import Toolbar from "../components/canvas/Toolbar";
import ColorPalette from "../components/canvas/ColorPalette";
import PatternCanvas from "../components/canvas/PatternCanvas";
import SwapToolPanel from "../components/canvas/SwapToolPanel";
import CanvasSettingsPanel from "../components/canvas/CanvasSettingsPanel";
import ImageToolPanel from "../components/canvas/ImageToolPanel";

import { usePatternHistory } from "../hooks/usePatternHistory";
import { useColorPalettes } from "../hooks/useColorPalettes";
import { useCanvasSettings } from "../hooks/useCanvasSettings";
import { useReferenceImage } from "../hooks/useReferenceImage";

import { swapColors } from "../utils/canvas/swapColors";
import { createDmcCodeMap } from "../utils/colors/colorUtils";
import { createStitchSymbolMap } from "../utils/canvas/stitchSymbols";

import { updateProject } from "../services/projectService";

import type { Pattern, Tool, HalfStitchDirection } from "../types/pattern";
import type { ResizeDimensions } from "../types/canvasResize";
import type { FinishProjectState } from "../types/finishProject";
import type { Project } from "../types/project";

import "../styles/CanvasPage.css";

// ========================================
// CANVAS PAGE PROPS
// ========================================

type CanvasPageProps = {
  project: Project;
  initialPattern: Pattern;
  isActive?: boolean;
  onProjectChange: (project: FinishProjectState) => void;
};

// ========================================
// CANVAS PAGE
// ========================================

function CanvasPage({
  project,
  initialPattern,
  isActive = true,
  onProjectChange,
}: CanvasPageProps) {
  const navigate = useNavigate();

  const projectId = project.project_id;

  // ========================================
  // PROJECT NAME
  // ========================================

  const [projectName, setProjectName] = useState(project.name);

  const [isEditingName, setIsEditingName] = useState(false);

  const [draftName, setDraftName] = useState(projectName);

  const cancelNameEditRef = useRef(false);

  function startEditingName() {
    cancelNameEditRef.current = false;
    setDraftName(projectName);
    setIsEditingName(true);
  }

  function saveProjectName() {
    if (cancelNameEditRef.current) {
      cancelNameEditRef.current = false;
      return;
    }

    const nextName = draftName.trim();

    if (nextName) {
      setProjectName(nextName);
    }

    setIsEditingName(false);
  }

  function cancelEditingName() {
    cancelNameEditRef.current = true;
    setDraftName(projectName);
    setIsEditingName(false);
  }

  // ========================================
  // COLOR PALETTES
  // ========================================

  const { allColors, palettes, loading, error, loadPalettes } =
    useColorPalettes();

  const [selectedPaletteId, setSelectedPaletteId] = useState(() =>
    project.palette_id === null ? "all" : String(project.palette_id),
  );

  const [paletteSaving, setPaletteSaving] = useState(false);

  const [paletteSaveError, setPaletteSaveError] = useState("");

  const dmcCodeByHex = useMemo(() => createDmcCodeMap(allColors), [allColors]);

  const stitchSymbols = useMemo(
    () => createStitchSymbolMap(dmcCodeByHex),
    [dmcCodeByHex],
  );

  async function handlePaletteChange(paletteId: string) {
    if (paletteSaving || paletteId === selectedPaletteId) {
      return;
    }

    const previousPalette = selectedPaletteId;

    setSelectedPaletteId(paletteId);
    setPaletteSaveError("");

    if (!Number.isInteger(projectId) || projectId <= 0) {
      setSelectedPaletteId(previousPalette);
      setPaletteSaveError("Project ID is missing.");

      return;
    }

    try {
      setPaletteSaving(true);

      await updateProject(projectId, {
        palette_id: paletteId === "all" ? null : Number(paletteId),
      });
    } catch (err) {
      console.error("Error saving palette:", err);

      setSelectedPaletteId(previousPalette);

      setPaletteSaveError("Could not save the selected palette.");
    } finally {
      setPaletteSaving(false);
    }
  }

  // ========================================
  // SELECTED TOOL
  // ========================================

  const [selectedTool, setSelectedTool] = useState<Tool>("pencil");

  const [selectedColor, setSelectedColor] = useState("#000000");

  const [selectedHalfStitchDirection, setSelectedHalfStitchDirection] =
    useState<HalfStitchDirection>("top-left");

  // ========================================
  // CANVAS SETTINGS
  // ========================================

  const {
    settings,
    settingsOpen,
    isResizing,
    updateSettings,
    toggleSettings,
    closeSettings,
    toggleResize,
  } = useCanvasSettings(project.canvas_settings);

  // ========================================
  // CANVAS RESIZE
  // ========================================

  const [resizeDimensions, setResizeDimensions] =
    useState<ResizeDimensions | null>(null);

  // ========================================
  // PATTERN HISTORY
  // ========================================

  const {
    pattern,
    setPattern,
    beginStroke,
    endStroke,
    undo,
    redo,
    canUndo,
    canRedo,
  } = usePatternHistory(initialPattern, isActive);

  // ========================================
  // CURRENT PROJECT STATE
  // ========================================

  const currentProject = useMemo<FinishProjectState>(
    () => ({
      projectId,
      projectName,

      width: pattern.width,
      height: pattern.height,

      fabricCount: project.fabric_count ?? 14,
      fabricColor: project.fabric_color ?? "Antique White",

      selectedPalette: selectedPaletteId,

      pattern,
    }),
    [
      projectId,
      projectName,
      project.fabric_count,
      project.fabric_color,
      selectedPaletteId,
      pattern,
    ],
  );

  useEffect(() => {
    onProjectChange(currentProject);
  }, [currentProject, onProjectChange]);

  // ========================================
  // REFERENCE IMAGE
  // ========================================

  const [imageToolOpen, setImageToolOpen] = useState(false);

  const [isImageDragging, setIsImageDragging] = useState(false);

  const {
    referenceImage,
    imageElement,

    imageMode,
    setImageMode,

    loading: imageLoading,
    error: imageError,

    uploadImage,
    resizeImage,

    setImageOpacity,
    toggleImageLock,
    toggleImageVisibility,

    resetImageTransform,
    shiftImage,
    removeImage,
  } = useReferenceImage(pattern.width, pattern.height);

  // ========================================
  // SWAP TOOL
  // ========================================

  const [swapFromColor, setSwapFromColor] = useState<string | null>(null);

  const [swapToColor, setSwapToColor] = useState<string | null>(null);

  function handleResetSwap() {
    setSwapFromColor(null);
    setSwapToColor(null);
  }

  // ========================================
  // CANVAS SETTINGS HANDLERS
  // ========================================

  function handleToggleResize() {
    if (isImageDragging) return;

    setImageToolOpen(false);
    setResizeDimensions(null);

    toggleResize();
  }

  function handleCloseSettings() {
    setResizeDimensions(null);
    closeSettings();
  }

  function handleToggleSettings() {
    if (isImageDragging) return;

    setImageToolOpen(false);
    setResizeDimensions(null);

    toggleSettings();
  }

  // ========================================
  // IMAGE TOOL HANDLERS
  // ========================================

  function handleToggleImageTool() {
    if (isImageDragging) return;

    if (imageToolOpen) {
      setImageToolOpen(false);
      return;
    }

    handleCloseSettings();
    handleResetSwap();

    setImageToolOpen(true);
  }

  function handleCloseImageTool() {
    if (isImageDragging) return;

    setImageToolOpen(false);
  }

  // ========================================
  // TOOL HANDLERS
  // ========================================

  function handleToolChange(tool: Tool) {
    if (isResizing || isImageDragging) {
      return;
    }

    setImageToolOpen(false);

    handleCloseSettings();

    setSelectedTool(tool);
    handleResetSwap();
  }

  function handleSwapFromColor(color: string) {
    if (isResizing || imageToolOpen || isImageDragging) {
      return;
    }

    setSwapFromColor(color);
    setSwapToColor(null);
  }

  function handlePaletteColorChange(color: string) {
    if (isResizing || imageToolOpen || isImageDragging) {
      return;
    }

    if (selectedTool !== "swap") {
      setSelectedColor(color);
      return;
    }

    if (!swapFromColor) return;

    setSwapToColor(color);

    setPattern((currentPattern) =>
      swapColors(currentPattern, swapFromColor, color),
    );
  }

  // ========================================
  // HISTORY HANDLERS
  // ========================================

  const historyDisabled = resizeDimensions !== null || isImageDragging;

  function handleUndo() {
    if (historyDisabled) return;

    undo();
  }

  function handleRedo() {
    if (historyDisabled) return;

    redo();
  }

  // ========================================
  // NAVIGATION
  // ========================================

  const navigationDisabled =
    paletteSaving ||
    imageLoading ||
    isImageDragging ||
    resizeDimensions !== null;

  function handleFinish() {
    if (navigationDisabled) return;

    onProjectChange(currentProject);

    navigate(`/finished/${projectId}`);
  }

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="app">
      {/* HEADER */}

      <header className="app-header">
        <button
          type="button"
          className="back-button"
          onClick={() => navigate("/")}
          disabled={navigationDisabled}>
          <span className="material-symbols-sharp">arrow_back</span>
          Back to home
        </button>

        <div className="project-name">
          {isEditingName ? (
            <input
              className="project-name-input"
              type="text"
              value={draftName}
              autoFocus
              onChange={(event) => setDraftName(event.target.value)}
              onBlur={saveProjectName}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.currentTarget.blur();
                }

                if (event.key === "Escape") {
                  cancelEditingName();
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="project-name-button"
              onClick={startEditingName}
              title="Edit project name">
              <span>{projectName}</span>

              <span className="material-symbols-sharp">edit</span>
            </button>
          )}
        </div>

        <div className="save-status" aria-live="polite">
          <span className="save-indicator" />

          {paletteSaving
            ? "Saving palette..."
            : paletteSaveError
              ? paletteSaveError
              : imageLoading
                ? "Loading image..."
                : "Editing project"}
        </div>

        <button
          type="button"
          className="next-button"
          onClick={handleFinish}
          disabled={navigationDisabled}>
          Done / Next
          <span className="material-symbols-sharp">arrow_forward</span>
        </button>
      </header>

      {/* EDITOR LAYOUT */}

      <div className="editor-layout">
        {/* LEFT SIDEBAR */}

        <aside className="left-sidebar">
          <Toolbar
            selectedTool={selectedTool}
            onToolChange={handleToolChange}
            onUndo={handleUndo}
            onRedo={handleRedo}
            canUndo={canUndo && !historyDisabled}
            canRedo={canRedo && !historyDisabled}
            selectedHalfStitchDirection={selectedHalfStitchDirection}
            onHalfStitchDirectionChange={setSelectedHalfStitchDirection}
            settingsOpen={settingsOpen}
            onSettingsClick={handleToggleSettings}
            imageToolOpen={imageToolOpen}
            onImageToolClick={handleToggleImageTool}
            isResizing={isResizing}
            isImageDragging={isImageDragging}
          />

          {/* CANVAS SETTINGS PANEL */}

          {settingsOpen && (
            <CanvasSettingsPanel
              settings={settings}
              width={resizeDimensions?.width ?? pattern.width}
              height={resizeDimensions?.height ?? pattern.height}
              isResizing={isResizing}
              onSettingsChange={updateSettings}
              onToggleResize={handleToggleResize}
              onClose={handleCloseSettings}
            />
          )}

          {/* IMAGE TOOL PANEL */}

          {imageToolOpen && (
            <ImageToolPanel
              referenceImage={referenceImage}
              mode={imageMode}
              loading={imageLoading}
              error={imageError}
              isDragging={isImageDragging}
              onUpload={uploadImage}
              onModeChange={setImageMode}
              onOpacityChange={setImageOpacity}
              onToggleLock={toggleImageLock}
              onToggleVisibility={toggleImageVisibility}
              onReset={resetImageTransform}
              onRemove={removeImage}
              onClose={handleCloseImageTool}
            />
          )}
        </aside>

        {/* CANVAS AREA */}

        <main className="canvas-area">
          <PatternCanvas
            pattern={pattern}
            selectedTool={selectedTool}
            selectedColor={selectedColor}
            selectedHalfStitchDirection={selectedHalfStitchDirection}
            dmcCodeByHex={dmcCodeByHex}
            stitchSymbols={stitchSymbols}
            settings={settings}
            isResizing={isResizing}
            onResizeDimensionsChange={setResizeDimensions}
            referenceImage={referenceImage}
            imageElement={imageElement}
            imageToolOpen={imageToolOpen}
            imageMode={imageMode}
            isImageDragging={isImageDragging}
            onImageTransformChange={resizeImage}
            onImageDraggingChange={setIsImageDragging}
            onImageShift={shiftImage}
            onPatternChange={setPattern}
            onColorChange={setSelectedColor}
            onToolChange={handleToolChange}
            onSwapColorSelect={handleSwapFromColor}
            onStrokeStart={beginStroke}
            onStrokeEnd={endStroke}
          />

          {selectedTool === "swap" && !isResizing && !imageToolOpen && (
            <SwapToolPanel
              fromColor={swapFromColor}
              toColor={swapToColor}
              dmcCodeByHex={dmcCodeByHex}
              onReset={handleResetSwap}
              onClose={() => handleToolChange("pencil")}
            />
          )}
        </main>

        {/* RIGHT SIDEBAR */}

        <aside className="right-sidebar">
          <ColorPalette
            selectedColor={selectedColor}
            onColorChange={handlePaletteColorChange}
            pattern={pattern}
            selectedPaletteId={selectedPaletteId}
            onPaletteChange={handlePaletteChange}
            allColors={allColors}
            palettes={palettes}
            loading={loading}
            error={error}
            onPalettesUpdated={loadPalettes}
            paletteSaving={paletteSaving}
          />
        </aside>
      </div>
    </div>
  );
}

export default CanvasPage;
