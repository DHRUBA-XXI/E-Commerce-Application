"use client";

import { useState } from "react";
import { Package } from "lucide-react";

interface ProductImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  priority?: boolean;
}

export function ProductImage({
  src,
  alt,
  className = "h-full w-full object-cover",
  priority = false,
}: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmedSrc = src?.trim() || null;
  const showImage = Boolean(trimmedSrc) && failedSrc !== trimmedSrc;

  if (!showImage) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="flex h-full w-full flex-col items-center justify-center bg-slate-100 text-slate-500"
      >
        <Package className="h-10 w-10 stroke-[1.5]" aria-hidden="true" />
        <span className="mt-2 text-xs font-medium text-slate-600">
          No image available
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={trimmedSrc!}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      onError={() => setFailedSrc(trimmedSrc)}
      className={className}
    />
  );
}
