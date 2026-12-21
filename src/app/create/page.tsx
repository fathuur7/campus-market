import type { Metadata } from "next";
import { CreateListingStudio } from "@/components/create/CreateListingStudio";

export const metadata: Metadata = {
  title: "Create a listing, Campus Market",
  description:
    "Post an item, commuter vehicle, room sublet, or free gear on Campus Market with live preview.",
};

export default function CreateListingPage() {
  return <CreateListingStudio />;
}
