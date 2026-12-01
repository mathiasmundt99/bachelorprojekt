import { useState } from "react";
import { useNavigate } from "react-router-dom";

import ProjectPreview from "./ProjectPreview";

import type { Project } from "../../types/project";

// ========================================
// PROPS
// ========================================

interface Props {
  project: Project;
  onEdit: (project: Project) => void;
  onDuplicate: (project: Project) => void;
  onDelete: (project: Project) => void;
}

// ========================================
// PROJECT CARD
// ========================================

function ProjectCard({ project, onEdit, onDuplicate, onDelete }: Props) {
  const navigate = useNavigate();

  const [isFlipped, setIsFlipped] = useState(false);

  const width = project.pattern_data?.width ?? project.width;

  const height = project.pattern_data?.height ?? project.height;

  // ========================================
  // OPEN PROJECT
  // ========================================

  function handleOpenProject() {
    navigate(`/canvas/${project.project_id}`);
  }

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className={`project-card-wrapper ${isFlipped ? "flipped" : ""}`}>
      <div className="project-card-inner">
        {/* FRONT */}

        <article className="project-card project-card-front" inert={isFlipped}>
          <button
            type="button"
            className="project-preview"
            onClick={handleOpenProject}
            disabled={isFlipped}
            aria-label={`Open ${project.name}`}
            title={`Open ${project.name}`}>
            <ProjectPreview project={project} />
          </button>

          {/* PROJECT INFO */}

          <div className="project-info">
            <div className="project-info-content">
              <h3 title={project.name}>{project.name}</h3>

              <p>
                {width} × {height} stitches · {project.fabric_count ?? 14} count
              </p>

              <p>
                {project.palette_id === null
                  ? "All thread colors"
                  : "Saved palette"}
              </p>
            </div>

            {/* PROJECT OPTIONS */}

            <button
              type="button"
              className="more-button"
              aria-label={`Options for ${project.name}`}
              aria-expanded={isFlipped}
              title="Project options"
              onClick={() => setIsFlipped(true)}>
              <span className="material-symbols-sharp" aria-hidden="true">
                more_horiz
              </span>
            </button>
          </div>
        </article>

        {/* BACK */}

        <article className="project-card project-card-back" inert={!isFlipped}>
          <div className="card-back-header">
            <h3 title={project.name}>{project.name}</h3>

            <button
              type="button"
              className="more-button"
              aria-label="Close options"
              title="Close options"
              onClick={() => setIsFlipped(false)}>
              <span className="material-symbols-sharp" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          {/* PROJECT ACTIONS */}

          <div className="card-back-options">
            <button
              type="button"
              onClick={() => {
                setIsFlipped(false);
                onEdit(project);
              }}>
              <span className="material-symbols-sharp" aria-hidden="true">
                edit
              </span>
              Edit project
            </button>

            <button
              type="button"
              onClick={() => {
                setIsFlipped(false);
                onDuplicate(project);
              }}>
              <span className="material-symbols-sharp" aria-hidden="true">
                content_copy
              </span>
              Duplicate project
            </button>

            <button
              type="button"
              className="delete-option"
              onClick={() => {
                setIsFlipped(false);
                onDelete(project);
              }}>
              <span className="material-symbols-sharp" aria-hidden="true">
                delete
              </span>
              Delete project
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}

export default ProjectCard;
