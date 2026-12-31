"use client";

import Link, { useLinkStatus } from "next/link";

function NavigationFeedback() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span role="status" className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-[inherit] bg-slate-950/80 text-white">
      <span aria-hidden="true" className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white motion-safe:animate-spin" />
      <span className="sr-only">Loading resource details</span>
    </span>
  );
}

// Keep navigation feedback local to the chosen link without fetching a
// personalized detail page for every card that scrolls into view.
export default function ResourceLink({ children, ...props }) {
  return (
    <Link prefetch={false} {...props}>
      {children}
      <NavigationFeedback />
    </Link>
  );
}
