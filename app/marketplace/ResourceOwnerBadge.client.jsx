"use client";

import { useState } from "react";
import { toLogoThumbnailUrl } from "@/lib/consultantLogo";

function getResourceMonogram(resource) {
  return String(resource?.title || "RM")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "RM";
}

export function CreatorLogo({ url, alt, fallback, className = "h-full w-full object-cover" }) {
  const [src, setSrc] = useState(() => toLogoThumbnailUrl(url));
  if (!src) return fallback;
  return (
    // Supabase resizes public logos. Arbitrary external logos need a direct fallback.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={className}
      onError={() => setSrc(src === url ? null : url)}
    />
  );
}

export default function ResourceOwnerBadge({ resource, className, style, imageClassName }) {
  const url = resource?.consultantIconUrl?.trim();
  return (
    <div className={`bg-white/12 backdrop-blur-md ring-1 ring-white/35 ${className}`} style={style}>
      <CreatorLogo
        key={url}
        url={url}
        alt="Consultant icon"
        className={imageClassName}
        fallback={getResourceMonogram(resource)}
      />
    </div>
  );
}
