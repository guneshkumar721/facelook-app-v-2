import { 
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  onSnapshot,
  query,
  where
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, removeUndefinedFields } from '../lib/firebase';
import { getApiUrl } from '../lib/api';
import { CallSession } from '../types';

export const initiateCallSession = async (params: {
  callerId: string;
  callerName: string;
  callerAvatar?: string;
  receiverId: string;
  receiverName: string;
  receiverAvatar?: string;
  callType: 'audio' | 'video';
}): Promise<CallSession> => {
  const path = 'call_sessions';
  const callId = `call_${Date.now()}_${params.callerId.slice(0, 5)}_${params.receiverId.slice(0, 5)}`;
  const callRef = doc(db, path, callId);

  const session: CallSession = {
    id: callId,
    callerId: params.callerId,
    callerName: params.callerName,
    callerAvatar: params.callerAvatar,
    receiverId: params.receiverId,
    receiverName: params.receiverName,
    receiverAvatar: params.receiverAvatar,
    callType: params.callType,
    status: 'ringing',
    startedAt: new Date().toISOString()
  };

  try {
    await setDoc(callRef, removeUndefinedFields(session));
    return session;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${callId}`, true);
    throw error;
  }
};

export const subscribeCallSession = (callId: string, callback: (session: CallSession | null) => void) => {
  const path = 'call_sessions';
  const callRef = doc(db, path, callId);

  return onSnapshot(callRef, (docSnap) => {
    if (docSnap.exists()) {
      callback({ id: docSnap.id, ...docSnap.data() } as CallSession);
    } else {
      callback(null);
    }
  }, (error) => {
    console.warn('[Call Service] onSnapshot notice:', error?.message);
  });
};

/** Subscribe to incoming ringing calls addressed to this user */
export const subscribeIncomingCalls = (
  userId: string,
  callback: (session: CallSession | null) => void
) => {
  const q = query(
    collection(db, 'call_sessions'),
    where('receiverId', '==', userId)
  );

  return onSnapshot(q, (snapshot) => {
    const ringingCalls = snapshot.docs
      .map(d => ({ id: d.id, ...d.data() } as CallSession))
      .filter(s => s.status === 'ringing')
      .sort((a, b) => (b.startedAt || '').localeCompare(a.startedAt || ''));
    callback(ringingCalls[0] || null);
  }, (error) => {
    console.warn('[Call Service] incoming calls notice:', error?.message);
  });
};

export const updateCallStatus = async (callId: string, status: 'connected' | 'ended' | 'declined', durationSeconds?: number) => {
  const path = 'call_sessions';
  const callRef = doc(db, path, callId);

  try {
    await updateDoc(callRef, removeUndefinedFields({
      status,
      endedAt: status === 'ended' || status === 'declined' ? new Date().toISOString() : undefined,
      durationSeconds
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${callId}`, true);
  }
};

/** Set caller's WebRTC SDP Offer */
export const setCallOffer = async (callId: string, offer: RTCSessionDescriptionInit) => {
  const path = 'call_sessions';
  const callRef = doc(db, path, callId);

  try {
    await updateDoc(callRef, {
      offer: {
        type: offer.type,
        sdp: offer.sdp
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${callId}`, true);
    throw error;
  }
};

/** Set callee's WebRTC SDP Answer */
export const setCallAnswer = async (callId: string, answer: RTCSessionDescriptionInit) => {
  const path = 'call_sessions';
  const callRef = doc(db, path, callId);

  try {
    await updateDoc(callRef, {
      answer: {
        type: answer.type,
        sdp: answer.sdp
      },
      status: 'connected'
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${callId}`, true);
    throw error;
  }
};

/** Add local ICE candidate to Firestore subcollection */
export const addIceCandidate = async (callId: string, isCaller: boolean, candidate: RTCIceCandidate) => {
  const subcollectionName = isCaller ? 'callerCandidates' : 'calleeCandidates';
  const candId = `cand_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const candRef = doc(db, 'call_sessions', callId, subcollectionName, candId);

  try {
    await setDoc(candRef, {
      candidate: candidate.candidate,
      sdpMid: candidate.sdpMid,
      sdpMLineIndex: candidate.sdpMLineIndex,
      usernameFragment: candidate.usernameFragment || null,
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.warn('[Call Service] ICE candidate write warning:', error);
  }
};

/** Subscribe to remote peer's ICE candidates */
export const subscribeIceCandidates = (
  callId: string, 
  listenToCaller: boolean, 
  onCandidate: (candidate: RTCIceCandidateInit) => void
) => {
  const subcollectionName = listenToCaller ? 'callerCandidates' : 'calleeCandidates';
  const collRef = collection(db, 'call_sessions', callId, subcollectionName);

  return onSnapshot(collRef, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'added') {
        const data = change.doc.data();
        if (data.candidate) {
          onCandidate({
            candidate: data.candidate,
            sdpMid: data.sdpMid,
            sdpMLineIndex: data.sdpMLineIndex,
            usernameFragment: data.usernameFragment
          });
        }
      }
    });
  }, (error) => {
    console.warn('[Call Service] ICE candidates subscription notice:', error?.message);
  });
};

/** Fetch high-reliability STUN & TURN ICE servers */
export const fetchIceServers = async (): Promise<RTCIceServer[]> => {
  const fallbackServers: RTCIceServer[] = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: ['stun:stun2.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }
  ];

  try {
    const token = await auth.currentUser?.getIdToken().catch(() => undefined);
    const res = await fetch(getApiUrl('/api/calls/turn-credentials'), {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
        return data.iceServers;
      }
    }
  } catch {
    // Graceful fallback to public STUN servers
  }

  return fallbackServers;
};

