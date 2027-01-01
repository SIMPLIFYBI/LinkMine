"use client";

export default function ToolPreview({ url }) {
  // Leave the file-format artwork visible if a storage preview is unavailable.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt="" src={url} loading="lazy" decoding="async" onError={(event) => { event.currentTarget.hidden = true; }} />
  );
}
