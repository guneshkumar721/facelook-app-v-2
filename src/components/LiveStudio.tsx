import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, Loader2, Mic, Radio, Square, Video, X } from 'lucide-react';
import { Room, RoomEvent, Track, createLocalTracks } from 'livekit-client';
import { useAuth } from '../context/AuthContext';
import { getApiUrl } from '../lib/api';

interface LiveStudioProps { isOpen: boolean; onClose: () => void; }
interface LiveCredentials { roomName: string; token: string; serverUrl: string; title: string; }

/** LiveKit-powered host studio. A broadcast is only marked live after successful room connection and track publication. */
export const LiveStudio: React.FC<LiveStudioProps> = ({ isOpen, onClose }) => {
  const { currentUser } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const roomRef = useRef<Room | null>(null);
  const tracksRef = useRef<Awaited<ReturnType<typeof createLocalTracks>>>([]);
  const roomNameRef = useRef('');
  const [title, setTitle] = useState('');
  const [previewOn, setPreviewOn] = useState(false);
  const [liveOn, setLiveOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'checking' | 'ready' | 'missing'>('checking');

  const authHeaders = async () => {
    if (!currentUser) throw new Error('Please sign in to use Live.');
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${await currentUser.getIdToken()}` };
  };
  const stopTracks = () => {
    tracksRef.current.forEach(track => { try { track.stop(); track.detach(); } catch {} });
    tracksRef.current = [];
    if (videoRef.current) videoRef.current.srcObject = null;
    setPreviewOn(false);
  };
  const closeRoom = async () => {
    const room = roomRef.current;
    roomRef.current = null;
    if (room) { try { await room.disconnect(); } catch {} }
    stopTracks();
  };
  useEffect(() => {
    if (!isOpen) { void closeRoom(); return; }
    let cancelled = false;
    fetch(getApiUrl('/api/live/status')).then(r => r.json()).then(data => { if (!cancelled) setStatus(data.broadcastTokenEndpointConfigured ? 'ready' : 'missing'); }).catch(() => { if (!cancelled) setStatus('missing'); });
    return () => { cancelled = true; void closeRoom(); };
  }, [isOpen]);

  const startPreview = async () => {
    setBusy(true); setError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires HTTPS or a supported Android WebView.');
      const tracks = await createLocalTracks({ audio: true, video: { facingMode: 'user' } });
      tracksRef.current = tracks;
      const videoTrack = tracks.find(t => t.kind === Track.Kind.Video);
      if (videoTrack && videoRef.current) { videoTrack.attach(videoRef.current); await videoRef.current.play(); }
      setPreviewOn(true);
    } catch (e) { stopTracks(); setError(e instanceof Error ? e.message : 'Camera/microphone permission failed.'); }
    finally { setBusy(false); }
  };

  const goLive = async () => {
    setBusy(true); setError('');
    let room: Room | null = null;
    let createdRoomName = '';
    try {
      if (status !== 'ready') throw new Error('Live streaming server is not configured.');
      if (!previewOn || tracksRef.current.length === 0) throw new Error('Start camera preview first.');
      if (!title.trim()) throw new Error('Enter a title for your live broadcast.');
      const headers = await authHeaders();
      const response = await fetch(getApiUrl('/api/live/start'), { method: 'POST', headers, body: JSON.stringify({ title: title.trim() }) });
      const credentials = await response.json() as LiveCredentials & { error?: string };
      if (!response.ok) throw new Error(credentials.error || 'Could not create live room.');
      createdRoomName = credentials.roomName;
      room = new Room({ adaptiveStream: true, dynacast: true });
      room.on(RoomEvent.Reconnecting, () => {
        setError('Network interruption detected. Reconnecting live broadcast...');
      });
      room.on(RoomEvent.Reconnected, () => {
        setError('');
      });
      room.on(RoomEvent.Disconnected, () => {
        // If LiveKit disconnects unexpectedly while this room is still the active host room,
        // close the server-side broadcast so it cannot remain stuck in the Live now feed.
        if (roomRef.current !== room) return; // intentional disconnects are handled by endLive/closeRoom
        roomRef.current = null;
        setLiveOn(false);
        const disconnectedRoomName = roomNameRef.current;
        roomNameRef.current = '';
        void (async () => {
          try {
            if (disconnectedRoomName && currentUser) {
              const disconnectHeaders = await authHeaders();
              await fetch(getApiUrl('/api/live/end'), {
                method: 'POST',
                headers: disconnectHeaders,
                body: JSON.stringify({ roomName: disconnectedRoomName })
              });
            }
          } catch {
            setError('Live connection was lost. The server may need to clear the broadcast listing.');
          } finally {
            stopTracks();
          }
        })();
      });
      await room.connect(credentials.serverUrl, credentials.token);
      // Track the room immediately after connecting so an early disconnect during
      // publication/activation is not silently ignored by the disconnect handler.
      roomRef.current = room;
      roomNameRef.current = credentials.roomName;
      for (const track of tracksRef.current) await room.localParticipant.publishTrack(track);
      const activateResponse = await fetch(getApiUrl('/api/live/activate'), { method: 'POST', headers, body: JSON.stringify({ roomName: credentials.roomName }) });
      const activation = await activateResponse.json() as { error?: string };
      if (!activateResponse.ok) throw new Error(activation.error || 'Camera connected, but the broadcast could not be activated.');
      setLiveOn(true);
    } catch (e) {
      // Suppress the unexpected-disconnect handler for this intentional rollback;
      // the cancel endpoint below is responsible for closing a failed startup.
      if (roomRef.current === room) roomRef.current = null;
      if (roomNameRef.current === createdRoomName) roomNameRef.current = '';
      if (room) { try { await room.disconnect(); } catch {} }
      if (createdRoomName) {
        try { const headers = await authHeaders(); await fetch(getApiUrl('/api/live/cancel'), { method: 'POST', headers, body: JSON.stringify({ roomName: createdRoomName }) }); } catch {}
      }
      setError(e instanceof Error ? e.message : 'Could not start live.');
    } finally { setBusy(false); }
  };

  const endLive = async () => {
    setBusy(true); setError('');
    try {
      if (roomNameRef.current) {
        const headers = await authHeaders();
        const response = await fetch(getApiUrl('/api/live/end'), { method: 'POST', headers, body: JSON.stringify({ roomName: roomNameRef.current }) });
        if (!response.ok) { const data = await response.json(); throw new Error(data.error || 'Could not close broadcast.'); }
      }
      roomNameRef.current = '';
      setLiveOn(false);
      await closeRoom();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not end live.'); }
    finally { setBusy(false); }
  };
  const handleClose = async () => { if (liveOn) await endLive(); else await closeRoom(); onClose(); };

  if (!isOpen) return null;
  return <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Live Studio">
    <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white dark:bg-[#242526] shadow-2xl">
      <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-700 px-5 py-4"><div className="flex items-center gap-3"><span className="rounded-full bg-red-100 p-2 text-red-600"><Radio className="h-5 w-5" /></span><div><h2 className="text-lg font-bold text-gray-900 dark:text-white">Live Studio</h2><p className="text-xs text-gray-500 dark:text-gray-400">{liveOn ? 'Broadcast is connected' : 'Camera setup and broadcast'}</p></div></div><button onClick={() => void handleClose()} aria-label="Close Live Studio" className="rounded-full p-2 hover:bg-gray-100 dark:hover:bg-gray-700"><X className="h-5 w-5" /></button></div>
      <div className="grid gap-5 p-5 md:grid-cols-[1.35fr_1fr]"><div className="relative aspect-video overflow-hidden rounded-xl bg-black"><video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />{!previewOn && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white"><Camera className="h-12 w-12 opacity-80" /><p className="text-sm">Camera preview is off</p></div>}{liveOn && <span className="absolute left-3 top-3 rounded bg-red-600 px-2 py-1 text-xs text-white">● LIVE</span>}</div>
      <div className="flex flex-col gap-4"><div><label htmlFor="live-title" className="mb-1 block text-sm font-semibold text-gray-800 dark:text-gray-100">Live title</label><input id="live-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={100} disabled={liveOn} placeholder="What are you sharing today?" className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-900 dark:border-gray-600 dark:text-white" /></div>
      <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-700"><p className="mb-2 text-sm font-semibold text-gray-800 dark:text-gray-100">Device check</p><p className="text-sm text-gray-600 dark:text-gray-300"><Camera className="mr-2 inline h-4 w-4" />Camera {previewOn ? 'ready' : 'not started'}</p><p className="mt-2 text-sm text-gray-600 dark:text-gray-300"><Mic className="mr-2 inline h-4 w-4" />Microphone {previewOn ? 'ready' : 'not checked'}</p></div>
      {status === 'checking' && <p className="text-sm text-gray-500">Checking broadcast server…</p>}{status === 'missing' && <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="mr-2 inline h-4 w-4" /><strong>Broadcast service not configured.</strong><p className="mt-1">Set LiveKit server credentials and Firebase Admin credentials on the backend. Never put the LiveKit secret in frontend environment variables.</p></div>}{error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="mt-auto flex flex-wrap gap-2">{!previewOn ? <button onClick={() => void startPreview()} disabled={busy || liveOn} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} Start camera preview</button> : !liveOn ? <button onClick={() => void closeRoom()} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-gray-800 px-4 py-2.5 text-sm font-semibold text-white"><Square className="h-4 w-4" /> Stop preview</button> : null}
      {!liveOn ? <button onClick={() => void goLive()} disabled={busy || status !== 'ready' || !previewOn} className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />} Go Live</button> : <button onClick={() => void endLive()} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Square className="h-4 w-4" />} End Live</button>}</div>
      <p className="text-xs text-gray-500">Real broadcasting requires configured server credentials and an authenticated FaceLook account. Viewers join through the active-live feed and a viewer-only token.</p></div></div>
    </div>
  </div>;
};
