import {
  Maximize,
  Mic,
  MicOff,
  Minimize,
  PhoneOff,
  Video,
  VideoOff,
} from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { useVideoCall } from "../hooks/useVideoCall";
import { VideoTile } from "./VideoTile";

interface VideoCallPanelProps {
  call: ReturnType<typeof useVideoCall>;
}

/** The people in the call and the buttons to mute, turn the camera off, go fullscreen or leave. */
export function VideoCallPanel({ call }: VideoCallPanelProps) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  // Native full screen where the browser allows it; otherwise the call fills the window.
  React.useEffect(() => {
    const collapse = () => setIsFullscreen(false);
    const handleKey = (event: KeyboardEvent) =>
      event.key === "Escape" && collapse();
    const handleChange = () => document.fullscreenElement || collapse();
    document.addEventListener("fullscreenchange", handleChange);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("fullscreenchange", handleChange);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const toggleFullscreen = () => {
    if (isFullscreen) {
      setIsFullscreen(false);
      if (document.fullscreenElement) void document.exitFullscreen();
    } else {
      setIsFullscreen(true);
      panelRef.current?.requestFullscreen?.().catch(() => undefined);
    }
  };

  return (
    <div
      ref={panelRef}
      className={cn(
        "flex flex-col gap-3 border-b border-border bg-card p-3",
        isFullscreen && "fixed inset-0 z-50 justify-between border-0 p-4",
      )}
    >
      <div
        className={cn(
          "grid gap-2 overflow-y-auto",
          isFullscreen
            ? "min-h-0 flex-1 grid-cols-[repeat(auto-fit,minmax(min(100%,28rem),1fr))] content-center"
            : "max-h-[40vh] grid-cols-[repeat(auto-fit,minmax(11rem,16rem))] justify-center",
        )}
      >
        <VideoTile
          stream={call.localStream}
          name="You"
          isLocal
          isFullscreen={isFullscreen}
        />
        {call.peers.map((peer) => (
          <VideoTile
            key={peer.id}
            stream={peer.stream}
            name={peer.name}
            isFullscreen={isFullscreen}
          />
        ))}
      </div>
      <div className="flex justify-center gap-2">
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={call.isMicOn ? "Mute microphone" : "Unmute microphone"}
          onClick={call.toggleMic}
        >
          {call.isMicOn ? (
            <Mic aria-hidden="true" />
          ) : (
            <MicOff aria-hidden="true" />
          )}
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={call.isCameraOn ? "Turn camera off" : "Turn camera on"}
          onClick={call.toggleCamera}
        >
          {call.isCameraOn ? (
            <Video aria-hidden="true" />
          ) : (
            <VideoOff aria-hidden="true" />
          )}
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={isFullscreen ? "Exit full screen" : "Full screen"}
          onClick={toggleFullscreen}
        >
          {isFullscreen ? (
            <Minimize aria-hidden="true" />
          ) : (
            <Maximize aria-hidden="true" />
          )}
        </Button>
        <Button
          variant="destructive"
          size="icon-lg"
          aria-label="Leave call"
          onClick={call.leave}
        >
          <PhoneOff aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
