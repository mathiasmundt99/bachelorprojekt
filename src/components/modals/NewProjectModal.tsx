import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import CreatePaletteModal from "./CreatePaletteModal";
import EditPaletteModal from "./EditPaletteModal";

import type { CustomPalette } from "../../types/palette";
import type { Project } from "../../types/project";

import { useColorPalettes } from "../../hooks/useColorPalettes";

import {
  createProject,
  getProjectById,
  updateProject,
  type ProjectInput,
  type UpdateProjectInput,
} from "../../services/projectService";

import {
  resizePattern,
  countRemovedStitches,
} from "../../utils/canvas/resizePattern";

import { deleteColorPalette } from "../../services/colorPaletteService";

import "../../styles/modals/NewProject.css";

// ========================================
// MODAL PROPS
// ========================================

interface NewProjectModalProps {
  onClose: () => void;
  project?: Project;
  onProjectUpdated?: (project: Project) => void;
}

// ========================================
// FABRIC OPTIONS
// ========================================

const fabricCounts = [11, 14, 16, 18];

const fabricColors = [
  { name: "Antique White", hex: "#F5F0E6" },
  { name: "White", hex: "#FFFFFF" },
  { name: "Cream", hex: "#F5E6C8" },
  { name: "Natural", hex: "#D9C7A5" },
  { name: "Light Blue", hex: "#D7E9F0" },
  { name: "Black", hex: "#292929" },
];

// ========================================
// NEW PROJECT MODAL
// ========================================

function NewProjectModal({
  onClose,
  project,
  onProjectUpdated,
}: NewProjectModalProps) {
  const navigate = useNavigate();

  const isEditing = Boolean(project);

  // ========================================
  // PROJECT NAME
  // ========================================

  const [projectName, setProjectName] = useState(
    project?.name ?? "Untitled Project",
  );

  // ========================================
  // PATTERN SIZE
  // ========================================

  const [width, setWidth] = useState(
    project?.pattern_data?.width ?? project?.width ?? 100,
  );

  const [height, setHeight] = useState(
    project?.pattern_data?.height ?? project?.height ?? 80,
  );

  // ========================================
  // FABRIC
  // ========================================

  const [fabricCount, setFabricCount] = useState(project?.fabric_count ?? 14);

  const [fabricColor, setFabricColor] = useState(
    project?.fabric_color ?? "Antique White",
  );

  // ========================================
  // COLOR PALETTE
  // ========================================

  const [selectedPalette, setSelectedPalette] = useState(
    project?.palette_id == null ? "all" : String(project.palette_id),
  );

  const {
    palettes: customPalettes,
    allColors,
    loading: loadingPalettes,
    error: paletteError,
    loadPalettes,
  } = useColorPalettes();

  // ========================================
  // PROJECT SAVE STATE
  // ========================================

  const [isCreatingProject, setIsCreatingProject] = useState(false);

  const [createError, setCreateError] = useState("");

  const savingProjectRef = useRef(false);

  // ========================================
  // CREATE PALETTE MODAL
  // ========================================

  const [isCreatingPalette, setIsCreatingPalette] = useState(false);
  const [editingPaletteId, setEditingPaletteId] = useState<number | null>(null);

  // PALETTE DELETE

  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [deletingPaletteId, setDeletingPaletteId] = useState<number | null>(
    null,
  );

  const [paletteActionError, setPaletteActionError] = useState("");

  // ========================================
  // SIZE CALCULATOR
  // ========================================

  const widthInCm = (width / fabricCount) * 2.54;

  const heightInCm = (height / fabricCount) * 2.54;

  // ========================================
  // SAVE NEW PALETTE
  // ========================================

  const handlePaletteSave = async (palette: CustomPalette) => {
    await loadPalettes();

    setSelectedPalette(String(palette.id));

    setIsCreatingPalette(false);
  };

  // DELETE PALETTE

  const handleDeletePalette = async (paletteId: number) => {
    try {
      setDeletingPaletteId(paletteId);
      setPaletteActionError("");

      await deleteColorPalette(paletteId);

      // Reset selection if the deleted palette was selected
      if (selectedPalette === String(paletteId)) {
        setSelectedPalette("all");
      }

      await loadPalettes();

      setConfirmDeleteId(null);
    } catch (error) {
      console.error("Error deleting palette:", error);

      setPaletteActionError(
        error instanceof Error ? error.message : "Could not delete palette.",
      );
    } finally {
      setDeletingPaletteId(null);
    }
  };

  // CREATE OR UPDATE PROJECT

  const handleClose = () => {
    if (savingProjectRef.current) {
      return;
    }

    onClose();
  };

  // ========================================
  // CREATE OR UPDATE PROJECT
  // ========================================

  const handleCreatePattern = async () => {
    if (savingProjectRef.current) {
      return;
    }

    setCreateError("");

    // Validate pattern dimensions
    if (
      !Number.isSafeInteger(width) ||
      !Number.isSafeInteger(height) ||
      width < 1 ||
      height < 1
    ) {
      setCreateError("Please enter valid pattern dimensions.");
      return;
    }

    // Validate selected palette
    const paletteId =
      selectedPalette === "all" ? null : Number(selectedPalette);

    if (
      paletteId !== null &&
      (!Number.isSafeInteger(paletteId) || paletteId <= 0)
    ) {
      setCreateError("Please select a valid color palette.");
      return;
    }

    savingProjectRef.current = true;
    setIsCreatingProject(true);

    try {
      const projectData: ProjectInput = {
        name: projectName.trim() || "Untitled Project",

        width,
        height,

        fabric_count: fabricCount,
        fabric_color: fabricColor,

        palette_id: paletteId,
      };

      // ========================================
      // UPDATE EXISTING PROJECT
      // ========================================

      if (project) {
        const latestProject = await getProjectById(project.project_id);

        const originalPattern = latestProject.pattern_data;

        const updates: UpdateProjectInput = {
          ...projectData,
        };

        // Resize saved pattern if dimensions have changed
        if (
          originalPattern &&
          (originalPattern.width !== width || originalPattern.height !== height)
        ) {
          const resizedPattern = resizePattern(originalPattern, {
            left: 0,
            top: 0,
            right: width,
            bottom: height,
          });

          const removedStitches = countRemovedStitches(
            originalPattern,
            resizedPattern,
          );

          // Confirm before removing existing stitches
          if (removedStitches > 0) {
            const stitchLabel = removedStitches === 1 ? "stitch" : "stitches";

            const confirmed = window.confirm(
              `Resizing this pattern will permanently remove ` +
                `${removedStitches} ${stitchLabel}.\n\n` +
                `Do you want to continue?`,
            );

            if (!confirmed) {
              return;
            }
          }

          updates.pattern_data = resizedPattern;
        }

        // Save project details and resized pattern together
        const updatedProject = await updateProject(project.project_id, updates);

        onProjectUpdated?.(updatedProject);

        onClose();

        return;
      }

      // ========================================
      // CREATE NEW PROJECT
      // ========================================

      const newProject = await createProject(projectData);

      navigate(`/canvas/${newProject.project_id}`);
    } catch (error) {
      console.error("Error saving project:", error);

      setCreateError(
        typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
          ? error.message
          : "Could not save project.",
      );
    } finally {
      savingProjectRef.current = false;

      setIsCreatingProject(false);
    }
  };

  // ========================================
  // ALL PALETTE OPTIONS
  // ========================================

  const allPaletteOptions = [
    {
      id: "all",
      name: "All thread colors",
      description: `${allColors.length} available DMC colors`,
      colors: allColors.slice(0, 4).map((color) => color.hex),
    },

    ...customPalettes.map((palette) => ({
      id: String(palette.palette_id),
      name: palette.name,
      description: `Saved palette · ${palette.colors.length} colors`,
      colors: palette.colors.slice(0, 4).map((color) => color.hex),
    })),
  ];

  // SELECTED PALETTE FOR EDITING

  const editingPalette = customPalettes.find(
    (palette) => palette.palette_id === editingPaletteId,
  );

  // SHOW EDIT PALETTE MODAL

  if (editingPalette) {
    return (
      <EditPaletteModal
        palette={editingPalette}
        allColors={allColors}
        onBack={() => setEditingPaletteId(null)}
        onSave={async () => {
          await loadPalettes();
          setEditingPaletteId(null);
        }}
      />
    );
  }

  // SHOW CREATE PALETTE MODAL

  if (isCreatingPalette) {
    return (
      <CreatePaletteModal
        onBack={() => setIsCreatingPalette(false)}
        onSave={handlePaletteSave}
      />
    );
  }

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="new-project-overlay">
      <div
        className="new-project-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-project-title"
        aria-busy={isCreatingProject}>
        {/* HEADER */}

        <header className="new-project-header">
          <span className="new-project-label">
            {isEditing ? "EDIT PROJECT" : "NEW PROJECT"}
          </span>

          <button
            type="button"
            className="new-project-close"
            onClick={handleClose}
            disabled={isCreatingProject}
            aria-label="Close modal">
            ×
          </button>

          <h2 id="new-project-title">
            {isEditing ? "Edit your pattern" : "Set up your pattern"}
          </h2>

          <p>You can change these details later.</p>
        </header>

        {/* CONTENT */}

        <div className="new-project-content">
          {/* PROJECT NAME */}

          <section className="new-project-name-section">
            <label htmlFor="new-project-name">PROJECT NAME</label>

            <input
              id="new-project-name"
              type="text"
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
              maxLength={100}
              placeholder="Untitled Project"
              disabled={isCreatingProject}
            />
          </section>

          {/* 01 - PATTERN SIZE */}

          <section className="new-project-section">
            <div className="new-project-section-heading">
              <span className="new-project-section-number">01</span>

              <h3>Pattern size</h3>
            </div>

            <p className="new-project-section-description">
              Choose the dimensions of your pattern.
            </p>

            <div className="pattern-size-fields">
              <div className="pattern-size-field">
                <label htmlFor="pattern-width">WIDTH (STITCHES)</label>

                <input
                  id="pattern-width"
                  type="number"
                  min="1"
                  step="1"
                  value={width}
                  disabled={isCreatingProject}
                  onChange={(event) => {
                    const value = Number(event.target.value);

                    if (Number.isFinite(value)) {
                      setWidth(Math.max(1, Math.round(value)));
                    }
                  }}
                />
              </div>

              <div className="pattern-size-field">
                <label htmlFor="pattern-height">HEIGHT (STITCHES)</label>

                <input
                  id="pattern-height"
                  type="number"
                  min="1"
                  step="1"
                  value={height}
                  disabled={isCreatingProject}
                  onChange={(event) => {
                    const value = Number(event.target.value);

                    if (Number.isFinite(value)) {
                      setHeight(Math.max(1, Math.round(value)));
                    }
                  }}
                />
              </div>
            </div>

            {/* SIZE CALCULATOR */}

            <div className="pattern-size-calculator">
              <span className="material-symbols-sharp">calculate</span>

              <div>
                <strong>Size calculator</strong>

                <p>
                  {width} × {height} stitches ={" "}
                  <strong>
                    {widthInCm.toFixed(1)} × {heightInCm.toFixed(1)} cm
                  </strong>{" "}
                  on {fabricCount} count fabric
                </p>
              </div>
            </div>
          </section>

          {/* 02 - FABRIC */}

          <section className="new-project-section fabric-section">
            <div className="new-project-section-heading">
              <span className="new-project-section-number">02</span>

              <h3>Fabric</h3>
            </div>

            <p className="new-project-section-description">
              Select your fabric count and base color.
            </p>

            <h4 className="fabric-label">FABRIC COUNT</h4>

            <div className="fabric-count-options">
              {fabricCounts.map((count) => (
                <button
                  key={count}
                  type="button"
                  className={`fabric-count-option ${
                    fabricCount === count ? "selected" : ""
                  }`}
                  onClick={() => setFabricCount(count)}
                  disabled={isCreatingProject}
                  aria-pressed={fabricCount === count}>
                  <strong>{count}</strong>

                  <span>COUNT</span>
                </button>
              ))}
            </div>

            <h4 className="fabric-label">FABRIC COLOR</h4>

            <div className="fabric-color-options">
              {fabricColors.map((color) => (
                <button
                  key={color.name}
                  type="button"
                  className={`fabric-color-option ${
                    fabricColor === color.name ? "selected" : ""
                  }`}
                  style={{ backgroundColor: color.hex }}
                  onClick={() => setFabricColor(color.name)}
                  disabled={isCreatingProject}
                  aria-label={color.name}
                  aria-pressed={fabricColor === color.name}
                  title={color.name}>
                  {fabricColor === color.name && (
                    <span className="fabric-color-check">✓</span>
                  )}
                </button>
              ))}
            </div>

            <p className="fabric-selected-color">
              Selected: <strong>{fabricColor}</strong>
            </p>
          </section>

          {/* 03 - COLOR PALETTE */}

          <section className="new-project-section palette-section">
            <div className="new-project-section-heading">
              <span className="new-project-section-number">03</span>

              <h3>Color palette</h3>
            </div>

            <p className="new-project-section-description">
              Start with every color, or one of your saved sets.
            </p>

            {loadingPalettes ? (
              <p>Loading your palettes...</p>
            ) : paletteError ? (
              <p>{paletteError}</p>
            ) : (
              <div className="new-project-palette-options">
                {allPaletteOptions.map((palette) => {
                  const isCustomPalette = palette.id !== "all";
                  const paletteId = Number(palette.id);

                  return (
                    <div key={palette.id} className="new-project-palette-row">
                      {/* PALETTE SELECTION */}

                      <button
                        type="button"
                        className={`new-project-palette-option ${
                          selectedPalette === palette.id ? "selected" : ""
                        }`}
                        onClick={() => {
                          setSelectedPalette(palette.id);
                          setConfirmDeleteId(null);
                          setPaletteActionError("");
                        }}
                        aria-pressed={selectedPalette === palette.id}>
                        <span className="new-project-palette-radio">
                          {selectedPalette === palette.id && (
                            <span className="new-project-palette-radio-dot" />
                          )}
                        </span>

                        <span className="new-project-palette-info">
                          <strong>{palette.name}</strong>
                          <span>{palette.description}</span>
                        </span>

                        <span className="new-project-palette-preview">
                          {palette.colors.map((color, index) => (
                            <span
                              key={index}
                              className="new-project-palette-swatch"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </span>
                      </button>

                      {/* PALETTE ACTIONS */}

                      {isCustomPalette && (
                        <div className="new-project-palette-actions">
                          {confirmDeleteId === paletteId ? (
                            <>
                              <button
                                type="button"
                                className="palette-delete-confirm"
                                onClick={() => handleDeletePalette(paletteId)}
                                disabled={deletingPaletteId !== null}>
                                {deletingPaletteId === paletteId
                                  ? "DELETING..."
                                  : "CONFIRM"}
                              </button>

                              <button
                                type="button"
                                className="palette-delete-cancel"
                                onClick={() => setConfirmDeleteId(null)}
                                disabled={deletingPaletteId !== null}>
                                CANCEL
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="palette-edit-button"
                                onClick={() => {
                                  setEditingPaletteId(paletteId);
                                  setPaletteActionError("");
                                }}
                                disabled={deletingPaletteId !== null}>
                                EDIT
                              </button>

                              <button
                                type="button"
                                className="palette-delete-button"
                                onClick={() => {
                                  setConfirmDeleteId(paletteId);
                                  setPaletteActionError("");
                                }}
                                disabled={deletingPaletteId !== null}>
                                DELETE
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {allPaletteOptions.map((palette) => (
                  <button
                    key={palette.id}
                    type="button"
                    className={`new-project-palette-option ${
                      selectedPalette === palette.id ? "selected" : ""
                    }`}
                    onClick={() => setSelectedPalette(palette.id)}
                    disabled={isCreatingProject}
                    aria-pressed={selectedPalette === palette.id}>
                    <span className="new-project-palette-radio">
                      {selectedPalette === palette.id && (
                        <span className="new-project-palette-radio-dot" />
                      )}
                    </span>

                    <span className="new-project-palette-info">
                      <strong>{palette.name}</strong>

                      <span>{palette.description}</span>
                    </span>

                    <span className="new-project-palette-preview">
                      {palette.colors.map((color, index) => (
                        <span
                          key={index}
                          className="new-project-palette-swatch"
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {paletteActionError && (
              <p className="palette-action-error" role="alert">
                {paletteActionError}
              </p>
            )}

            {/* CREATE NEW PALETTE */}

            <button
              type="button"
              className="new-project-palette-add"
              onClick={() => setIsCreatingPalette(true)}
              disabled={isCreatingProject}>
              + Create a new palette
            </button>
          </section>
        </div>

        {/* FOOTER */}

        <footer className="new-project-footer">
          {createError && <p role="alert">{createError}</p>}

          <button
            type="button"
            className="new-project-cancel"
            onClick={handleClose}
            disabled={isCreatingProject}>
            CANCEL
          </button>

          <button
            type="button"
            className="new-project-create"
            onClick={handleCreatePattern}
            disabled={isCreatingProject || loadingPalettes}>
            {isCreatingProject
              ? isEditing
                ? "SAVING..."
                : "CREATING..."
              : isEditing
                ? "SAVE CHANGES →"
                : "CREATE PATTERN →"}
          </button>
        </footer>
      </div>
    </div>
  );
}

export default NewProjectModal;
