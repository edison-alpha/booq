"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * A still frame of a video. The player only exists while the tile is on screen: a board or a list with
 * dozens of files would otherwise hold a video decoder for every one of them and strain the GPU.
 */
export function LazyVideo({ src, className }: { src: string; className?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(!!e?.isIntersecting), {
      rootMargin: "120px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <span
      ref={box}
      className={cn("block size-full", className)}
    >
      {near && (
        <video
          src={`${src}#t=0.5`}
          preload="metadata"
          muted
          playsInline
          tabIndex={-1}
          aria-hidden
          className="size-full object-cover"
        />
      )}
    </span>
  );
}
