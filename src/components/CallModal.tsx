import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Phone, 
  PhoneOff, 
  Mic, 
  MicOff, 
  Video, 
  VideoOff, 
  Volume2, 
  VolumeX, 
  User, 
  Sparkles,
  Maximize2,
  ShieldCheck,
  Radio
} from 'lucide-react';
import { CallSession } from '../types';
import { 
  updateCallStatus, 
  setCallOffer, 
  setCallAnswer, 
  addIceCandidate, 
  subscribeIceCandidates, 
  subscribeCallSession, 
  fetchIceServers 
} from '../services/callsService';
import { useAuth } from '../context/AuthContext';

interface CallModalProps {
  session: CallSession | null;
  onClose: () => void;
}

export const CallModal: React.FC<CallModalProps> = ({ session, onClose }) => {
  const { currentUser } = useAuth();
  const isCaller = currentUser?.uid === session?.callerId;
  const [hasAccepted, setHasAccepted] = useState<boolean>(false);
  const [micMuted, setMicMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [connectionState, setConnectionState] = useState<'initiating' | 'ringing' | 'connecting' | 'connected' | 'ended'>('initiating');
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const durationRef = useRef(0);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const peerName = isCaller ? session?.receiverName : session?.callerName;
  const peerAvatar = isCaller ? session?.receiverAvatar : session?.callerAvatar;

  useEffect(() => {
    if (!session) {
      setHasAccepted(false);
      setMediaError(null);
      setCallDuration(0);
      setHasRemoteVideo(false);
      pendingCandidatesRef.current = [];
      return;
    }
    setMediaError(null);
    setHasAccepted(currentUser?.uid === session.callerId || session.status === 'connected');
  }, [session?.id, currentUser?.uid]);

  // Listen for caller cancellation while callee has not accepted yet
  useEffect(() => {
    if (!session || !currentUser || isCaller || hasAccepted) return;
    setConnectionState('ringing');
    const unsub = subscribeCallSession(session.id, (updated) => {
      if (!updated || updated.status === 'ended' || updated.status === 'declined') {
        setConnectionState('ended');
        onClose();
      }
    });
    return () => unsub();
  }, [session?.id, currentUser?.uid, isCaller, hasAccepted]);

  // WebRTC PeerConnection and Signaling Lifecycle
  useEffect(() => {
    if (!session || !currentUser || !hasAccepted) return;

    let isDisposed = false;
    let unsubSession: (() => void) | null = null;
    let unsubIce: (() => void) | null = null;
    pendingCandidatesRef.current = [];

    const flushPendingCandidates = async (pc: RTCPeerConnection) => {
      while (pendingCandidatesRef.current.length > 0) {
        const queued = pendingCandidatesRef.current.shift();
        if (queued) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(queued));
          } catch (err) {
            console.warn('[WebRTC] Queued ICE candidate warning:', err);
          }
        }
      }
    };

    const setupWebRtcCall = async () => {
      try {
        setConnectionState(isCaller ? 'ringing' : 'connecting');

        // 1. Fetch ICE Servers (STUN & TURN)
        const iceServers = await fetchIceServers();
        const pc = new RTCPeerConnection({
          iceServers,
          iceCandidatePoolSize: 4
        });
        pcRef.current = pc;

        // 2. Request Local Media Stream
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera and microphone access require HTTPS or Android WebRTC permissions.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: session.callType === 'video'
        });

        if (isDisposed) {
          stream.getTracks().forEach(t => t.stop());
          pc.close();
          return;
        }

        streamRef.current = stream;
        if (localVideoRef.current && session.callType === 'video') {
          localVideoRef.current.srcObject = stream;
        }

        // Add local tracks to PeerConnection
        stream.getTracks().forEach(track => {
          pc.addTrack(track, stream);
        });

        // 3. Handle Remote Track Events
        pc.ontrack = (event) => {
          const remoteStream = event.streams[0] || new MediaStream([event.track]);
          if (session.callType === 'video' && remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = remoteStream;
            setHasRemoteVideo(true);
          }
          if (remoteAudioRef.current) {
            remoteAudioRef.current.srcObject = remoteStream;
          }
        };

        // 4. Handle ICE Candidates generated locally
        pc.onicecandidate = (event) => {
          if (event.candidate && session?.id) {
            addIceCandidate(session.id, isCaller, event.candidate);
          }
        };

        // 5. Track WebRTC Connection State
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected') {
            setConnectionState('connected');
            updateCallStatus(session.id, 'connected');
          } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
            setConnectionState('ended');
          }
        };

        // 6. Signaling Flow: Caller vs Callee
        if (isCaller) {
          // Caller creates and publishes SDP Offer
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: session.callType === 'video'
          });
          await pc.setLocalDescription(offer);
          await setCallOffer(session.id, offer);

          // Caller listens for SDP Answer from callee
          unsubSession = subscribeCallSession(session.id, async (updated) => {
            if (updated?.answer && !pc.currentRemoteDescription) {
              setConnectionState('connecting');
              const remoteDesc = new RTCSessionDescription(updated.answer);
              await pc.setRemoteDescription(remoteDesc);
              await flushPendingCandidates(pc);
              setConnectionState('connected');
            } else if (updated?.status === 'ended' || updated?.status === 'declined') {
              setConnectionState('ended');
              handleEndCall();
            }
          });

          // Caller listens for callee's ICE candidates (buffered until remoteDescription ready)
          unsubIce = subscribeIceCandidates(session.id, false, async (candidateInit) => {
            try {
              if (pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(candidateInit));
              } else {
                pendingCandidatesRef.current.push(candidateInit);
              }
            } catch (candErr) {
              console.warn('[WebRTC] ICE candidate error:', candErr);
            }
          });
        } else {
          // Callee listens for SDP Offer from caller
          unsubSession = subscribeCallSession(session.id, async (updated) => {
            if (updated?.offer && !pc.currentRemoteDescription) {
              setConnectionState('connecting');
              const remoteDesc = new RTCSessionDescription(updated.offer);
              await pc.setRemoteDescription(remoteDesc);
              await flushPendingCandidates(pc);

              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              await setCallAnswer(session.id, answer);
              setConnectionState('connected');
            } else if (updated?.status === 'ended' || updated?.status === 'declined') {
              setConnectionState('ended');
              handleEndCall();
            }
          });

          // Callee listens for caller's ICE candidates (buffered until remoteDescription ready)
          unsubIce = subscribeIceCandidates(session.id, true, async (candidateInit) => {
            try {
              if (pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(candidateInit));
              } else {
                pendingCandidatesRef.current.push(candidateInit);
              }
            } catch (candErr) {
              console.warn('[WebRTC] ICE candidate error:', candErr);
            }
          });
        }
      } catch (err: any) {
        console.warn('[WebRTC Setup Error]:', err?.message);
        if (!isDisposed) {
          setMediaError(err?.message || 'Camera or microphone permission was denied.');
          setConnectionState('ended');
          if (session?.id) {
            updateCallStatus(session.id, 'ended', durationRef.current).catch(() => {});
          }
        }
      }
    };

    setupWebRtcCall();

    return () => {
      isDisposed = true;
      if (unsubSession) unsubSession();
      if (unsubIce) unsubIce();
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
    };
  }, [session?.id, currentUser?.uid, hasAccepted]);

  // Duration timer when connected
  useEffect(() => {
    if (connectionState !== 'connected') return;
    const interval = setInterval(() => {
      setCallDuration(prev => {
        const next = prev + 1;
        durationRef.current = next;
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [connectionState]);

  if (!session) return null;

  const handleEndCall = () => {
    if (session?.id) {
      updateCallStatus(session.id, 'ended', durationRef.current);
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    onClose();
  };

  const handleDeclineCall = () => {
    if (session?.id) {
      updateCallStatus(session.id, 'declined', 0);
    }
    onClose();
  };

  const toggleMic = () => {
    if (streamRef.current) {
      const audioTracks = streamRef.current.getAudioTracks();
      audioTracks.forEach(t => { t.enabled = micMuted; });
    }
    setMicMuted(!micMuted);
  };

  const toggleVideo = () => {
    if (streamRef.current) {
      const videoTracks = streamRef.current.getVideoTracks();
      videoTracks.forEach(t => { t.enabled = videoOff; });
    }
    setVideoOff(!videoOff);
  };

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins}:${remainder < 10 ? '0' : ''}${remainder}`;
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-fade-in">
      {/* Hidden audio element for remote stream audio output */}
      <audio ref={remoteAudioRef} autoPlay playsInline />

      <div className="bg-[#1c1d1e] text-white w-full max-w-md sm:max-w-lg rounded-3xl shadow-2xl border border-gray-800 overflow-hidden flex flex-col relative aspect-4/5 sm:aspect-3/4">
        
        {/* Top Header Bar */}
        <div className="p-4 flex items-center justify-between z-20 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${
              connectionState === 'connected' ? 'bg-emerald-500 animate-pulse' : 
              connectionState === 'connecting' ? 'bg-blue-500 animate-bounce' : 'bg-amber-500 animate-pulse'
            }`} />
            <span className="text-xs font-semibold tracking-wider uppercase text-gray-200">
              {connectionState === 'connected' ? `WebRTC P2P • ${formatDuration(callDuration)}` :
               connectionState === 'connecting' ? 'Exchanging ICE & Handshake...' :
               isCaller ? 'Ringing Remote Device...' : 'Incoming Call...'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-white/10 px-2.5 py-1 rounded-full text-xs font-bold text-gray-200">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>FaceLook {session.callType === 'video' ? 'Video' : 'Voice'}</span>
          </div>
        </div>

        {/* Video / Avatar Canvas */}
        <div className="flex-1 relative flex items-center justify-center overflow-hidden bg-gradient-to-b from-gray-900 to-[#121314]">
          {session.callType === 'video' ? (
            <>
              {/* Remote Video Stream or Avatar Placeholder */}
              <div className="w-full h-full flex flex-col items-center justify-center relative">
                <video 
                  ref={remoteVideoRef} 
                  autoPlay 
                  playsInline 
                  className={`w-full h-full object-cover ${hasRemoteVideo ? 'block' : 'hidden'}`}
                />

                {!hasRemoteVideo && (
                  <div className="flex flex-col items-center justify-center text-center p-4">
                    <div className="relative mb-3">
                      <div className="absolute -inset-3 rounded-full bg-blue-500/20 animate-pulse" />
                      <img 
                        src={peerAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${session.receiverId}`}
                        alt={peerName}
                        className="w-28 h-28 rounded-full border-4 border-blue-500/50 shadow-2xl object-cover relative z-10"
                      />
                    </div>
                    <h3 className="text-xl font-black text-white">{peerName}</h3>
                    <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                      <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
                      {connectionState === 'connected' ? 'Secure Peer Connection Active' : 'Connecting Audio & Video Stream...'}
                    </p>
                  </div>
                )}
              </div>

              {/* Local Video Picture-in-Picture Preview */}
              <div className="absolute bottom-4 right-4 w-28 h-36 sm:w-36 sm:h-48 bg-black rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl z-10">
                <video 
                  ref={localVideoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className={`w-full h-full object-cover ${videoOff ? 'hidden' : 'block'}`}
                />
                {videoOff && (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gray-800 text-gray-400">
                    <User className="w-8 h-8 mb-1" />
                    <span className="text-[10px] font-bold">Camera Off</span>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Voice Call Canvas */
            <div className="flex flex-col items-center justify-center text-center p-6 space-y-4">
              <div className="relative">
                <div className={`absolute -inset-4 rounded-full bg-blue-500/20 ${connectionState === 'connected' ? 'animate-ping' : ''}`} />
                <img 
                  src={peerAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${session.receiverId}`}
                  alt={peerName}
                  className="w-32 h-32 rounded-full border-4 border-blue-500 shadow-2xl object-cover relative z-10"
                />
              </div>

              <div>
                <h3 className="text-2xl font-black text-white">{peerName}</h3>
                <p className="text-xs text-gray-400 mt-1">
                  {connectionState === 'connected' ? 'Encrypted WebRTC Audio Streaming' : 'Calling mobile and desktop devices...'}
                </p>
              </div>
            </div>
          )}
        </div>

        {mediaError && (
          <div className="mx-4 mt-2 px-3 py-2 rounded-xl bg-red-900/70 border border-red-500/40 text-xs text-red-100 text-center">
            {mediaError}
          </div>
        )}

        {/* Bottom Control Bar */}
        <div className="p-5 bg-black/70 backdrop-blur-md flex items-center justify-around z-20 border-t border-white/10">
          {!isCaller && !hasAccepted ? (
            <>
              <button
                onClick={handleDeclineCall}
                className="p-4 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-xl shadow-red-600/40 transition-transform active:scale-95 cursor-pointer flex items-center gap-2 px-6 font-bold text-xs"
                title="Decline Call"
              >
                <PhoneOff className="w-5 h-5" />
                <span>Decline</span>
              </button>

              <button
                onClick={() => setHasAccepted(true)}
                className="p-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl shadow-emerald-600/40 transition-transform active:scale-95 cursor-pointer flex items-center gap-2 px-6 font-bold text-xs"
                title="Accept Call"
              >
                <Phone className="w-5 h-5" />
                <span>Accept</span>
              </button>
            </>
          ) : (
            <>
              {/* Mute Mic */}
              <button
                onClick={toggleMic}
                className={`p-3.5 rounded-full transition-transform active:scale-95 cursor-pointer ${
                  micMuted ? 'bg-red-500 text-white shadow-lg shadow-red-500/30' : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
                title={micMuted ? 'Unmute Microphone' : 'Mute Microphone'}
              >
                {micMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              </button>

              {/* Toggle Video (for video calls) */}
              {session.callType === 'video' && (
                <button
                  onClick={toggleVideo}
                  className={`p-3.5 rounded-full transition-transform active:scale-95 cursor-pointer ${
                    videoOff ? 'bg-red-500 text-white shadow-lg shadow-red-500/30' : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                  title={videoOff ? 'Turn Video On' : 'Turn Video Off'}
                >
                  {videoOff ? <VideoOff className="w-6 h-6" /> : <Video className="w-6 h-6" />}
                </button>
              )}

              {/* End Call Button */}
              <button
                onClick={handleEndCall}
                className="p-4 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-xl shadow-red-600/40 transition-transform active:scale-95 cursor-pointer"
                title="End Call"
              >
                <PhoneOff className="w-7 h-7" />
              </button>
            </>
          )}
        </div>

      </div>
    </div>
  );
};
