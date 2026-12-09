import * as React from "react";

interface VideoTileProps {
  stream: MediaStream | null;
  name: string;
  /** Your own picture is muted so you don't hear yourself. */
  isLocal?: boolean;
}

/** One person in the call. */
export function VideoTile({ stream, name, isLocal = false }: VideoTileProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);

  React.useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  return (
    <figure className="relative aspect-video overflow-hidden rounded-large bg-foreground/90">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={isLocal ? "size-full -scale-x-100 object-cover" : "size-full object-cover"}
      />
      <figcaption className="absolute bottom-1 left-1 rounded-control bg-background/80 px-2 py-0.5 text-xs font-semibold">
        {isLocal ? "You" : name}
      </figcaption>
    </figure>
  );
}
