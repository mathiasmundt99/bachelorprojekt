import { useEffect, useState } from "react";
import { useMatch, useNavigate } from "react-router-dom";

import CanvasPage from "./CanvasPage";
import FinishPage from "./FinishPage";
import "../styles/ProjectWorkspace.css";

import { getProjectById } from "../services/projectService";

import { createFinishProjectState } from "../utils/projects/createFinishProjectState";

import type { Project } from "../types/project";
import type { FinishProjectState } from "../types/finishProject";

// ========================================
// TYPES
// ========================================

type LoadedWorkspaceProps = {
  project: Project;
  isFinished: boolean;
};

type ProjectLoaderProps = {
  projectId: number;
  isFinished: boolean;
};

// ========================================
// LOADED WORKSPACE
// ========================================

function LoadedWorkspace({ project, isFinished }: LoadedWorkspaceProps) {
  const [initialProject] = useState<FinishProjectState>(() =>
    createFinishProjectState(project),
  );

  const [currentProject, setCurrentProject] =
    useState<FinishProjectState>(initialProject);

  return (
    <div>
      <div hidden={isFinished}>
        <CanvasPage
          project={project}
          initialPattern={initialProject.pattern}
          isActive={!isFinished}
          onProjectChange={setCurrentProject}
        />
      </div>

      {isFinished && <FinishPage project={currentProject} />}
    </div>
  );
}

// ========================================
// PROJECT LOADER
// ========================================

function ProjectLoader({ projectId, isFinished }: ProjectLoaderProps) {
  const navigate = useNavigate();

  const [project, setProject] = useState<Project | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [retryCount, setRetryCount] = useState(0);

  // ========================================
  // LOAD PROJECT
  // ========================================

  useEffect(() => {
    let cancelled = false;

    async function loadProject() {
      setLoading(true);
      setError("");
      setProject(null);

      try {
        const data = await getProjectById(projectId);

        if (cancelled) return;

        setProject(data);
      } catch (err) {
        if (cancelled) return;

        console.error("Error loading project:", err);

        setError(
          err instanceof Error ? err.message : "Could not load the project.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProject();

    return () => {
      cancelled = true;
    };
  }, [projectId, retryCount]);

  // ========================================
  // LOADING
  // ========================================

  if (loading) {
    return (
      <div className="workspace-status-page" role="status" aria-live="polite">
        <div className="workspace-status-card">
          <span
            className="material-symbols-sharp workspace-loading-icon"
            aria-hidden="true">
            progress_activity
          </span>

          <h1>Loading project...</h1>

          <p>Getting your project from the database.</p>
        </div>
      </div>
    );
  }

  // ========================================
  // ERROR
  // ========================================

  if (error || !project) {
    return (
      <div className="workspace-status-page">
        <div className="workspace-status-card">
          <span
            className="material-symbols-sharp workspace-status-icon"
            aria-hidden="true">
            error
          </span>

          <h1>Could not load project</h1>

          <p role="alert">{error || "Project not found."}</p>

          <div className="workspace-status-actions">
            <button type="button" onClick={() => navigate("/")}>
              <span className="material-symbols-sharp">arrow_back</span>
              Back to home
            </button>

            <button
              type="button"
              className="workspace-retry-button"
              onClick={() => setRetryCount((current) => current + 1)}>
              <span className="material-symbols-sharp">refresh</span>
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ========================================
  // LOADED PROJECT
  // ========================================

  return <LoadedWorkspace project={project} isFinished={isFinished} />;
}

// ========================================
// PROJECT WORKSPACE
// ========================================

function ProjectWorkspace() {
  const navigate = useNavigate();

  const canvasMatch = useMatch("/canvas/:id");
  const finishMatch = useMatch("/finished/:id");

  const projectId = Number(canvasMatch?.params.id ?? finishMatch?.params.id);

  const isFinished = finishMatch !== null;

  // ========================================
  // INVALID ROUTE
  // ========================================

  if (
    (!canvasMatch && !finishMatch) ||
    !Number.isSafeInteger(projectId) ||
    projectId <= 0
  ) {
    return (
      <div className="workspace-status-page">
        <div className="workspace-status-card">
          <span
            className="material-symbols-sharp workspace-status-icon"
            aria-hidden="true">
            error
          </span>

          <h1>Project not found</h1>

          <p>The project URL is invalid.</p>

          <div className="workspace-status-actions">
            <button type="button" onClick={() => navigate("/")}>
              <span className="material-symbols-sharp">arrow_back</span>
              Back to home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ========================================
  // RENDER
  // ========================================

  return (
    <ProjectLoader
      key={projectId}
      projectId={projectId}
      isFinished={isFinished}
    />
  );
}

export default ProjectWorkspace;
