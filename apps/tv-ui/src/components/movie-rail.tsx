import type { HomeSection, MovieSummary } from "@netphim/tv-contracts";
import { MovieCard } from "./movie-card";

type MovieRailProps = {
  section: HomeSection;
  rowIndex: number;
  onSelect: (movie: MovieSummary) => void;
};

export function MovieRail({ section, rowIndex, onSelect }: MovieRailProps) {
  const variant =
    section.variant ||
    (section.id === "top-10"
      ? "top10"
      : section.id === "continue-watching"
        ? "continue"
        : "standard");

  return (
    <section
      className={`movie-rail movie-rail--${variant}`}
      aria-labelledby={`section-${section.id}`}
    >
      <div className="movie-rail__header">
        <h2 id={`section-${section.id}`}>{section.title}</h2>
        {section.subtitle && <p className="movie-rail__subtitle">{section.subtitle}</p>}
      </div>
      <div className="movie-rail__track">
        {section.items.map((movie, columnIndex) => (
          <MovieCard
            key={movie.id}
            movie={movie}
            variant={variant}
            rank={variant === "top10" ? (movie.rank ?? columnIndex + 1) : undefined}
            focusId={`rail-${rowIndex}-${columnIndex}`}
            focusRow={rowIndex + 2}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}
