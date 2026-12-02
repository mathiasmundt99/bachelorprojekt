import { useState } from "react";

import type {
  DMCColor,
  UserColorPalette,
} from "../../services/colorPaletteService";

import {
  addColorsToPalette,
  removeColorFromPalette,
  renameColorPalette,
} from "../../services/colorPaletteService";

import "../../styles/modals/NewProject.css";
import "../../styles/modals/CreatePalette.css";

interface EditPaletteModalProps {
  palette: UserColorPalette;
  allColors: DMCColor[];
  onBack: () => void;
  onSave: () => Promise<void>;
}

function EditPaletteModal({
  palette,
  allColors,
  onBack,
  onSave,
}: EditPaletteModalProps) {
  const [paletteName, setPaletteName] = useState(palette.name);
  const [search, setSearch] = useState("");

  const [selectedCodes, setSelectedCodes] = useState<string[]>(
    palette.colors.map((color) => color.code),
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // FILTER COLORS
  const filteredColors = allColors.filter((color) => {
    const query = search.toLowerCase().trim();

    return (
      color.code.toLowerCase().includes(query) ||
      color.name.toLowerCase().includes(query)
    );
  });

  // TOGGLE COLORS
  const toggleColor = (code: string) => {
    setSelectedCodes((previous) =>
      previous.includes(code)
        ? previous.filter((selected) => selected !== code)
        : [...previous, code],
    );
  };

  const selectedColors = allColors.filter((color) =>
    selectedCodes.includes(color.code),
  );

  // SAVE PALETTE CHANGES
  const handleSave = async () => {
    if (!paletteName.trim() || saving) return;

    setSaving(true);
    setError("");

    try {
      const originalCodes = new Set(palette.colors.map((color) => color.code));

      const updatedCodes = new Set(selectedCodes);

      const colorsToAdd = [...updatedCodes].filter(
        (code) => !originalCodes.has(code),
      );

      const colorsToRemove = [...originalCodes].filter(
        (code) => !updatedCodes.has(code),
      );

      // UPDATE NAME
      if (paletteName.trim() !== palette.name) {
        await renameColorPalette(palette.palette_id, paletteName.trim());
      }

      // REMOVE COLORS
      for (const code of colorsToRemove) {
        await removeColorFromPalette(palette.palette_id, code);
      }

      // ADD COLORS
      if (colorsToAdd.length > 0) {
        await addColorsToPalette(palette.palette_id, colorsToAdd);
      }

      await onSave();
    } catch (err) {
      console.error("Error updating palette:", err);

      setError(
        err instanceof Error ? err.message : "Could not update palette.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="new-project-overlay">
      <div
        className="new-project-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-palette-title"
      >
        {/* HEADER */}

        <header className="new-project-header">
          <button
            type="button"
            className="create-palette-back"
            onClick={onBack}
            disabled={saving}
          >
            ← Pattern setup
          </button>

          <span className="new-project-label">EDIT PALETTE</span>

          <h2 id="edit-palette-title">Edit your palette</h2>

          <p>Update the name and select your DMC colors.</p>

          <button
            type="button"
            className="new-project-close"
            onClick={onBack}
            aria-label="Back to pattern setup"
            disabled={saving}
          >
            ×
          </button>
        </header>

        {/* CONTENT */}

        <div className="new-project-content create-palette-content">
          {/* PALETTE NAME */}

          <div className="create-palette-name-field">
            <label htmlFor="edit-palette-name">Palette name</label>

            <div className="create-palette-name-input">
              <input
                id="edit-palette-name"
                type="text"
                maxLength={40}
                value={paletteName}
                onChange={(event) => setPaletteName(event.target.value)}
                disabled={saving}
              />

              <span>{paletteName.length}/40</span>
            </div>
          </div>

          {/* COLORS */}

          <div className="create-palette-colors-heading">
            <div>
              <h3>Choose thread colors</h3>
              <p>{selectedCodes.length} colors selected</p>
            </div>

            <div className="create-palette-search">
              <span className="material-symbols-sharp">search</span>

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name or number"
                aria-label="Search DMC colors"
              />
            </div>
          </div>

          <div className="create-palette-color-grid">
            {filteredColors.map((color) => {
              const isSelected = selectedCodes.includes(color.code);

              return (
                <button
                  key={color.code}
                  type="button"
                  className={`create-palette-color-card ${
                    isSelected ? "selected" : ""
                  }`}
                  onClick={() => toggleColor(color.code)}
                  aria-pressed={isSelected}
                  disabled={saving}
                >
                  <span
                    className="create-palette-color-swatch"
                    style={{ backgroundColor: color.hex }}
                  >
                    {isSelected && (
                      <span className="material-symbols-sharp">check</span>
                    )}
                  </span>

                  <span className="create-palette-color-info">
                    <strong>DMC {color.code}</strong>
                    <span>{color.name}</span>
                  </span>

                  <span className="create-palette-color-action">
                    <span className="material-symbols-sharp">
                      {isSelected ? "check" : "add"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {filteredColors.length === 0 && (
            <p className="create-palette-empty">
              No colors found. Try another search.
            </p>
          )}

          {error && (
            <p className="create-palette-empty" role="alert">
              {error}
            </p>
          )}
        </div>

        {/* FOOTER */}

        <footer className="new-project-footer create-palette-footer">
          <div className="create-palette-selection">
            <div>
              <strong>{selectedCodes.length} colors selected</strong>
              <p>Changes will be applied to this saved palette.</p>
            </div>

            <div className="create-palette-selected-preview">
              {selectedColors.slice(0, 8).map((color) => (
                <span
                  key={color.code}
                  style={{ backgroundColor: color.hex }}
                  title={`DMC ${color.code}`}
                />
              ))}

              {selectedColors.length > 8 && (
                <span className="create-palette-preview-more">
                  +{selectedColors.length - 8}
                </span>
              )}
            </div>
          </div>

          <div className="create-palette-footer-actions">
            <button
              type="button"
              className="new-project-cancel"
              onClick={onBack}
              disabled={saving}
            >
              CANCEL
            </button>

            <button
              type="button"
              className="new-project-create"
              onClick={handleSave}
              disabled={!paletteName.trim() || saving}
            >
              {saving ? "SAVING..." : "SAVE CHANGES"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default EditPaletteModal;
