import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff } from 'lucide-react';
import { useCallStore } from '../../store/callStore';
import { useWebRTC } from '../../hooks/useWebRTC';
import { getSocket } from '../../lib/socket';

export default function CallModal() {
  const {
    isIncoming, callType, remoteUser, localStream, remoteStream,
    status, isMuted, isVideoEnabled, toggleMute, toggleVideo,
  } = useCallStore();
  const { answerCall, handleEndCall, rejectCall, handleAnswer, addIceCandidate } = useWebRTC();
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  // Wire up socket call events
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    socket.on('call:answered', ({ answer }: { answer: RTCSessionDescriptionInit }) => {
      handleAnswer(answer);
    });

    socket.on('call:ice-candidate', ({ candidate }: { candidate: RTCIceCandidateInit }) => {
      addIceCandidate(candidate);
    });

    return () => {
      socket.off('call:answered');
      socket.off('call:ice-candidate');
    };
  }, []);

  // Attach streams to video elements
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const statusLabel = {
    calling: 'Calling…',
    ringing: 'Incoming call',
    connected: 'Connected',
    ended: 'Call ended',
    idle: '',
  }[status];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative w-full max-w-lg bg-[var(--surface)] rounded-3xl overflow-hidden shadow-2xl border border-[var(--border)]"
      >
        {/* Remote video / avatar */}
        {callType === 'video' && remoteStream ? (
          <video ref={remoteVideoRef} autoPlay playsInline
            className="w-full h-80 object-cover bg-black" />
        ) : (
          <div className="w-full h-56 flex flex-col items-center justify-center bg-gradient-to-b from-[var(--surface2)] to-[var(--surface)]">
            <img
              src={remoteUser?.avatar || `https://ui-avatars.com/api/?name=${remoteUser?.username?.slice(0,2).toUpperCase()}&background=6c63ff&color=fff&size=128`}
              alt={remoteUser?.username}
              className="w-24 h-24 rounded-full ring-4 ring-primary-500/30 mb-4"
            />
            <h3 className="text-xl font-bold">{remoteUser?.username || 'Unknown'}</h3>
            <p className="text-sm text-[var(--text-muted)] mt-1">{statusLabel}</p>

            {/* Animated pulse ring while calling/ringing */}
            {(status === 'calling' || status === 'ringing') && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-36 h-36 rounded-full border-2 border-primary-500/30 animate-ping absolute" />
                <div className="w-44 h-44 rounded-full border border-primary-500/15 animate-ping absolute" style={{ animationDelay: '0.3s' }} />
              </div>
            )}
          </div>
        )}

        {/* Local video (PiP) */}
        {callType === 'video' && localStream && (
          <div className="absolute top-3 right-3 w-28 h-20 rounded-xl overflow-hidden border-2 border-[var(--border)] shadow-lg">
            <video ref={localVideoRef} autoPlay playsInline muted
              className="w-full h-full object-cover" />
          </div>
        )}

        {/* Controls */}
        <div className="p-6">
          {isIncoming && status === 'ringing' ? (
            /* Incoming call controls */
            <div className="flex justify-center gap-8">
              <div className="flex flex-col items-center gap-2">
                <button onClick={rejectCall}
                  className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center transition-all active:scale-95 shadow-lg">
                  <PhoneOff className="w-6 h-6 text-white" />
                </button>
                <span className="text-xs text-[var(--text-muted)]">Decline</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <button onClick={answerCall}
                  className="w-14 h-14 rounded-full bg-[var(--green)] hover:opacity-90 flex items-center justify-center transition-all active:scale-95 shadow-lg animate-bounce">
                  <Phone className="w-6 h-6 text-white" />
                </button>
                <span className="text-xs text-[var(--text-muted)]">Accept</span>
              </div>
            </div>
          ) : (
            /* Active call controls */
            <div className="flex justify-center gap-4">
              <button onClick={toggleMute}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-all
                  ${isMuted ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-[var(--surface2)] text-[var(--text)] border border-[var(--border)] hover:bg-[var(--surface3)]'}`}>
                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              {callType === 'video' && (
                <button onClick={toggleVideo}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-all
                    ${!isVideoEnabled ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-[var(--surface2)] text-[var(--text)] border border-[var(--border)] hover:bg-[var(--surface3)]'}`}>
                  {isVideoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
                </button>
              )}

              <button onClick={handleEndCall}
                className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center transition-all active:scale-95 shadow-lg">
                <PhoneOff className="w-6 h-6 text-white" />
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

