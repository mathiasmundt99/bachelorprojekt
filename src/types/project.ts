import type { Pattern } from "./pattern";
import type { CanvasSettings } from "./canvasSettings";
import type { StoredReferenceImage } from "./referenceImage";

export interface Project {
  project_id: number;
  user_id: string;

  name: string;
  width: number;
  height: number;

  fabric_count: number | null;
  fabric_color: string | null;
  palette_id: number | null;

  pattern_data: Pattern | null;
  canvas_settings: CanvasSettings | null;
  reference_image: StoredReferenceImage | null;

  created_at: string | null;
  updated_at: string | null;
}
