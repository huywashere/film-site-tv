import { describe, expect, it } from "vitest";
import type { HomeSection } from "@netphim/tv-contracts";
import { resolveRailVariant, resolveTop10Rank } from "../../apps/tv-ui/src/components/movie-rail-helpers";

describe("MovieRail Layout & Variant Resolver Unit Tests", () => {
  describe("resolveRailVariant", () => {
    it("preserves explicit variant if provided on the section (non-standard)", () => {
      const variants = ["top10", "landscape", "continue", "split"] as const;
      variants.forEach((v) => {
        const sec: HomeSection = {
          id: "custom-id",
          title: "Custom Title",
          variant: v,
          items: [],
        };
        expect(resolveRailVariant(sec)).toBe(v);
      });
    });

    it("allows sections with default variant 'standard' to resolve heuristics (production API format)", () => {
      expect(resolveRailVariant({ id: "latest", title: "Mới cập nhật", variant: "standard", items: [] })).toBe("landscape");
      expect(resolveRailVariant({ id: "series", title: "Phim bộ", variant: "standard", items: [] })).toBe("split");
      expect(resolveRailVariant({ id: "top-10", title: "Top 10 hôm nay", variant: "top10", items: [] })).toBe("top10");
      expect(resolveRailVariant({ id: "single", title: "Phim lẻ", variant: "standard", items: [] })).toBe("standard");
      expect(resolveRailVariant({ id: "anime", title: "Hoạt hình", variant: "standard", items: [] })).toBe("standard");
    });

    it("heuristically resolves top10 variant when id or title mentions top 10", () => {
      expect(resolveRailVariant({ id: "top-10", title: "Trending", items: [] })).toBe("top10");
      expect(resolveRailVariant({ id: "custom", title: "Top 10 Phim Hôm Nay", items: [] })).toBe("top10");
      expect(resolveRailVariant({ id: "custom", title: "Top10 Thịnh Hành", items: [] })).toBe("top10");
    });

    it("heuristically resolves continue variant when id or title mentions continue/tiếp tục", () => {
      expect(resolveRailVariant({ id: "continue-watching", title: "Resume", items: [] })).toBe("continue");
      expect(resolveRailVariant({ id: "custom", title: "Tiếp tục xem của bạn", items: [] })).toBe("continue");
    });

    it("heuristically resolves split variant when id or title indicates series / split / phim bộ", () => {
      expect(resolveRailVariant({ id: "series", title: "Bộ sưu tập", items: [] })).toBe("split");
      expect(resolveRailVariant({ id: "split-rail", title: "Spotlight", items: [] })).toBe("split");
      expect(resolveRailVariant({ id: "custom", title: "Phim bộ đặc sắc", items: [] })).toBe("split");
    });

    it("heuristically resolves landscape variant when id or title indicates landscape / mới cập nhật", () => {
      expect(resolveRailVariant({ id: "landscape-trending", title: "Trending", items: [] })).toBe("landscape");
      expect(resolveRailVariant({ id: "custom-landscape", title: "Movies", items: [] })).toBe("landscape");
      expect(resolveRailVariant({ id: "custom", title: "Điện ảnh mới cập nhật", items: [] })).toBe("landscape");
    });

    it("defaults to standard 2:3 card layout when no variant or matching keyword exists", () => {
      expect(resolveRailVariant({ id: "anime", title: "Anime & Hoạt hình", items: [] })).toBe("standard");
      expect(resolveRailVariant({ id: "single", title: "Phim lẻ chọn lọc", items: [] })).toBe("standard");
    });
  });

  describe("resolveTop10Rank", () => {
    it("returns undefined when variant is not top10", () => {
      expect(resolveTop10Rank("standard", 0, 1)).toBeUndefined();
      expect(resolveTop10Rank("split", 0, 1)).toBeUndefined();
      expect(resolveTop10Rank("landscape", 0, 1)).toBeUndefined();
      expect(resolveTop10Rank("continue", 0, 1)).toBeUndefined();
    });

    it("returns valid movieRank (1-10) when provided on the movie item", () => {
      for (let r = 1; r <= 10; r++) {
        expect(resolveTop10Rank("top10", 0, r)).toBe(r);
      }
    });

    it("falls back to columnIndex + 1 when movieRank is missing or invalid, up to index 9", () => {
      for (let c = 0; c < 10; c++) {
        expect(resolveTop10Rank("top10", c, undefined)).toBe(c + 1);
      }
    });

    it("returns undefined for items beyond index 9 when movieRank is invalid or missing (strict 1-10 bounds)", () => {
      expect(resolveTop10Rank("top10", 10, undefined)).toBeUndefined();
      expect(resolveTop10Rank("top10", 15, undefined)).toBeUndefined();
      expect(resolveTop10Rank("top10", 10, 11)).toBeUndefined();
    });
  });
});
