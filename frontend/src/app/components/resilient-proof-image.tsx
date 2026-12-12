"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ImageOff } from "lucide-react";
import { resolveMediaUrlCandidates } from "../../lib/cloudinary";

type ResilientProofImageProps = {
  src?: string | null;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  onClick?: () => void;
  onLoadSuccess?: (resolvedUrl: string) => void;
  onAllFailed?: () => void;
  fallbackContent?: ReactNode;
};

function ResilientProofImageInner({
  src,
  alt,
  className = "",
  loading = "lazy",
  onClick,
  onLoadSuccess,
  onAllFailed,
  fallbackContent,
}: ResilientProofImageProps) {
  const candidates = useMemo(() => resolveMediaUrlCandidates(src), [src]);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  const activeUrl = candidates[attempt];

  if (failed || !activeUrl) {
    if (fallbackContent) return <>{fallbackContent}</>;
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-900/90 p-2 text-center text-slate-400">
        <ImageOff className="h-5 w-5 text-amber-400/80" />
        <span className="text-[10px] font-semibold leading-tight text-slate-300">
          Preview unavailable
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={activeUrl}
      alt={alt}
      loading={loading}
      decoding="async"
      onClick={onClick}
      onLoad={() => {
        onLoadSuccess?.(activeUrl);
      }}
      onError={() => {
        if (attempt + 1 < candidates.length) {
          setAttempt((prev) => prev + 1);
        } else {
          setFailed(true);
          onAllFailed?.();
        }
      }}
      className={className}
    />
  );
}

export function ResilientProofImage(props: ResilientProofImageProps) {
  return <ResilientProofImageInner key={props.src ?? ""} {...props} />;
}
