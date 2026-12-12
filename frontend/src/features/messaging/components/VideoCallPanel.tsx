import { Maximize, Mic, MicOff, Minimize, PhoneOff, Video, VideoOff } from "lucide-react";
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

  React.useEffect(() => {
    const sync = () => setIsFullscreen(document.fullscreenElement === panelRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void panelRef.current?.requestFullscreen();
  };

  return (
    <div
      ref={panelRef}
      className={cn("flex flex-col gap-3 border-b border-border bg-card p-3", isFullscreen && "justify-between")}
    >
      <div
        className={cn(
          "grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-2 overflow-y-auto",
          isFullscreen ? "min-h-0 flex-1 content-center" : "max-h-[45vh]",
        )}
      >
        <VideoTile stream={call.localStream} name="You" isLocal />
        {call.peers.map((peer) => (
          <VideoTile key={peer.id} stream={peer.stream} name={peer.name} />
        ))}
      </div>
      <div className="flex justify-center gap-2">
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={call.isMicOn ? "Mute microphone" : "Unmute microphone"}
          onClick={call.toggleMic}
        >
          {call.isMicOn ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={call.isCameraOn ? "Turn camera off" : "Turn camera on"}
          onClick={call.toggleCamera}
        >
          {call.isCameraOn ? <Video aria-hidden="true" /> : <VideoOff aria-hidden="true" />}
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={isFullscreen ? "Exit full screen" : "Full screen"}
          onClick={toggleFullscreen}
        >
          {isFullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
        </Button>
        <Button variant="destructive" size="icon-lg" aria-label="Leave call" onClick={call.leave}>
          <PhoneOff aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
