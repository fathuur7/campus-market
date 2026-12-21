import { Suspense } from "react";
import { CatalogSkeleton } from "@/components/browse/CatalogSkeleton";
import { MarketplaceBrowse } from "@/components/browse/MarketplaceBrowse";

export default function HomePage() {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <MarketplaceBrowse />
    </Suspense>
  );
}
