import type { Metadata } from "next";
import { MyListingsManager } from "@/components/manage/MyListingsManager";

export const metadata: Metadata = {
  title: "Your listings, Campus Market",
  description:
    "Manage your posted campus listings, update sold status, and review buyer inquiries.",
};

export default function MyListingsPage() {
  return <MyListingsManager />;
}
