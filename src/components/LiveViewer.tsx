import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Eye, Loader2, Radio, RefreshCw, X } from 'lucide-react';
import { Room, RoomEvent, Track } from 'livekit-client';
import { useAuth } from '../context/AuthContext';
import { getApiUrl } from '../lib/api';

interface Broadcast { roomName: string; title: string; hostUid: string; hostName: string; }
interface JoinResult { roomName: string; token: string; serverUrl: string; title: string; error?: string; }

/** Active broadcasts list and viewer playback. Requires the configured LiveKit/Firebase backend. */
export const LiveViewer: React.FC = () => {
  const { currentUser } = useAuth();
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [watching, setWatching] = useState<Broadcast | null>(null);
  const [joining, setJoining] = useState(false);
  const mediaRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<Room | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch(getApiUrl('/api/live/active'));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load active live broadcasts.');
      setBroadcasts(Array.isArray(data.broadcasts) ? data.broadcasts : []);
    } catch {
      setBroadcasts([]);
    } finally { setLoading(false); }
  }, []);

  const leave = useCallback(async () => {
    const room = roomRef.current; roomRef.current = null;
    if (room) { try { await room.disconnect(); } catch {} }
    if (mediaRef.current) mediaRef.current.replaceChildren();
    setWatching(null);
  }, []);

  useEffect(() => { void refresh(); return () => { const room = roomRef.current; roomRef.current = null; if (room) void room.disconnect(); }; }, [refresh]);

  const watch = async (broadcast: Broadcast) => {
    if (!currentUser) { setError('Please sign in to watch live.'); return; }
    setJoining(true); setError('');
    try {
      const idToken = await currentUser.getIdToken();
      const response = await fetch(getApiUrl('/api/live/join'), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ roomName: broadcast.roomName }) });
      const credentials = await response.json() as JoinResult;
      if (!response.ok) throw new Error(credentials.error || 'Could not join this live broadcast.');
      await leave();
      const room = new Room({ adaptiveStream: true, dynacast: true });
      const attachTrack = (track: import('livekit-client').Track) => {
        if (!mediaRef.current) return;
        const element = track.attach();
        if (track.kind === Track.Kind.Video) {
          element.className = 'h-full w-full object-contain';
          mediaRef.current.prepend(element);
        } else {
          element.setAttribute('autoplay', '');
          mediaRef.current.append(element);
        }
      };
      room.on(RoomEvent.TrackSubscribed, (track) => attachTrack(track));
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach(element => element.remove());
      });
      room.on(RoomEvent.Reconnecting, () => {
        setError('Network interruption detected. Reconnecting to live stream...');
      });
      room.on(RoomEvent.Reconnected, () => {
        setError('');
      });
      room.on(RoomEvent.Disconnected, () => {
        if (roomRef.current === room) { roomRef.current = null; setWatching(null); if (mediaRef.current) mediaRef.current.replaceChildren(); }
      });
      setWatching(broadcast);
      await room.connect(credentials.serverUrl, credentials.token);
      roomRef.current = room;
      room.remoteParticipants.forEach(participant => participant.trackPublications.forEach(publication => { if (publication.track) attachTrack(publication.track); }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not connect to live broadcast.');
      await leave();
    } finally { setJoining(false); }
  };

  return <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs dark:border-[#393a3b] dark:bg-[#242526]" aria-label="Live broadcasts">
    <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><span className="rounded-full bg-red-100 p-2 text-red-600"><Radio className="h-4 w-4" /></span><div><h2 className="font-bold text-gray-900 dark:text-white">Live now</h2><p className="text-xs text-gray-500 dark:text-gray-400">Watch creators broadcasting now</p></div></div><button onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button></div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300"><AlertCircle className="mr-1 inline h-4 w-4" />{error}</p>}
    {watching && <div className="space-y-2 rounded-xl border border-red-200 p-3 dark:border-red-900"><div className="flex items-center justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-bold text-gray-900 dark:text-white">{watching.title}</p><p className="text-xs text-gray-500">Live by {watching.hostName}</p></div><button onClick={() => void leave()} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-800 dark:bg-gray-700 dark:text-white"><X className="h-4 w-4" />Leave</button></div><div ref={mediaRef} className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-black text-sm text-white">Connecting to stream…</div></div>}
    {!watching && broadcasts.length === 0 && !loading && <p className="rounded-lg bg-gray-50 p-4 text-center text-sm text-gray-500 dark:bg-[#303133]">No active live broadcasts right now.</p>}
    {!watching && broadcasts.length > 0 && <div className="grid gap-2 sm:grid-cols-2">{broadcasts.map(item => <div key={item.roomName} className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 p-3 dark:border-gray-700"><div className="min-w-0"><p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{item.title}</p><p className="truncate text-xs text-gray-500">{item.hostName}</p></div><button onClick={() => void watch(item)} disabled={joining} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{joining ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}Watch</button></div>)}</div>}
    <p className="text-xs text-gray-500">Watching requires sign-in. If the stream server or credentials are not configured, the app will show an error rather than pretending the stream is live.</p>
  </section>;
};
