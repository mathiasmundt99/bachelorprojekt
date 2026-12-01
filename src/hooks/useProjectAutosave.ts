import { useCallback, useEffect, useRef, useState } from "react";

import { updateProject } from "../services/projectService";

import type { Pattern } from "../types/pattern";
import type { CanvasSettings } from "../types/canvasSettings";

// ========================================
// CONSTANTS
// ========================================

const AUTOSAVE_DELAY = 1000;

// ========================================
// TYPES
// ========================================

export type ProjectSaveStatus = "saved" | "unsaved" | "saving" | "error";

export type ProjectAutosaveData = {
  name: string;
  width: number;
  height: number;
  fabric_count: number;
  fabric_color: string;
  palette_id: number | null;
  pattern_data: Pattern;
  canvas_settings: CanvasSettings;
};

type UseProjectAutosaveOptions = {
  projectId: number;
  data: ProjectAutosaveData;
  paused?: boolean;
};

type SaveSnapshot = {
  data: ProjectAutosaveData;
  serialized: string;
};

// ========================================
// HELPERS
// ========================================

function createSnapshot(data: ProjectAutosaveData): SaveSnapshot {
  return {
    data,
    serialized: JSON.stringify(data),
  };
}

function getSaveError(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "Could not save project changes.";
}

// ========================================
// PROJECT AUTOSAVE
// ========================================

export function useProjectAutosave({
  projectId,
  data,
  paused = false,
}: UseProjectAutosaveOptions) {
  // ========================================
  // SAVE STATUS
  // ========================================

  const [status, setStatus] = useState<ProjectSaveStatus>("saved");

  const [saveError, setSaveError] = useState("");

  // ========================================
  // REFS
  // ========================================

  const latestSnapshotRef = useRef<SaveSnapshot>(createSnapshot(data));

  const savedSnapshotRef = useRef(latestSnapshotRef.current.serialized);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeSaveRef = useRef<Promise<boolean> | null>(null);

  const mountedRef = useRef(false);

  const pausedRef = useRef(paused);

  // ========================================
  // CLEAR AUTOSAVE TIMER
  // ========================================

  const clearSaveTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);

      timeoutRef.current = null;
    }
  }, []);

  // ========================================
  // CHECK FOR UNSAVED CHANGES
  // ========================================

  const hasPendingChanges = useCallback(() => {
    return latestSnapshotRef.current.serialized !== savedSnapshotRef.current;
  }, []);

  // ========================================
  // SAVE PROJECT
  // ========================================

  const saveProject = useCallback((): Promise<boolean> => {
    // Reuse an existing save instead of starting
    // another database request.

    if (activeSaveRef.current) {
      return activeSaveRef.current;
    }

    if (!hasPendingChanges()) {
      if (mountedRef.current) {
        setStatus("saved");
        setSaveError("");
      }

      return Promise.resolve(true);
    }

    if (mountedRef.current) {
      setStatus("saving");
      setSaveError("");
    }

    async function performSave(): Promise<boolean> {
      try {
        while (hasPendingChanges()) {
          if (!mountedRef.current) {
            return false;
          }

          if (pausedRef.current) {
            setStatus("unsaved");

            return false;
          }

          const snapshot = latestSnapshotRef.current;

          // Save pattern, dimensions and project
          // settings in one database request.

          await updateProject(projectId, snapshot.data);

          savedSnapshotRef.current = snapshot.serialized;

          // If the user made more changes while
          // saving, the loop saves the newest version.
        }

        if (mountedRef.current) {
          setStatus("saved");
          setSaveError("");
        }

        return true;
      } catch (error) {
        console.error("Project autosave failed:", error);

        if (mountedRef.current) {
          setStatus("error");
          setSaveError(getSaveError(error));
        }

        return false;
      }
    }

    const savePromise = performSave().finally(() => {
      activeSaveRef.current = null;
    });

    activeSaveRef.current = savePromise;

    return savePromise;
  }, [projectId, hasPendingChanges]);

  // ========================================
  // FLUSH PENDING CHANGES
  // ========================================

  const flushSave = useCallback(async (): Promise<boolean> => {
    clearSaveTimer();

    if (pausedRef.current) {
      return false;
    }

    // Wait for any active save and then check
    // whether more changes need to be saved.

    while (true) {
      const success = await saveProject();

      if (!success) {
        return false;
      }

      if (!hasPendingChanges()) {
        return true;
      }
    }
  }, [clearSaveTimer, saveProject, hasPendingChanges]);

  // ========================================
  // RETRY FAILED SAVE
  // ========================================

  const retrySave = useCallback(async () => {
    return flushSave();
  }, [flushSave]);

  // ========================================
  // COMPONENT LIFECYCLE
  // ========================================

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      clearSaveTimer();
    };
  }, [clearSaveTimer]);

  // ========================================
  // AUTOMATIC SAVE
  // ========================================

  useEffect(() => {
    latestSnapshotRef.current = createSnapshot(data);

    pausedRef.current = paused;

    clearSaveTimer();

    // Do not save while the user is drawing
    // or performing another paused operation.

    if (paused) {
      if (hasPendingChanges() && !activeSaveRef.current) {
        setStatus("unsaved");
      }

      return;
    }

    // An active save will handle any newer changes.

    if (activeSaveRef.current) {
      return;
    }

    // Do not save unchanged project data.

    if (!hasPendingChanges()) {
      setStatus("saved");
      setSaveError("");

      return;
    }

    setStatus("unsaved");
    setSaveError("");

    // Restart the timer whenever project data changes.

    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;

      void saveProject();
    }, AUTOSAVE_DELAY);

    return clearSaveTimer;
  }, [data, paused, clearSaveTimer, hasPendingChanges, saveProject]);

  // ========================================
  // BEFORE UNLOAD
  // ========================================

  useEffect(() => {
    if (status === "saved") {
      return;
    }

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (!hasPendingChanges() && !activeSaveRef.current) {
        return;
      }

      event.preventDefault();

      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [status, hasPendingChanges]);

  // ========================================
  // RETURN AUTOSAVE STATE
  // ========================================

  return {
    status,
    saveError,

    isSaving: status === "saving",

    hasUnsavedChanges: status !== "saved",

    flushSave,
    retrySave,
  };
}
