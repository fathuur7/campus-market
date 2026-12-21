"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { catalogGridVariants } from "@/motion/variants";
import { ActiveFiltersBar } from "./ActiveFiltersBar";
import { CatalogHeader } from "./CatalogHeader";
import { CatalogSkeleton } from "./CatalogSkeleton";
import { ListingCard } from "./ListingCard";
import { MarketplaceSidebar } from "./MarketplaceSidebar";
import { MobileCategoryStrip, MobileFilterBar } from "./MobileFilterBar";
import { PaginationBar } from "./PaginationBar";
import { QuickPresetsBar } from "./QuickPresetsBar";
import { SpotlightBanner } from "./SpotlightBanner";
import { useBrowseState } from "./useBrowseState";

const MobileFilterDrawer = dynamic(
  () => import("./MobileFilterDrawer").then((mod) => mod.MobileFilterDrawer),
  { ssr: false },
);

export function MarketplaceBrowse() {
  const catalogRef = useRef<HTMLElement>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const browse = useBrowseState();

  if (browse.status === "loading") return <CatalogSkeleton />;

  const handlePageChange = (nextPage: number) => {
    browse.updateParams({ page: String(nextPage) });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    catalogRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  const filterControls = {
    minPrice: browse.minDraft, maxPrice: browse.maxDraft, condition: browse.condition,
    location: browse.location, locations: browse.locations, hideSold: browse.hideSold,
    onMinPriceChange: browse.setMinPrice, onMaxPriceChange: browse.setMaxPrice,
    onPriceEditingChange: browse.setEditingPrice,
    onConditionChange: (next: typeof browse.condition) => browse.updateParams({ condition: next }),
    onLocationChange: (next: string) => browse.updateParams({ location: next }),
    onHideSoldChange: (checked: boolean) => browse.updateParams({ hideSold: checked ? "1" : null }),
  };
  const sharedBarProps = {
    savedOnly: browse.savedOnly, savedCount: browse.savedCount, hasActiveFilters: browse.hasActiveFilters,
    onSavedOnlyChange: (checked: boolean) => browse.updateParams({ saved: checked ? "1" : null }),
    onReset: browse.resetFilters,
  };

  const showSpotlight =
    browse.status === "ready" && browse.pageData.currentPage === 1 &&
    !browse.hasActiveFilters && browse.spotlightListing !== null;
  const isBuyNowReady = (item: { status: string; price: number; sellerEmail: string }) =>
    item.status === "available" && item.price >= 0.5 &&
    browse.readySellerEmails.has(item.sellerEmail.trim().toLowerCase());
  const isEmptyWatchlist = browse.savedOnly && browse.savedCount === 0;

  return (
    <div className="mkt-grid">
      <MarketplaceSidebar
        activeCategory={browse.category}
        categoryCounts={browse.categoryCounts}
        onCategoryChange={(next) => browse.updateParams({ category: next })}
        {...sharedBarProps}
        {...filterControls}
      />

      <section ref={catalogRef} className="mkt-catalog" aria-label="Marketplace listings">
        <MobileCategoryStrip
          activeCategory={browse.category}
          categoryCounts={browse.categoryCounts}
          onCategoryChange={(next) => browse.updateParams({ category: next })}
        />
        <MobileFilterBar
          isOpen={mobileFiltersOpen}
          onToggle={() => setMobileFiltersOpen((prev) => !prev)}
          activeDrawerCount={browse.activeDrawerCount}
          {...sharedBarProps}
        />
        {mobileFiltersOpen ? <MobileFilterDrawer {...filterControls} /> : null}

        {showSpotlight && browse.spotlightListing ? (
          <SpotlightBanner
            listing={browse.spotlightListing}
            buyNowReady={isBuyNowReady(browse.spotlightListing)}
          />
        ) : null}

        <QuickPresetsBar
          category={browse.category} minPrice={browse.minDraft} maxPrice={browse.maxDraft}
          condition={browse.condition} sort={browse.sort} hideSold={browse.hideSold}
          buyNowOnly={browse.buyNowOnly} onApply={browse.applyPreset}
        />

        <CatalogHeader
          category={browse.category} savedOnly={browse.savedOnly} isLive={browse.isLive}
          resultCount={browse.pageData.totalItems} sort={browse.sort} viewMode={browse.viewMode}
          onSortChange={(next) => browse.updateParams({ sort: next })}
          onViewChange={(next) => browse.updateParams({ view: next })}
        />

        <ActiveFiltersBar
          category={browse.category} query={browse.query}
          minPrice={browse.minDraft} maxPrice={browse.maxDraft}
          condition={browse.condition} location={browse.location}
          sellerEmail={browse.seller} sellerLabel={browse.sellerLabel}
          hideSold={browse.hideSold} savedOnly={browse.savedOnly}
          buyNowOnly={browse.buyNowOnly}
          onClearSeller={() => browse.updateParams({ seller: null })}
          onReset={browse.resetFilters}
        />

        {browse.status === "error" ? (
          <div className="mkt-empty" role="alert">
            <h2>Could not load listings</h2>
            <p className="mkt-notice mkt-notice--error">
              {browse.error || "Something went wrong while loading marketplace listings."}
            </p>
            <button type="button" className="mkt-btn mkt-btn--sm" onClick={browse.retry}>
              <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : browse.pageData.totalItems === 0 ? (
          <div className="mkt-empty" role="status">
            <h2>{isEmptyWatchlist ? "No saved listings yet" : "No matching listings"}</h2>
            <p className="mkt-catalog-sub">
              {isEmptyWatchlist
                ? "Use the bookmark button on any listing to build your campus watchlist."
                : "Adjust your search, category, condition, location, or price range to see available campus items."}
            </p>
            <button type="button" className="mkt-btn mkt-btn--sm" onClick={browse.resetFilters}>
              {browse.savedOnly ? "Browse all items" : "Clear all filters"}
            </button>
          </div>
        ) : (
          <>
            <motion.div
              className={browse.viewMode === "list" ? "mkt-listings-list" : "mkt-listings-grid"}
              variants={catalogGridVariants} initial={false} animate="animate"
            >
              {browse.pageData.items.map((listing, index) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  viewMode={browse.viewMode}
                  priority={!showSpotlight && index < 4}
                  buyNowReady={isBuyNowReady(listing)}
                />
              ))}
            </motion.div>

            <PaginationBar
              currentPage={browse.pageData.currentPage}
              totalPages={browse.pageData.totalPages}
              pageSize={browse.pageData.pageSize}
              startIndex={browse.pageData.startIndex}
              endIndex={browse.pageData.endIndex}
              totalItems={browse.pageData.totalItems}
              onPageChange={handlePageChange}
              onPageSizeChange={(size) => browse.updateParams({ size: String(size) })}
            />
          </>
        )}
      </section>
    </div>
  );
}
