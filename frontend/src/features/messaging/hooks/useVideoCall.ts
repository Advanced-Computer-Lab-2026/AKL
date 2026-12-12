import * as React from "react";
import { toast } from "sonner";
import type { Socket } from "socket.io-client";

export interface CallPeer {
  id: string;
  name: string;
  stream: MediaStream | null;
}

/**
 * STUN finds each side's public address, which is enough for most home networks. Strict NATs
 * and campus/mobile networks need a TURN relay: set VITE_TURN_URL, VITE_TURN_USERNAME and
 * VITE_TURN_CREDENTIAL (e.g. a free Metered or Open Relay account).
 */
const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  ...(import.meta.env.VITE_TURN_URL
    ? [
        {
          urls: String(import.meta.env.VITE_TURN_URL).split(","),
          username: import.meta.env.VITE_TURN_USERNAME,
          credential: import.meta.env.VITE_TURN_CREDENTIAL,
        },
      ]
    : []),
];

type CallStatus ="idle" | "joining" | "active";

interface SignalMessage {
  from: string;
  name: string;
  data: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
}

interface JoinReply {
  peers?: { peerId: string; name: string }[];
  error?: string;
}

/**
 * Video call of one chat: every participant connects straight to every other one (WebRTC), and
 * the server only passes along the setup messages. `isCallRunning` says whether someone is in the
 * call, so the chat can offer to join. Leaving, closing the chat or leaving the page ends your side.
 */
export function useVideoCall(socket: Socket | null, conversationId: string) {
  const [status, setStatus] = React.useState<CallStatus>("idle");
  const [isCallRunning, setIsCallRunning] = React.useState(false);
  const [localStream, setLocalStream] = React.useState<MediaStream | null>(
    null,
  );
  const [peers, setPeers] = React.useState<CallPeer[]>([]);
  const [isMicOn, setIsMicOn] = React.useState(true);
  const [isCameraOn, setIsCameraOn] = React.useState(true);

  const connections = React.useRef(new Map<string, RTCPeerConnection>());
  const localRef = React.useRef<MediaStream | null>(null);
  /** Setup messages are handled one after another so a candidate never beats its offer. */
  const queue = React.useRef<Promise<void>>(Promise.resolve());

  const removePeer = React.useCallback((peerId: string) => {
    connections.current.get(peerId)?.close();
    connections.current.delete(peerId);
    setPeers((current) => current.filter((peer) => peer.id !== peerId));
  }, []);

  const leave = React.useCallback(() => {
    socket?.emit("call:leave");
    connections.current.forEach((connection) => connection.close());
    connections.current.clear();
    localRef.current?.getTracks().forEach((track) => track.stop());
    localRef.current = null;
    setLocalStream(null);
    setPeers([]);
    setIsMicOn(true);
    setIsCameraOn(true);
    setStatus("idle");
  }, [socket]);

  const connect = React.useCallback(
    (peerId: string, name: string) => {
      const existing = connections.current.get(peerId);
      if (existing) return existing;

      const connection = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      connections.current.set(peerId, connection);
      setPeers((current) => [...current, { id: peerId, name, stream: null }]);
      localRef.current
        ?.getTracks()
        .forEach((track) => connection.addTrack(track, localRef.current!));

      connection.onicecandidate = ({ candidate }) => {
        if (candidate)
          socket?.emit("call:signal", { to: peerId, data: { candidate } });
      };
      connection.ontrack = ({ streams }) => {
        setPeers((current) =>
          current.map((peer) =>
            peer.id === peerId ? { ...peer, stream: streams[0] } : peer,
          ),
        );
      };
      return connection;
    },
    [socket],
  );

  const handleSignal = React.useCallback(
    async ({ from, name, data }: SignalMessage) => {
      const connection = connect(from, name);
      if (data.sdp) {
        await connection.setRemoteDescription(data.sdp);
        if (data.sdp.type === "offer") {
          await connection.setLocalDescription(await connection.createAnswer());
          socket?.emit("call:signal", {
            to: from,
            data: { sdp: connection.localDescription },
          });
        }
      } else if (data.candidate) {
        await connection.addIceCandidate(data.candidate);
      }
    },
    [connect, socket],
  );

  React.useEffect(() => {
    if (!socket) return;
    const handleStarted = (event: { conversationId: string }) => {
      if (event.conversationId === conversationId) setIsCallRunning(true);
    };
    const handleEnded = (event: { conversationId: string }) => {
      if (event.conversationId === conversationId) setIsCallRunning(false);
    };
    const handleSignalEvent = (message: SignalMessage) => {
      queue.current = queue.current
        .then(() => handleSignal(message))
        .catch(() => undefined);
    };
    const handlePeerLeft = ({ peerId }: { peerId: string }) =>
      removePeer(peerId);

    socket.on("call:started", handleStarted);
    socket.on("call:ended", handleEnded);
    socket.on("call:signal", handleSignalEvent);
    socket.on("call:peer-left", handlePeerLeft);
    socket.emit(
      "call:status",
      { conversationId },
      (reply: { active?: boolean }) => setIsCallRunning(Boolean(reply.active)),
    );
    return () => {
      socket.off("call:started", handleStarted);
      socket.off("call:ended", handleEnded);
      socket.off("call:signal", handleSignalEvent);
      socket.off("call:peer-left", handlePeerLeft);
    };
  }, [socket, conversationId, handleSignal, removePeer]);

  React.useEffect(() => leave, [leave]);

  const join = async () => {
    if (!socket) return;
    setStatus("joining");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
    } catch {
      toast.error(
        "Couldn't use your camera and microphone. Allow access in the browser and try again.",
      );
      setStatus("idle");
      return;
    }
    localRef.current = stream;
    setLocalStream(stream);

    socket.emit("call:join", { conversationId }, async (reply: JoinReply) => {
      if (reply.error || !reply.peers) {
        toast.error(
          reply.error === "CALL_FULL"
            ? "This call is full right now."
            : "Couldn't join the call.",
        );
        leave();
        return;
      }
      setStatus("active");
      for (const { peerId, name } of reply.peers) {
        const connection = connect(peerId, name);
        await connection.setLocalDescription(await connection.createOffer());
        socket.emit("call:signal", {
          to: peerId,
          data: { sdp: connection.localDescription },
        });
      }
    });
  };

  const toggle = (kind: "audio" | "video") => {
    const tracks =
      kind === "audio"
        ? localRef.current?.getAudioTracks()
        : localRef.current?.getVideoTracks();
    const next = !tracks?.[0]?.enabled;
    tracks?.forEach((track) => {
      track.enabled = next;
    });
    if (kind === "audio") setIsMicOn(next);
    else setIsCameraOn(next);
  };

  return {
    status,
    isCallRunning,
    localStream,
    peers,
    isMicOn,
    isCameraOn,
    join,
    leave,
    toggleMic: () => toggle("audio"),
    toggleCamera: () => toggle("video"),
  };
}
