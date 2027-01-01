"use client";

import Link from "next/link";
import { useAuth } from "@/app/components/AuthProvider";

// Keep the public feed independent of the session and retain the intended tab after login.
export default function OpportunityAccountLink({ href, ...props }) {
  const { session } = useAuth();
  const destination = session ? href : `/login?redirect=${encodeURIComponent(href)}`;
  return <Link {...props} href={destination} />;
}
