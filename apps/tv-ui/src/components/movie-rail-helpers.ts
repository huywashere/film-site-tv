import type { HomeSection, HomeSectionVariant } from "@netphim/tv-contracts";

/**
 * Resolves the visual rail variant from explicit variant property or intelligent heuristic fallback.
 * Supports all 5 Cno.to variants: "continue" | "top10" | "split" | "landscape" | "standard".
 */
export function resolveRailVariant(section: HomeSection): HomeSectionVariant {
  if (section.variant && section.variant !== "standard") {
    return section.variant;
  }

  const idLower = (section.id || "").toLowerCase();
  const titleLower = (section.title || "").toLowerCase();

  if (
    idLower === "top-10" ||
    idLower.includes("top") ||
    titleLower.includes("top 10") ||
    titleLower.includes("top10")
  ) {
    return "top10";
  }

  if (
    idLower === "continue-watching" ||
    idLower.includes("continue") ||
    titleLower.includes("tiếp tục")
  ) {
    return "continue";
  }

  if (
    idLower === "series" ||
    idLower.includes("split") ||
    titleLower.includes("phim bộ") ||
    titleLower.includes("đặc sắc")
  ) {
    return "split";
  }

  if (
    idLower.includes("landscape") ||
    idLower === "landscape-trending" ||
    idLower === "latest" ||
    titleLower.includes("mới cập nhật") ||
    titleLower.includes("góc rộng")
  ) {
    return "landscape";
  }

  return "standard";
}

/**
 * Resolves rank number for Top 10 cards strictly within 1–10.
 */
export function resolveTop10Rank(
  variant: HomeSectionVariant,
  columnIndex: number,
  movieRank?: number
): number | undefined {
  if (variant !== "top10") {
    return undefined;
  }

  if (typeof movieRank === "number" && Number.isInteger(movieRank) && movieRank >= 1 && movieRank <= 10) {
    return movieRank;
  }

  if (columnIndex >= 0 && columnIndex < 10) {
    return columnIndex + 1;
  }

  return undefined;
}
