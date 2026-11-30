import { supabase } from "../lib/supabase";

import type { Project } from "../types/project";
import type { Pattern } from "../types/pattern";
import type { CanvasSettings } from "../types/canvasSettings";
import type { StoredReferenceImage } from "../types/referenceImage";

// ========================================
// TYPES
// ========================================

export interface ProjectInput {
  name: string;
  width: number;
  height: number;
  fabric_count: number;
  fabric_color: string;
  palette_id: number | null;
}

export type UpdateProjectInput = Partial<
  ProjectInput & {
    pattern_data: Pattern | null;
    canvas_settings: CanvasSettings | null;
    reference_image: StoredReferenceImage | null;
  }
>;

// ========================================
// AUTHENTICATION
// ========================================

async function checkAuthenticatedUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) throw error;

  if (!user) {
    throw new Error("Du skal være logget ind.");
  }

  return user;
}

// ========================================
// VALIDATION
// ========================================

function validateProjectId(projectId: number) {
  if (!Number.isSafeInteger(projectId) || projectId <= 0) {
    throw new Error("Ugyldigt projekt-ID.");
  }
}

// ========================================
// CREATE - OPRET PROJEKT
// ========================================

export async function createProject(project: ProjectInput): Promise<Project> {
  const user = await checkAuthenticatedUser();

  const { data, error } = await supabase
    .from("projects")
    .insert({
      user_id: user.id,
      ...project,
    })
    .select()
    .single();

  if (error) {
    console.error("Fejl ved oprettelse af projekt:", error.message);

    throw error;
  }

  return data;
}

// ========================================
// READ - HENT BRUGERENS PROJEKTER
// ========================================

export async function getUserProjects(): Promise<Project[]> {
  const user = await checkAuthenticatedUser();

  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Fejl ved hentning af projekter:", error.message);

    throw error;
  }

  return data ?? [];
}

// ========================================
// READ - HENT ET BESTEMT PROJEKT
// ========================================

export async function getProjectById(projectId: number): Promise<Project> {
  validateProjectId(projectId);

  const user = await checkAuthenticatedUser();

  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Fejl ved hentning af projekt:", error.message);

    throw error;
  }

  if (!data) {
    throw new Error("Projektet blev ikke fundet, eller du har ikke adgang.");
  }

  return data;
}

// ========================================
// UPDATE - REDIGER PROJEKT
// ========================================

export async function updateProject(
  projectId: number,
  updates: UpdateProjectInput,
): Promise<Project> {
  validateProjectId(projectId);

  const user = await checkAuthenticatedUser();

  if (Object.keys(updates).length === 0) {
    throw new Error("Ingen ændringer at gemme.");
  }

  const { data, error } = await supabase
    .from("projects")
    .update(updates)
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .select()
    .maybeSingle();

  if (error) {
    console.error("Fejl ved opdatering af projekt:", error.message);

    throw error;
  }

  if (!data) {
    throw new Error("Projektet blev ikke fundet, eller du har ikke adgang.");
  }

  return data;
}

// ========================================
// DELETE - SLET PROJEKT
// ========================================

export async function deleteProject(projectId: number): Promise<Project> {
  validateProjectId(projectId);

  const user = await checkAuthenticatedUser();

  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .select()
    .maybeSingle();

  if (error) {
    console.error("Fejl ved sletning af projekt:", error.message);

    throw error;
  }

  if (!data) {
    throw new Error("Projektet blev ikke fundet, eller du har ikke adgang.");
  }

  return data;
}
