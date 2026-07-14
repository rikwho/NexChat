import { useRef, useCallback } from 'react';
import { getSocket } from '../lib/socket';
import { useCallStore } from '../store/callStore';
import toast from 'react-hot-toast';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    ...(import.meta.env.VITE_TURN_URL
      ? [{
          urls: import.meta.env.VITE_TURN_URL,
          username: import.meta.env.VITE_TURN_USERNAME,
          credential: import.meta.env.VITE_TURN_CREDENTIAL,
        }]
      : []),
  ],
};

export const useWebRTC = () => {
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const { setLocalStream, setRemoteStream, setStatus, endCall } = useCallStore();

  const createPeer = useCallback(() => {
    const peer = new RTCPeerConnection(ICE_SERVERS);
    peerRef.current = peer;

    peer.onicecandidate = ({ candidate }) => {
      if (candidate) {
        const socket = getSocket();
        const { remoteUserId } = useCallStore.getState();
        socket?.emit('call:ice-candidate', { targetUserId: remoteUserId, candidate });
      }
    };

    peer.ontrack = ({ streams }) => {
      setRemoteStream(streams[0]);
      setStatus('connected');
    };

    peer.oniceconnectionstatechange = () => {
      if (peer.iceConnectionState === 'disconnected' || peer.iceConnectionState === 'failed') {
        handleEndCall();
      }
    };

    return peer;
  }, []);

  const getMedia = useCallback(async (callType: 'audio' | 'video') => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: callType === 'video',
    });
    setLocalStream(stream);
    return stream;
  }, []);

  // ── Start outgoing call ───────────────────────────────────────────────────
  const initiateCall = useCallback(async (targetUserId: string, callType: 'audio' | 'video') => {
    try {
      const stream = await getMedia(callType);
      const peer = createPeer();

      stream.getTracks().forEach((track) => peer.addTrack(track, stream));

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);

      getSocket()?.emit('call:initiate', { targetUserId, callType, offer });
      setStatus('calling');
    } catch (err) {
      toast.error('Could not access camera/microphone');
      console.error(err);
    }
  }, []);

  // ── Answer incoming call ──────────────────────────────────────────────────
  const answerCall = useCallback(async () => {
    const { callType, remoteUserId, offer } = useCallStore.getState();
    if (!offer || !remoteUserId) return;

    try {
      const stream = await getMedia(callType);
      const peer = createPeer();

      stream.getTracks().forEach((track) => peer.addTrack(track, stream));
      await peer.setRemoteDescription(offer);

      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);

      getSocket()?.emit('call:answer', { targetUserId: remoteUserId, answer });
      setStatus('connected');
    } catch (err) {
      toast.error('Could not answer call');
      console.error(err);
    }
  }, []);

  // ── Handle remote answer ──────────────────────────────────────────────────
  const handleAnswer = useCallback(async (answer: RTCSessionDescriptionInit) => {
    await peerRef.current?.setRemoteDescription(answer);
  }, []);

  // ── Add ICE candidate ─────────────────────────────────────────────────────
  const addIceCandidate = useCallback(async (candidate: RTCIceCandidateInit) => {
    try {
      await peerRef.current?.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {}
  }, []);

  // ── End call ──────────────────────────────────────────────────────────────
  const handleEndCall = useCallback(() => {
    peerRef.current?.close();
    peerRef.current = null;
    const { remoteUserId } = useCallStore.getState();
    getSocket()?.emit('call:end', { targetUserId: remoteUserId });
    endCall();
    toast.dismiss('incoming-call');
  }, []);

  const rejectCall = useCallback(() => {
    const { remoteUserId } = useCallStore.getState();
    getSocket()?.emit('call:reject', { targetUserId: remoteUserId });
    endCall();
    toast.dismiss('incoming-call');
  }, []);

  return { initiateCall, answerCall, handleAnswer, addIceCandidate, handleEndCall, rejectCall };
};

