"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";

export interface MarketplaceImageProps {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  objectFit?: "cover" | "contain";
  compact?: boolean;
  className?: string;
}

function isDirectBrowserUrl(url: string): boolean {
  return url.startsWith("blob:") || url.startsWith("data:");
}

function ImageFallback({ alt, compact }: { alt: string; compact: boolean }) {
  return (
    <div
      className="mkt-img-fallback"
      role="img"
      aria-label={alt ? `${alt} — Photo unavailable` : "Photo unavailable"}
    >
      <ImageOff size={compact ? 16 : 20} strokeWidth={1.75} aria-hidden="true" />
      <span className={compact ? "sr-only" : undefined}>Photo unavailable</span>
    </div>
  );
}

interface InnerProps extends MarketplaceImageProps {
  normalizedSrc: string;
}

function MarketplaceImageInner({
  normalizedSrc,
  alt,
  sizes,
  priority = false,
  objectFit = "cover",
  compact = false,
  className,
}: InnerProps) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  const handleNativeRef = useCallback((node: HTMLImageElement | null) => {
    if (node && node.complete && node.naturalWidth > 0) {
      setLoaded(true);
    }
  }, []);

  if (errored) {
    return <ImageFallback alt={alt} compact={compact} />;
  }

  const fitClass =
    objectFit === "contain"
      ? "mkt-img-fill mkt-img-fill--contain"
      : "mkt-img-fill";
  const mergedClass = className ? `${fitClass} ${className}` : fitClass;
  const markLoaded = () => setLoaded(true);
  const markErrored = () => {
    setLoaded(true);
    setErrored(true);
  };

  return (
    <>
      {!loaded ? (
        <span className="mkt-img-placeholder" aria-hidden="true" />
      ) : null}
      {isDirectBrowserUrl(normalizedSrc) ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          ref={handleNativeRef}
          src={normalizedSrc}
          alt={alt}
          loading="eager"
          decoding="async"
          className={mergedClass}
          onLoad={markLoaded}
          onError={markErrored}
        />
      ) : (
        <Image
          src={normalizedSrc}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          fetchPriority={priority ? "high" : undefined}
          loading={priority ? undefined : "lazy"}
          decoding="async"
          className={mergedClass}
          onLoad={markLoaded}
          onError={markErrored}
        />
      )}
    </>
  );
}

export function MarketplaceImage(props: MarketplaceImageProps) {
  const normalizedSrc = props.src.trim();
  if (!normalizedSrc) {
    return <ImageFallback alt={props.alt} compact={props.compact ?? false} />;
  }

  return (
    <MarketplaceImageInner
      key={normalizedSrc}
      {...props}
      normalizedSrc={normalizedSrc}
    />
  );
}
