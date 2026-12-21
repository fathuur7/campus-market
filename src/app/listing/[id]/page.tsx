import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingDetailView } from "@/components/detail/ListingDetailView";
import { formatPrice } from "@/lib/marketplace/formatters";
import { fetchListingById } from "@/lib/supabase/listingsApi";

export const dynamic = "force-dynamic";

interface ListingPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ checkout?: string | string[] }>;
}

export async function generateMetadata({
  params,
}: ListingPageProps): Promise<Metadata> {
  const { id } = await params;

  try {
    const { listing } = await fetchListingById(id);
    if (!listing) {
      return {
        title: "Listing not found, Campus Market",
        description:
          "The requested campus marketplace listing could not be found.",
      };
    }

    const snippet = listing.description.slice(0, 130);
    return {
      title: `${listing.title} (${formatPrice(listing.price)}), Campus Market`,
      description: snippet
        ? `${listing.condition} ${listing.category} in ${listing.location}. ${snippet}`
        : `${listing.condition} ${listing.category} in ${listing.location}.`,
    };
  } catch {
    return {
      title: "Listing detail, Campus Market",
      description: "Inspect campus marketplace listing details and message the seller.",
    };
  }
}

export default async function ListingDetailPage({
  params,
  searchParams,
}: ListingPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { listing, related, sellerListingCount, sellerStripeReady, readySellerEmails } =
    await fetchListingById(id);

  if (!listing) {
    notFound();
  }

  return (
    <ListingDetailView
      listingId={listing.id}
      initialListing={listing}
      initialRelated={related}
      initialSellerCount={sellerListingCount}
      initialSellerStripeReady={sellerStripeReady}
      initialReadySellerEmails={readySellerEmails}
      checkoutCancelled={query.checkout === "cancelled"}
    />
  );
}
