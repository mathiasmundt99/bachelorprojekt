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

import {
  useProjectAutosave,
  type ProjectAutosaveData,
} from "../hooks/useProjectAutosave";

import { swapColors } from "../utils/canvas/swapColors";
import { createDmcCodeMap } from "../utils/colors/colorUtils";
import { createStitchSymbolMap } from "../utils/canvas/stitchSymbols";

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

  const fabricCount = project.fabric_count ?? 14;
  const fabricColor = project.fabric_color ?? "Antique White";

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

  const dmcCodeByHex = useMemo(() => createDmcCodeMap(allColors), [allColors]);

  const stitchSymbols = useMemo(
    () => createStitchSymbolMap(dmcCodeByHex),
    [dmcCodeByHex],
  );

  function handlePaletteChange(paletteId: string) {
    if (paletteId === selectedPaletteId) {
      return;
    }

    if (paletteId !== "all") {
      const numericId = Number(paletteId);

      if (!Number.isSafeInteger(numericId) || numericId <= 0) {
        return;
      }
    }

    setSelectedPaletteId(paletteId);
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
    isDrawing,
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

      fabricCount,
      fabricColor,

      selectedPalette: selectedPaletteId,

      pattern,
    }),
    [
      projectId,
      projectName,
      fabricCount,
      fabricColor,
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
  // PROJECT AUTOSAVE
  // ========================================

  const autosaveData = useMemo<ProjectAutosaveData>(
    () => ({
      name: projectName,

      width: pattern.width,
      height: pattern.height,

      fabric_count: fabricCount,
      fabric_color: fabricColor,

      palette_id:
        selectedPaletteId === "all" ? null : Number(selectedPaletteId),

      pattern_data: pattern,

      canvas_settings: settings,
    }),
    [
      projectName,
      pattern,
      fabricCount,
      fabricColor,
      selectedPaletteId,
      settings,
    ],
  );

  const autosavePaused =
    isDrawing || resizeDimensions !== null || isImageDragging;

  const {
    status: saveStatus,
    saveError,
    flushSave,
    retrySave,
  } = useProjectAutosave({
    projectId,
    data: autosaveData,
    paused: autosavePaused,
  });

  // ========================================
  // SAVE STATUS LABEL
  // ========================================

  const saveStatusLabels = {
    saved: "All changes saved",
    unsaved: "Unsaved changes",
    saving: "Saving changes...",
    error: "Save failed",
  };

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

  const historyDisabled =
    resizeDimensions !== null || isImageDragging || isDrawing;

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

  const [isNavigating, setIsNavigating] = useState(false);

  const navigationLockRef = useRef(false);

  const navigationDisabled =
    isNavigating ||
    isEditingName ||
    isDrawing ||
    imageLoading ||
    isImageDragging ||
    resizeDimensions !== null;

  async function handleNavigation(destination: string) {
    if (navigationDisabled || navigationLockRef.current) {
      return;
    }

    navigationLockRef.current = true;
    setIsNavigating(true);

    try {
      const success = await flushSave();

      if (!success) {
        return;
      }

      navigate(destination);
    } finally {
      navigationLockRef.current = false;
      setIsNavigating(false);
    }
  }

  function handleBackHome() {
    void handleNavigation("/");
  }

  function handleFinish() {
    void handleNavigation(`/finished/${projectId}`);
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
          onClick={handleBackHome}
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
              disabled={isNavigating}
              title="Edit project name">
              <span>{projectName}</span>

              <span className="material-symbols-sharp">edit</span>
            </button>
          )}
        </div>

        <div
          className={`save-status save-status--${saveStatus}`}
          title={saveError || undefined}>
          <span className="save-indicator" aria-hidden="true" />

          <span role="status" aria-live="polite">
            {saveStatusLabels[saveStatus]}
          </span>

          {saveStatus === "error" && (
            <button
              type="button"
              className="save-retry-button"
              onClick={() => void retrySave()}
              disabled={autosavePaused || isNavigating}
              title={saveError}>
              <span className="material-symbols-sharp">refresh</span>
              Retry
            </button>
          )}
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

      <div className="editor-layout" inert={isNavigating}>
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
            paletteSaving={false}
          />
        </aside>
      </div>
    </div>
  );
}

export default CanvasPage;
