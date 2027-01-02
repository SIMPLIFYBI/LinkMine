import WhatsOnPage from "./whatsOnPage.client";
import { socialOpenGraph } from "@/lib/socialMetadata";

export const metadata = {
  title: "What's On | Mining and Energy Events & Training",
  description: "Explore conferences, workshops and training in mining, oil and gas. Find a date, request a place or manage your own listings and bookings on YouMine for free.",
  alternates: { canonical: "/whats-on" },
  openGraph: socialOpenGraph({ url: "/whats-on" }),
};

export default async function Page({ searchParams }) {
  const params = await searchParams;
  const start = typeof params?.start === "string" && Number.isFinite(Date.parse(params.start)) ? params.start : null;
  return <WhatsOnPage initialDay={(start ? new Date(start) : new Date()).toISOString().slice(0, 10)} />;
}
