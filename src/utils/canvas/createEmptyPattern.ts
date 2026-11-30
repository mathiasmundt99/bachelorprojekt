import type { Pattern } from "../../types/pattern";

export function createEmptyPattern(width: number, height: number): Pattern {
  return {
    width,
    height,

    stitches: Array.from({ length: height }, () => Array(width).fill(null)),

    halfStitches: [],
    backstitches: [],
    frenchKnots: [],
  };
}
