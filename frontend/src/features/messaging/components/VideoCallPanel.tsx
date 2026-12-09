import { Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { useVideoCall } from "../hooks/useVideoCall";
import { VideoTile } from "./VideoTile";

interface VideoCallPanelProps {
  call: ReturnType<typeof useVideoCall>;
}

/** The people in the call and the buttons to mute, turn the camera off or leave. */
export function VideoCallPanel({ call }: VideoCallPanelProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-border bg-card p-3">
      <div className="grid max-h-[45vh] grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-2 overflow-y-auto">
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
        <Button variant="destructive" size="icon-lg" aria-label="Leave call" onClick={call.leave}>
          <PhoneOff aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
