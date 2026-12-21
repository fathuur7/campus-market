const SKELETON_SLOTS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

export function CatalogSkeleton() {
  return (
    <div
      className="mkt-grid"
      aria-busy="true"
      aria-label="Loading marketplace listings"
    >
      <div className="mkt-sidebar" aria-hidden="true">
        <div className="mkt-sidebar-section">
          <div className="mkt-skeleton-line mkt-skeleton-line--short" />
          <div className="mkt-skeleton-line" />
          <div className="mkt-skeleton-line mkt-skeleton-line--med" />
          <div className="mkt-skeleton-line" />
        </div>
      </div>

      <section className="mkt-catalog">
        <div className="mkt-catalog-head">
          <div className="mkt-catalog-heading">
            <h1>Today&apos;s picks</h1>
            <p className="mkt-catalog-sub">Loading campus listings</p>
          </div>
        </div>

        <div className="mkt-listings-grid" aria-hidden="true">
          {SKELETON_SLOTS.map((slot) => (
            <div key={slot} className="mkt-skeleton-card">
              <div className="mkt-skeleton-media" />
              <div className="mkt-skeleton-body">
                <div className="mkt-skeleton-line mkt-skeleton-line--short" />
                <div className="mkt-skeleton-line" />
                <div className="mkt-skeleton-line mkt-skeleton-line--med" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
