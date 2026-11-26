import {
  collection,
  doc,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  getDoc,
  increment
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, removeUndefinedFields } from '../lib/firebase';
import { getApiUrl } from '../lib/api';
import {
  CreatorApplication,
  PayoutMethod,
  CreatorEarnings,
  PayoutRecord,
  MonetizationProgramId,
  PayoutMethodType,
  EligibilityConfig,
  TransactionRecord,
  BrandPartnership
} from '../types';

export const DEFAULT_ELIGIBILITY_CONFIG: EligibilityConfig = {
  minFollowers: 1000,
  minContentCount: 5,
  minAccountAgeDays: 30,
  requireCleanStanding: true,
  defaultRevenueShare: '55% Creator / 45% FaceLook',
  starsRevenueShare: '95% Creator / 5% FaceLook',
  subscriptionRevenueShare: '95% Creator / 5% FaceLook',
  platformFeePercent: 5,
  minimumPayoutThresholdUSD: 25,
  minimumPayoutThresholdPKR: 7000,
  allowedCountries: ['Pakistan', 'United States', 'United Kingdom', 'Canada', 'United Arab Emirates', 'Saudi Arabia', 'Global']
};

/**
 * Checks whether the current user is recognized as an Admin
 * (either by database admin document or bootstrap email)
 */
export const checkIsAdmin = async (user?: { uid: string; email?: string | null } | null): Promise<boolean> => {
  if (!user) return false;
  if (user.email === 'guneshkumar721@gmail.com') return true;

  try {
    const adminDoc = await getDoc(doc(db, 'admins', user.uid));
    return adminDoc.exists();
  } catch (err) {
    console.warn('Could not verify admin doc:', err);
    return false;
  }
};

/**
 * Subscribe to the system-wide Configurable Eligibility Requirements
 */
export const subscribeEligibilityConfig = (
  callback: (config: EligibilityConfig) => void
) => {
  const path = 'monetizationSettings';
  const docRef = doc(db, path, 'eligibilityConfig');

  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
      callback({ ...DEFAULT_ELIGIBILITY_CONFIG, ...docSnap.data() } as EligibilityConfig);
    } else {
      callback(DEFAULT_ELIGIBILITY_CONFIG);
    }
  }, (error) => {
    console.warn('Notice: Using default eligibility configuration:', error?.message);
    callback(DEFAULT_ELIGIBILITY_CONFIG);
  });
};


/**
 * Admin action: update system-wide eligibility rules via server Admin SDK endpoint
 */
export const updateEligibilityConfig = async (
  config: Partial<EligibilityConfig>,
  adminUid: string
): Promise<void> => {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== adminUid) {
    throw new Error('Admin authentication required.');
  }
  const idToken = await currentUser.getIdToken();
  const res = await fetch(getApiUrl('/api/admin/eligibility-config'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ config }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to update eligibility configuration.');
  }
};

/**
 * Subscribe to the authenticated user's Creator Application
 */
export const subscribeCreatorApplication = (
  userId: string,
  callback: (app: CreatorApplication | null) => void
) => {
  const path = 'creatorApplications';
  const docRef = doc(db, path, userId);

  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
      callback({ id: docSnap.id, ...docSnap.data() } as CreatorApplication);
    } else {
      callback(null);
    }
  }, (error) => {
    console.error('Error subscribing to creator application:', error);
    handleFirestoreError(error, OperationType.GET, `${path}/${userId}`, false);
    callback(null);
  });
};

/**
 * Submit a new creator application for monetization
 */
export const submitCreatorApplication = async (params: {
  userId: string;
  userName: string;
  userEmail: string;
  creatorAvatar?: string;
  legalName: string;
  category: string;
  country: string;
  programsRequested: MonetizationProgramId[];
  followersCount: number;
  postsCount: number;
  reelsCount: number;
}): Promise<void> => {
  const path = 'creatorApplications';
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== params.userId) {
    throw new Error('You must be signed in to submit a creator application.');
  }

  const appRef = doc(db, path, params.userId);
  const nowIso = new Date().toISOString();

  // Guard against duplicate application if currently pending
  try {
    const existingSnap = await getDoc(appRef);
    if (existingSnap.exists() && existingSnap.data()?.status === 'under_review') {
      throw new Error('You already have a pending monetization application currently under review. Please wait for an administrator decision before reapplying.');
    }
  } catch (checkErr: any) {
    if (checkErr?.message?.includes('already have a pending')) {
      throw checkErr;
    }
  }

  const applicationData = {
    userId: params.userId,
    userName: params.userName,
    userEmail: params.userEmail,
    creatorAvatar: params.creatorAvatar || '',
    legalName: params.legalName.trim(),
    category: params.category.trim(),
    country: params.country.trim(),
    status: 'under_review',
    programsRequested: params.programsRequested,
    appliedAt: nowIso,
    followersCount: params.followersCount,
    postsCount: params.postsCount,
    reelsCount: params.reelsCount
  };

  try {
    await setDoc(appRef, removeUndefinedFields(applicationData));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${params.userId}`, true);
  }
};

/**
 * Subscribe to the creator's configured payout method
 */
export const subscribePayoutMethod = (
  userId: string,
  callback: (method: PayoutMethod | null) => void
) => {
  const path = 'payoutMethods';
  const docRef = doc(db, path, userId);

  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
      callback({ id: docSnap.id, ...docSnap.data() } as PayoutMethod);
    } else {
      callback(null);
    }
  }, (error) => {
    console.error('Error subscribing to payout method:', error);
    handleFirestoreError(error, OperationType.GET, `${path}/${userId}`, false);
    callback(null);
  });
};

/**
 * Save or update payout method (Supports Pakistan 1Link IBAN, JazzCash, Easypaisa, Payoneer, PayPal)
 */
export const savePayoutMethod = async (
  userId: string,
  params: {
    type: PayoutMethodType;
    beneficiaryName: string;
    accountEmailOrNumber: string;
    bankName?: string;
    iban?: string;
    routingNumber?: string;
    mobileWalletNumber?: string;
    currency?: string;
  }
): Promise<void> => {
  const path = 'payoutMethods';
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== userId) {
    throw new Error('Permission denied.');
  }

  const docRef = doc(db, path, userId);
  const nowIso = new Date().toISOString();

  // Mask sensitive numbers
  let sanitizedAccount = params.accountEmailOrNumber.trim();
  if ((params.type === 'bank_transfer' || params.type === 'payoneer') && sanitizedAccount.length > 4) {
    sanitizedAccount = '•••• ' + sanitizedAccount.slice(-4);
  }

  let sanitizedIban = params.iban?.trim() || '';
  if (sanitizedIban.length > 6) {
    sanitizedIban = sanitizedIban.slice(0, 4) + ' •••• •••• ' + sanitizedIban.slice(-4);
  }

  let sanitizedMobile = params.mobileWalletNumber?.trim() || '';
  if (sanitizedMobile.length > 5) {
    sanitizedMobile = sanitizedMobile.slice(0, 4) + '••••' + sanitizedMobile.slice(-3);
  }

  const payload: Partial<PayoutMethod> = {
    userId,
    type: params.type,
    beneficiaryName: params.beneficiaryName.trim(),
    accountEmailOrNumber: sanitizedAccount,
    bankName: params.bankName?.trim() || '',
    iban: sanitizedIban,
    routingNumber: params.routingNumber ? '••' + params.routingNumber.slice(-3) : '',
    mobileWalletNumber: sanitizedMobile,
    currency: params.currency || (params.type === 'jazzcash' || params.type === 'easypaisa' ? 'PKR' : 'USD'),
    isVerified: true,
    updatedAt: nowIso
  };

  try {
    const cleanPayload = removeUndefinedFields(payload);
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, cleanPayload);
    } else {
      await setDoc(docRef, { ...cleanPayload, createdAt: nowIso });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${userId}`, true);
  }
};

/**
 * Subscribe to creator's verified earnings balance
 */
export const subscribeCreatorEarnings = (
  userId: string,
  callback: (earnings: CreatorEarnings | null) => void
) => {
  const path = 'creatorEarnings';
  const docRef = doc(db, path, userId);

  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
      const data = docSnap.data();
      const currentBalance = data.currentBalance ?? 0;
      const pendingBalance = data.pendingBalance ?? 0;
      const approvedBalance = data.approvedBalance ?? 0;
      const paidEarnings = data.paidEarnings ?? data.totalPaidOut ?? 0;

      callback({
        id: docSnap.id,
        userId,
        isConnected: data.isConnected ?? false,
        currency: data.currency || 'USD',
        currentBalance,
        pendingBalance,
        approvedBalance,
        paidEarnings,
        totalPaidOut: paidEarnings,
        estimatedEarnings: data.estimatedEarnings ?? 0,
        minimumPayoutThreshold: data.minimumPayoutThreshold ?? 25,
        earningsByType: {
          reelsPerformance: data.earningsByType?.reelsPerformance ?? 0,
          inStreamAds: data.earningsByType?.inStreamAds ?? 0,
          starsGifts: data.earningsByType?.starsGifts ?? 0,
          fanSubscriptions: data.earningsByType?.fanSubscriptions ?? 0,
          brandPartnerships: data.earningsByType?.brandPartnerships ?? 0
        },
        lastPayoutDate: data.lastPayoutDate,
        updatedAt: data.updatedAt || new Date().toISOString()
      });
    } else {
      callback(null);
    }
  }, (error) => {
    console.error('Error subscribing to creator earnings:', error);
    handleFirestoreError(error, OperationType.GET, `${path}/${userId}`, false);
    callback(null);
  });
};

/**
 * Subscribe to user's payout records history
 */
export const subscribePayoutRecords = (
  userId: string,
  callback: (records: PayoutRecord[]) => void
) => {
  const path = 'payoutRecords';
  const q = query(
    collection(db, path),
    where('userId', '==', userId),
    orderBy('requestedAt', 'desc'),
    limit(25)
  );

  return onSnapshot(q, (snapshot) => {
    const list: PayoutRecord[] = [];
    snapshot.forEach((snap) => {
      list.push({ id: snap.id, ...snap.data() } as PayoutRecord);
    });
    callback(list);
  }, (error) => {
    console.error('Error subscribing to payout records:', error);
    handleFirestoreError(error, OperationType.GET, path, false);
    callback([]);
  });
};

/**
 * Request a payout withdrawal with atomic server-side balance validation and lock
 */
export const requestPayout = async (params: {
  userId: string;
  amount: number;
  destinationSummary: string;
  payoutMethodType: PayoutMethodType;
  currency?: string;
}): Promise<void> => {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== params.userId) {
    throw new Error('Permission denied.');
  }

  const idToken = await currentUser.getIdToken();
  const res = await fetch(getApiUrl('/api/payouts/request'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      amount: Number(params.amount.toFixed(2)),
      currency: params.currency || 'USD',
      payoutMethodType: params.payoutMethodType,
      destinationSummary: params.destinationSummary,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to submit payout request.');
  }
};

/**
 * Increment view count for a post (debounced/session guarded in caller)
 */
export const incrementPostView = async (postId: string): Promise<void> => {
  if (!postId) return;
  const path = 'posts';
  try {
    const postRef = doc(db, path, postId);
    await updateDoc(postRef, {
      viewsCount: increment(1)
    });
  } catch {
    // Non-blocking view increment
  }
};

/**
 * Increment view count for a reel
 */
export const incrementReelView = async (reelId: string): Promise<void> => {
  if (!reelId) return;
  const path = 'reels';
  try {
    const reelRef = doc(db, path, reelId);
    await updateDoc(reelRef, {
      viewsCount: increment(1)
    });
  } catch {
    // Non-blocking view increment
  }
};

// ==========================================
// Financial Ledger & Transactions (Real Auditable Money Flow)
// ==========================================

/**
 * Subscribe to creator's transaction ledger history
 */
export const subscribeCreatorTransactions = (
  creatorId: string,
  callback: (txs: TransactionRecord[]) => void
) => {
  const path = 'transactions';
  const q = query(
    collection(db, path),
    where('creatorId', '==', creatorId),
    orderBy('createdAt', 'desc'),
    limit(50)
  );

  return onSnapshot(q, (snapshot) => {
    const list: TransactionRecord[] = [];
    snapshot.forEach((snap) => {
      list.push({ id: snap.id, ...snap.data() } as TransactionRecord);
    });
    callback(list);
  }, (error) => {
    console.warn('Notice: Subscribing to transactions:', error?.message);
    callback([]);
  });
};

/**
 * Subscribe to all transactions (Admin auditable ledger)
 */
export const subscribeAllTransactions = (
  callback: (txs: TransactionRecord[]) => void
) => {
  const path = 'transactions';
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(100)
  );

  return onSnapshot(q, (snapshot) => {
    const list: TransactionRecord[] = [];
    snapshot.forEach((snap) => {
      list.push({ id: snap.id, ...snap.data() } as TransactionRecord);
    });
    callback(list);
  }, (error) => {
    console.warn('Notice: Admin ledger transactions:', error?.message);
    callback([]);
  });
};



// ==========================================
// Brand Partnerships & Sponsorships
// ==========================================

/**
 * Subscribe to Brand Partnership deals for a creator
 */
export const subscribeBrandPartnerships = (
  creatorId: string,
  callback: (deals: BrandPartnership[]) => void
) => {
  const path = 'brandPartnerships';
  const q = query(
    collection(db, path),
    where('creatorId', '==', creatorId),
    orderBy('createdAt', 'desc'),
    limit(20)
  );

  return onSnapshot(q, (snapshot) => {
    const list: BrandPartnership[] = [];
    snapshot.forEach((snap) => {
      list.push({ id: snap.id, ...snap.data() } as BrandPartnership);
    });
    callback(list);
  }, (error) => {
    console.warn('Notice: Brand partnerships:', error?.message);
    callback([]);
  });
};

/**
 * Submit brand partnership proposal / sponsorship inquiry
 */
export const submitBrandPartnershipProposal = async (params: {
  creatorId: string;
  creatorName: string;
  brandName: string;
  brandEmail?: string;
  campaignTitle: string;
  deliverables: string;
  budgetAmount: number;
  currency: 'USD' | 'PKR';
  deadline: string;
}): Promise<void> => {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Must be signed in to submit partnership inquiries.');

  const dealId = 'brand_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const docRef = doc(db, 'brandPartnerships', dealId);
  const nowIso = new Date().toISOString();

  const dealData: BrandPartnership = {
    id: dealId,
    brandId: currentUser.uid,
    brandName: params.brandName.trim(),
    brandEmail: params.brandEmail || currentUser.email || '',
    creatorId: params.creatorId,
    creatorName: params.creatorName,
    campaignTitle: params.campaignTitle.trim(),
    deliverables: params.deliverables.trim(),
    budgetAmount: Number(params.budgetAmount.toFixed(2)),
    currency: params.currency,
    deadline: params.deadline,
    status: 'inquiry',
    escrowStatus: 'unfunded',
    createdAt: nowIso,
    updatedAt: nowIso
  };

  try {
    await setDoc(docRef, removeUndefinedFields(dealData));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `brandPartnerships/${dealId}`, true);
  }
};

/**
 * Creator accepts or declines brand deal; or releases funded escrow upon completion
 */
export const updateBrandPartnershipStatus = async (
  dealId: string,
  status: BrandPartnership['status'],
  escrowStatus?: BrandPartnership['escrowStatus']
): Promise<void> => {
  const docRef = doc(db, 'brandPartnerships', dealId);
  const nowIso = new Date().toISOString();

  try {
    const payload: Partial<BrandPartnership> = {
      status,
      updatedAt: nowIso
    };
    if (escrowStatus) {
      payload.escrowStatus = escrowStatus;
    }
    await updateDoc(docRef, removeUndefinedFields(payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `brandPartnerships/${dealId}`, true);
  }
};

// ==========================================
// Admin Controls & Review
// ==========================================

/**
 * Subscribe to all creator applications for admin review
 */
export const subscribeAllCreatorApplications = (
  callback: (apps: CreatorApplication[]) => void
) => {
  const path = 'creatorApplications';
  const q = query(collection(db, path), orderBy('appliedAt', 'desc'), limit(50));

  return onSnapshot(q, (snapshot) => {
    const list: CreatorApplication[] = [];
    snapshot.forEach((snap) => {
      list.push({ id: snap.id, ...snap.data() } as CreatorApplication);
    });
    callback(list);
  }, (error) => {
    console.error('Error fetching admin creator applications:', error);
    handleFirestoreError(error, OperationType.GET, path, false);
    callback([]);
  });
};

/**
 * Admin action: review and approve or reject creator application via server Admin SDK
 */
export const reviewCreatorApplication = async (
  applicationId: string,
  status: 'approved' | 'rejected',
  reviewNotes: string = '',
  reviewerUid: string = ''
): Promise<void> => {
  const currentUser = auth.currentUser;
  if (!currentUser || (reviewerUid && currentUser.uid !== reviewerUid)) {
    throw new Error('Admin authentication required.');
  }
  if (status === 'rejected' && (!reviewNotes || !reviewNotes.trim())) {
    throw new Error('A rejection reason is strictly required when rejecting a creator application.');
  }

  const idToken = await currentUser.getIdToken();
  const res = await fetch(getApiUrl('/api/admin/applications/review'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ applicationId, status, reviewNotes: reviewNotes.trim() }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to review creator application.');
  }
};

/**
 * Subscribe to all payout requests for admin processing
 */
export const subscribeAllPayoutRequests = (
  callback: (records: PayoutRecord[]) => void
) => {
  const path = 'payoutRecords';
  const q = query(collection(db, path), orderBy('requestedAt', 'desc'), limit(50));

  return onSnapshot(q, (snapshot) => {
    const list: PayoutRecord[] = [];
    snapshot.forEach((snap) => {
      list.push({ id: snap.id, ...snap.data() } as PayoutRecord);
    });
    callback(list);
  }, (error) => {
    console.error('Error fetching admin payout requests:', error);
    handleFirestoreError(error, OperationType.GET, path, false);
    callback([]);
  });
};

/**
 * Admin action: mark payout as completed or rejected via server transaction & audit log
 */
export const processPayoutRequest = async (
  payoutId: string,
  status: 'completed' | 'rejected',
  transactionReference: string = '',
  notes: string = '',
  rejectionReason: string = ''
): Promise<void> => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Admin authentication required.');
  }
  if (status === 'rejected' && (!rejectionReason || !rejectionReason.trim()) && (!notes || !notes.trim())) {
    throw new Error('A rejection explanation is strictly required when rejecting a payout.');
  }

  const idToken = await currentUser.getIdToken();
  const res = await fetch(getApiUrl('/api/admin/payouts/process'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      payoutId,
      status,
      transactionReference: transactionReference.trim(),
      notes: notes.trim(),
      rejectionReason: rejectionReason.trim(),
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to process payout request.');
  }
};
