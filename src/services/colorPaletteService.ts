import { supabase } from "../lib/supabase";

// TYPES

export interface DMCColor {
  id: number;
  code: string;
  name: string;
  hex: string;
}

export type PaletteColor = DMCColor;

export interface UserColorPalette {
  palette_id: number;
  name: string;
  colors: PaletteColor[];
}

// AUTHENTICATION

async function getAuthenticatedUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) throw error;

  if (!user) {
    throw new Error("User not authenticated.");
  }

  return user;
}

// CHECK PALETTE OWNERSHIP

async function checkPaletteOwnership(
  paletteId: number,
  userId: string,
) {
  const { data, error } = await supabase
    .from("color_palettes")
    .select("palette_id")
    .eq("palette_id", paletteId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    throw new Error("Palette not found or access denied.");
  }
}

// ========================================
// READ - FETCH ALL DMC COLORS
// ========================================

export const getAllDMCColors = async (): Promise<DMCColor[]> => {
  const { data, error } = await supabase
    .from("dmc_colors")
    .select("color_id, dmc_code, color_name, hex_code")
    .order("dmc_code");

  if (error) {
    console.error("Error fetching DMC colors:", error.message);
    throw error;
  }

  return (data ?? []).map((color) => ({
    id: color.color_id,
    code: color.dmc_code,
    name: color.color_name,
    hex: color.hex_code,
  }));
};

// ========================================
// READ - FETCH USER COLOR PALETTES
// ========================================

export const getUserColorPalettes = async (
  allColors?: DMCColor[],
): Promise<UserColorPalette[]> => {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;

  if (!user) return [];

  const { data: palettes, error: paletteError } = await supabase
    .from("color_palettes")
    .select("palette_id, name")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (paletteError) throw paletteError;

  if (!palettes?.length) return [];

  const paletteIds = palettes.map(
    (palette) => palette.palette_id,
  );

  const { data: paletteColors, error: colorsError } = await supabase
    .from("palette_colors")
    .select("palette_id, dmc_code")
    .in("palette_id", paletteIds);

  if (colorsError) throw colorsError;

  const dmcColors = allColors ?? (await getAllDMCColors());

  const colorsByCode = new Map(
    dmcColors.map((color) => [color.code, color]),
  );

  return palettes.map((palette) => ({
    ...palette,

    colors: (paletteColors ?? [])
      .filter(
        (color) => color.palette_id === palette.palette_id,
      )
      .flatMap((color): PaletteColor[] => {
        const dmc = colorsByCode.get(color.dmc_code);

        return dmc ? [dmc] : [];
      }),
  }));
};

// ========================================
// CREATE - CREATE COLOR PALETTE
// ========================================

export const createColorPalette = async (
  name: string,
  colorCodes: string[],
): Promise<{ palette_id: number; name: string }> => {
  const user = await getAuthenticatedUser();

  const trimmedName = name.trim();

  if (!trimmedName) {
    throw new Error("Palette name cannot be empty.");
  }

  if (trimmedName.length > 40) {
    throw new Error("Palette name cannot exceed 40 characters.");
  }

  const uniqueCodes = [...new Set(colorCodes)];

  const { data: palette, error: paletteError } = await supabase
    .from("color_palettes")
    .insert({
      user_id: user.id,
      name: trimmedName,
    })
    .select("palette_id, name")
    .single();

  if (paletteError) throw paletteError;

  if (uniqueCodes.length === 0) {
    return palette;
  }

  const { error: colorsError } = await supabase
    .from("palette_colors")
    .insert(
      uniqueCodes.map((code) => ({
        palette_id: palette.palette_id,
        dmc_code: code,
      })),
    );

  if (colorsError) {
    const { error: cleanupError } = await supabase
      .from("color_palettes")
      .delete()
      .eq("palette_id", palette.palette_id)
      .eq("user_id", user.id);

    if (cleanupError) {
      console.error("Palette cleanup failed:", cleanupError);
    }

    throw colorsError;
  }

  return palette;
};

// ========================================
// UPDATE - RENAME COLOR PALETTE
// ========================================

export const renameColorPalette = async (
  paletteId: number,
  name: string,
): Promise<void> => {
  const user = await getAuthenticatedUser();

  const trimmedName = name.trim();

  if (!trimmedName) {
    throw new Error("Palette name cannot be empty.");
  }

  if (trimmedName.length > 40) {
    throw new Error("Palette name cannot exceed 40 characters.");
  }

  const { data, error } = await supabase
    .from("color_palettes")
    .update({ name: trimmedName })
    .eq("palette_id", paletteId)
    .eq("user_id", user.id)
    .select("palette_id")
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    throw new Error("Palette not found or access denied.");
  }
};

// ========================================
// UPDATE - ADD COLORS TO PALETTE
// ========================================

export const addColorsToPalette = async (
  paletteId: number,
  colorCodes: string[],
): Promise<void> => {
  const user = await getAuthenticatedUser();

  await checkPaletteOwnership(paletteId, user.id);

  if (colorCodes.length === 0) return;

  const { data: existing, error: fetchError } = await supabase
    .from("palette_colors")
    .select("dmc_code")
    .eq("palette_id", paletteId);

  if (fetchError) throw fetchError;

  const existingCodes = new Set(
    (existing ?? []).map((color) => color.dmc_code),
  );

  const newColors = [...new Set(colorCodes)]
    .filter((code) => !existingCodes.has(code))
    .map((code) => ({
      palette_id: paletteId,
      dmc_code: code,
    }));

  if (newColors.length === 0) return;

  const { error } = await supabase
    .from("palette_colors")
    .insert(newColors);

  if (error) throw error;
};

// ========================================
// UPDATE - REMOVE COLOR FROM PALETTE
// ========================================

export const removeColorFromPalette = async (
  paletteId: number,
  colorCode: string,
): Promise<void> => {
  const user = await getAuthenticatedUser();

  await checkPaletteOwnership(paletteId, user.id);

  const { data, error } = await supabase
    .from("palette_colors")
    .delete()
    .eq("palette_id", paletteId)
    .eq("dmc_code", colorCode)
    .select("dmc_code")
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    throw new Error("Color not found in this palette.");
  }
};

// ========================================
// DELETE - DELETE COLOR PALETTE
// ========================================

export const deleteColorPalette = async (
  paletteId: number,
): Promise<void> => {
  const user = await getAuthenticatedUser();

  const { data, error } = await supabase
    .from("color_palettes")
    .delete()
    .eq("palette_id", paletteId)
    .eq("user_id", user.id)
    .select("palette_id")
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    throw new Error("Palette not found or access denied.");
  }
};