import type { HomeSection, MovieSummary } from "@netphim/tv-contracts";
import { MovieCard } from "./movie-card";
import { resolveRailVariant, resolveTop10Rank } from "./movie-rail-helpers";

type MovieRailProps = {
  section: HomeSection;
  rowIndex: number;
  onSelect: (movie: MovieSummary) => void;
};

export function MovieRail({ section, rowIndex, onSelect }: MovieRailProps) {
  const variant = resolveRailVariant(section);

  return (
    <section
      className={`movie-rail movie-rail--${variant}`}
      aria-labelledby={`section-${section.id}`}
      data-rail-variant={variant}
      data-section-id={section.id}
      role="region"
    >
      <div className="movie-rail__header">
        <h2 id={`section-${section.id}`}>{section.title}</h2>
        {section.subtitle && <p className="movie-rail__subtitle">{section.subtitle}</p>}
      </div>
      <div className="movie-rail__track" role="list">
        {section.items.map((movie, columnIndex) => {
          const rank = resolveTop10Rank(variant, columnIndex, movie.rank);

          return (
            <MovieCard
              key={movie.id}
              movie={movie}
              variant={variant}
              rank={rank}
              focusId={`rail-${rowIndex}-${columnIndex}`}
              focusRow={rowIndex + 2}
              onSelect={onSelect}
            />
          );
        })}
      </div>
    </section>
  );
}
