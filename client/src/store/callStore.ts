import { create } from 'zustand';
import type { CallState, CallType, User } from '../types';

interface CallStore extends CallState {
  startCall: (user: User, type: CallType) => void;
  receiveCall: (
    fromUserId: string,
    fromUser: User | null,
    type: CallType,
    offer: RTCSessionDescriptionInit
  ) => void;
  setLocalStream: (stream: MediaStream | null) => void;
  setRemoteStream: (stream: MediaStream | null) => void;
  setStatus: (status: CallState['status']) => void;
  toggleMute: () => void;
  toggleVideo: () => void;
  endCall: () => void;
}

export const useCallStore = create<CallStore>((set, get) => ({
  isActive: false,
  isIncoming: false,
  callType: 'audio',
  remoteUserId: null,
  remoteUser: null,
  offer: undefined,
  localStream: null,
  remoteStream: null,
  isMuted: false,
  isVideoEnabled: true,
  status: 'idle',

  startCall: (user, type) =>
    set({
      isActive: true,
      isIncoming: false,
      callType: type,
      remoteUserId: user._id,
      remoteUser: user,
      status: 'calling',
    }),

  receiveCall: (fromUserId, fromUser, type, offer) =>
    set({
      isActive: true,
      isIncoming: true,
      callType: type,
      remoteUserId: fromUserId,
      remoteUser: fromUser,
      offer,
      status: 'ringing',
    }),

  setLocalStream: (stream) => set({ localStream: stream }),
  setRemoteStream: (stream) => set({ remoteStream: stream }),
  setStatus: (status) => set({ status }),

  toggleMute: () => {
    const { localStream, isMuted } = get();
    if (localStream) {
      localStream.getAudioTracks().forEach((t) => (t.enabled = isMuted));
    }
    set({ isMuted: !isMuted });
  },

  toggleVideo: () => {
    const { localStream, isVideoEnabled } = get();
    if (localStream) {
      localStream.getVideoTracks().forEach((t) => (t.enabled = !isVideoEnabled));
    }
    set({ isVideoEnabled: !isVideoEnabled });
  },

  endCall: () => {
    const { localStream, remoteStream } = get();
    localStream?.getTracks().forEach((t) => t.stop());
    remoteStream?.getTracks().forEach((t) => t.stop());
    set({
      isActive: false,
      isIncoming: false,
      status: 'idle',
      localStream: null,
      remoteStream: null,
      remoteUserId: null,
      remoteUser: null,
      offer: undefined,
    });
  },
}));

