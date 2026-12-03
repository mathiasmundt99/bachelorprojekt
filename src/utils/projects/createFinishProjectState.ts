import type { Project } from "../../types/project";
import type { FinishProjectState } from "../../types/finishProject";

import { createEmptyPattern } from "../canvas/createEmptyPattern";

export function createFinishProjectState(project: Project): FinishProjectState {
  const pattern =
    project.pattern_data ?? createEmptyPattern(project.width, project.height);

  return {
    projectId: project.project_id,
    projectName: project.name,

    width: pattern.width,
    height: pattern.height,

    fabricCount: project.fabric_count ?? 14,
    fabricColor: project.fabric_color ?? "Antique White",

    selectedPalette:
      project.palette_id === null ? "all" : String(project.palette_id),

    pattern,
  };
}
