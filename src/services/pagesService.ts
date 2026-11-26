import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  query, 
  orderBy, 
  limit, 
  onSnapshot, 
  getDocs, 
  getDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  increment 
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, removeUndefinedFields } from '../lib/firebase';
import { getApiUrl } from '../lib/api';
import { BusinessPage, AdCampaign } from '../types';

const INITIAL_PAGES_SEEDS: Omit<BusinessPage, 'id'>[] = [
  {
    name: 'ByteCraft Technologies',
    category: 'Software & Technology',
    bio: 'Pioneering open social infrastructure, enterprise AI tools, and decentralized communication protocols.',
    avatarUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200',
    coverUrl: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800',
    website: 'https://bytecraft.example.com',
    contactEmail: 'contact@bytecraft.example.com',
    location: 'San Francisco, CA',
    ownerId: 'official_bytecraft',
    ownerName: 'ByteCraft Team',
    followersCount: 14200,
    followerIds: ['official_bytecraft'],
    verifiedBadge: true,
    createdAt: new Date(Date.now() - 86400000 * 60).toISOString()
  },
  {
    name: 'Zenith Studio Sound & Gear',
    category: 'Audio & Music Production',
    bio: 'Crafting boutique microphones, studio monitors, and acoustic mastering suites for global producers and streamers.',
    avatarUrl: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=200',
    coverUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800',
    website: 'https://zenithsound.example.com',
    contactEmail: 'support@zenithsound.example.com',
    location: 'Austin, TX',
    ownerId: 'official_zenith',
    ownerName: 'Zenith Acoustics',
    followersCount: 8900,
    followerIds: ['official_zenith'],
    verifiedBadge: true,
    createdAt: new Date(Date.now() - 86400000 * 45).toISOString()
  }
];

const INITIAL_ADS_SEEDS: Omit<AdCampaign, 'id'>[] = [
  {
    advertiserId: 'official_bytecraft',
    advertiserName: 'ByteCraft Technologies',
    pageName: 'ByteCraft Technologies',
    pageAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200',
    headline: 'Next-Gen Social Cloud Engine',
    primaryText: 'Scale your applications effortlessly with real-time sync, audio-video streaming, and decentralized architecture built for billions.',
    mediaUrl: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800',
    mediaType: 'image',
    destinationUrl: 'https://facelook.app',
    ctaButton: 'Learn More',
    targetAudience: 'Developers, Founders, Creators (Ages 18-55)',
    budget: 500,
    spent: 142,
    impressions: 18400,
    clicks: 1240,
    status: 'active',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString()
  }
];

export const subscribePages = (callback: (pages: BusinessPage[]) => void) => {
  const path = 'pages';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));

  return onSnapshot(q, (snapshot) => {
    const list: BusinessPage[] = [];
    snapshot.forEach((docSnap) => {
      list.push({ id: docSnap.id, ...docSnap.data() } as BusinessPage);
    });
    callback(list);
  }, (error) => {
    console.warn('[Pages Service] onSnapshot notice:', error?.message);
    handleFirestoreError(error, OperationType.GET, path, false);
  });
};

export const createBusinessPage = async (data: Omit<BusinessPage, 'id' | 'createdAt' | 'followersCount'>): Promise<BusinessPage> => {
  const path = 'pages';
  const pageId = 'page_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const pageRef = doc(db, path, pageId);

  const newPage: BusinessPage = {
    ...data,
    id: pageId,
    followersCount: 1,
    followerIds: [data.ownerId],
    verifiedBadge: false,
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(pageRef, removeUndefinedFields(newPage));
    return newPage;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${pageId}`, true);
    throw error;
  }
};

export const togglePageFollow = async (pageId: string, userId: string, isFollowing: boolean) => {
  const path = 'pages';
  const pageRef = doc(db, path, pageId);

  try {
    await updateDoc(pageRef, {
      followerIds: isFollowing ? arrayUnion(userId) : arrayRemove(userId),
      followersCount: increment(isFollowing ? 1 : -1)
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${pageId}`, true);
    throw error;
  }
};

export const subscribeAdCampaigns = (callback: (ads: AdCampaign[]) => void) => {
  const path = 'ad_campaigns';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));

  return onSnapshot(q, (snapshot) => {
    const list: AdCampaign[] = [];
    snapshot.forEach((docSnap) => {
      list.push({ id: docSnap.id, ...docSnap.data() } as AdCampaign);
    });
    callback(list);
  }, (error) => {
    console.warn('[Ads Service] onSnapshot notice:', error?.message);
    handleFirestoreError(error, OperationType.GET, path, false);
  });
};

export const createAdCampaign = async (data: Omit<AdCampaign, 'id' | 'createdAt' | 'impressions' | 'clicks' | 'spent'>): Promise<AdCampaign> => {
  const path = 'ad_campaigns';
  const adId = 'ad_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const adRef = doc(db, path, adId);

  const newAd: AdCampaign = {
    ...data,
    id: adId,
    spent: 0,
    impressions: 1,
    clicks: 0,
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(adRef, removeUndefinedFields(newAd));
    return newAd;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${adId}`, true);
    throw error;
  }
};

export const recordAdClick = async (adId: string) => {
  try {
    const user = auth.currentUser;
    if (!user) return;
    const token = await user.getIdToken();
    await fetch(getApiUrl(`/api/ads/${encodeURIComponent(adId)}/click`), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (err) {
    console.warn('[Ads Service] Click metric notice:', err);
  }
};

export const seedInitialPagesAndAdsIfEmpty = async () => {
  try {
    const pagesSnap = await getDocs(query(collection(db, 'pages'), limit(1)));
    if (pagesSnap.empty) {
      for (const p of INITIAL_PAGES_SEEDS) {
        const id = 'page_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
        await setDoc(doc(db, 'pages', id), { id, ...p });
      }
    }

    const adsSnap = await getDocs(query(collection(db, 'ad_campaigns'), limit(1)));
    if (adsSnap.empty) {
      for (const a of INITIAL_ADS_SEEDS) {
        const id = 'ad_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
        await setDoc(doc(db, 'ad_campaigns', id), { id, ...a });
      }
    }
  } catch (err) {
    console.warn('[Pages & Ads Service] Seed notice:', err);
  }
};
