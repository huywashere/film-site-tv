export function Brand() {
  return (
    <div className="brand" aria-label="FlexPhim TV">
      <img src="/brand/flexphim-logo.svg" alt="FlexPhim Logo" className="brand__logo" />
      <span className="brand__wordmark" aria-hidden="true">
        Flex<span className="brand__wordmark-accent">Phim</span>
      </span>
      <span className="brand__platform">TV</span>
    </div>
  );
}
