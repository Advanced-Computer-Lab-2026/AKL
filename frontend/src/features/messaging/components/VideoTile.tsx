import * as React from "react";

import { cn } from "@/lib/utils";

interface VideoTileProps {
  stream: MediaStream | null;
  name: string;
  /** Your own picture is muted so you don't hear yourself. */
  isLocal?: boolean;
  /** Fit the whole picture in the screen instead of filling the tile. */
  isFullscreen?: boolean;
}

/** One person in the call. */
export function VideoTile({
  stream,
  name,
  isLocal = false,
  isFullscreen = false,
}: VideoTileProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);

  React.useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  return (
    <figure
      className={cn(
        "relative aspect-video overflow-hidden rounded-large bg-foreground/90",
        isFullscreen && "mx-auto max-h-[calc(100svh-8rem)] w-full",
      )}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={cn(
          "size-full",
          isFullscreen ? "object-contain" : "object-cover",
          isLocal && "-scale-x-100",
        )}
      />
      <figcaption className="absolute bottom-1 left-1 rounded-control bg-background/80 px-2 py-0.5 text-xs font-semibold">
        {isLocal ? "You" : name}
      </figcaption>
    </figure>
  );
}
