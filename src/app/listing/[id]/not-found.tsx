import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function ListingNotFound() {
  return (
    <section className="mkt-empty" aria-labelledby="listing-missing-heading">
      <h1 id="listing-missing-heading">Listing not found</h1>
      <p>
        This post may have been sold, removed by the student seller, or opened with an outdated link.
      </p>
      <Link href="/" className="mkt-btn mkt-btn--primary">
        <ArrowLeft size={15} aria-hidden="true" />
        <span>Back to Marketplace</span>
      </Link>
    </section>
  );
}
