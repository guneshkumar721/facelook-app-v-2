import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  query, 
  where,
  orderBy, 
  limit, 
  onSnapshot, 
  getDocs, 
  getDoc,
  updateDoc 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, removeUndefinedFields } from '../lib/firebase';
import { MarketplaceProduct, MarketplaceInquiry } from '../types';

const INITIAL_MARKETPLACE_SEEDS: Omit<MarketplaceProduct, 'id'>[] = [
  {
    title: 'Sony Alpha A7 IV Mirrorless Camera (Like New)',
    description: 'Barely used for 2 studio shoots. Shutter count under 1,500. Comes with original box, 28-70mm lens, and extra battery.',
    price: 1850,
    currency: 'USD',
    location: 'San Francisco, CA',
    imageUrl: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800',
    category: 'Electronics',
    condition: 'Used - Like New',
    sellerId: 'seller_david',
    sellerName: 'David Chen',
    sellerAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
    status: 'available',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString()
  },
  {
    title: 'Modern Ergonomic Office Chair with Lumbar Support',
    description: 'High-density breathable mesh back, adjustable 3D armrests, and pneumatic height adjustment. Perfect for remote work.',
    price: 180,
    currency: 'USD',
    location: 'Oakland, CA',
    imageUrl: 'https://images.unsplash.com/photo-1580481077195-c3a8b44917f8?w=800',
    category: 'Furniture',
    condition: 'New',
    sellerId: 'seller_elena',
    sellerName: 'Elena Rostova',
    sellerAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200',
    status: 'available',
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString()
  },
  {
    title: 'Vintage Handcrafted Full-Grain Leather Travel Bag',
    description: 'Genuine Tuscan leather weekend duffel with brass hardware and reinforced shoulder strap. Gets better with age.',
    price: 110,
    currency: 'USD',
    location: 'San Jose, CA',
    imageUrl: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800',
    category: 'Apparel',
    condition: 'Used - Like New',
    sellerId: 'seller_marcus',
    sellerName: 'Marcus Cole',
    sellerAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
    status: 'available',
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString()
  },
  {
    title: 'Apple MacBook Pro 16" M2 Pro 32GB RAM / 1TB SSD',
    description: 'Space Gray, AppleCare+ active through next year. Flawless screen and battery health 98%. Charger included.',
    price: 1999,
    currency: 'USD',
    location: 'San Francisco, CA',
    imageUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800',
    category: 'Electronics',
    condition: 'Used - Like New',
    sellerId: 'seller_sophia',
    sellerName: 'Sophia Lin',
    sellerAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
    status: 'available',
    createdAt: new Date(Date.now() - 3600000 * 48).toISOString()
  },
  {
    title: 'All-Road Gravel Bicycle Shimano GRX Disc (Size M)',
    description: 'Lightweight aluminum frame with carbon fork, tubeless tires, hydraulic disc brakes. Tuned up and ready to ride.',
    price: 850,
    currency: 'USD',
    location: 'Palo Alto, CA',
    imageUrl: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=800',
    category: 'Vehicles & Bicycles',
    condition: 'Used - Good',
    sellerId: 'seller_chris',
    sellerName: 'Chris Miller',
    sellerAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200',
    status: 'available',
    createdAt: new Date(Date.now() - 3600000 * 72).toISOString()
  }
];

export const subscribeMarketplaceItems = (
  callback: (items: MarketplaceProduct[]) => void, 
  itemLimit: number = 50
) => {
  const path = 'marketplace_items';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(itemLimit));

  return onSnapshot(q, (snapshot) => {
    const list: MarketplaceProduct[] = [];
    snapshot.forEach((docSnap) => {
      list.push({ id: docSnap.id, ...docSnap.data() } as MarketplaceProduct);
    });
    callback(list);
  }, (error) => {
    console.warn('[Marketplace Service] onSnapshot notice:', error?.message);
    handleFirestoreError(error, OperationType.GET, path, false);
  });
};

export const createMarketplaceItem = async (data: Omit<MarketplaceProduct, 'id' | 'createdAt'>): Promise<MarketplaceProduct> => {
  const path = 'marketplace_items';
  const itemId = 'mkt_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const itemRef = doc(db, path, itemId);

  const newItem: MarketplaceProduct = {
    ...data,
    id: itemId,
    status: data.status || 'available',
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(itemRef, removeUndefinedFields(newItem));
    return newItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${itemId}`, true);
    throw error;
  }
};

export const updateMarketplaceItemStatus = async (itemId: string, status: 'available' | 'pending' | 'sold') => {
  const path = 'marketplace_items';
  try {
    await updateDoc(doc(db, path, itemId), {
      status,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${itemId}`, true);
    throw error;
  }
};

export const deleteMarketplaceItem = async (itemId: string) => {
  const path = 'marketplace_items';
  try {
    await deleteDoc(doc(db, path, itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${path}/${itemId}`, true);
    throw error;
  }
};

export const sendMarketplaceInquiry = async (params: {
  itemId: string;
  sellerId: string;
  buyerId: string;
  buyerName: string;
  message: string;
  offerPrice?: number;
}): Promise<MarketplaceInquiry> => {
  const inquiryId = 'inq_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const path = `marketplace_items/${params.itemId}/privateInquiries/${inquiryId}`;
  const inqRef = doc(db, 'marketplace_items', params.itemId, 'privateInquiries', inquiryId);
  const inquiry: MarketplaceInquiry = {
    id: inquiryId,
    itemId: params.itemId,
    buyerId: params.buyerId,
    buyerName: params.buyerName,
    sellerId: params.sellerId,
    message: params.message.trim(),
    offerPrice: params.offerPrice,
    status: 'open',
    createdAt: new Date().toISOString()
  };

  try {
    await setDoc(inqRef, removeUndefinedFields(inquiry));
    return inquiry;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, true);
    throw error;
  }
};

export const subscribeMyMarketplaceInquiries = (
  itemId: string,
  viewerUid: string,
  isSeller: boolean,
  callback: (inquiries: MarketplaceInquiry[]) => void
) => {
  if (!viewerUid || !itemId) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, 'marketplace_items', itemId, 'privateInquiries'),
    where(isSeller ? 'sellerId' : 'buyerId', '==', viewerUid),
    limit(30)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: MarketplaceInquiry[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...docSnap.data() } as MarketplaceInquiry);
      });
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(list);
    },
    (error) => {
      console.warn('[Marketplace Service] Private inquiries notice:', error?.code || error?.message);
      callback([]);
    }
  );
};

export const seedInitialMarketplaceIfEmpty = async () => {
  const path = 'marketplace_items';
  try {
    const snap = await getDocs(query(collection(db, path), limit(1)));
    if (snap.empty) {
      for (const item of INITIAL_MARKETPLACE_SEEDS) {
        const id = 'mkt_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
        await setDoc(doc(db, path, id), { id, ...item });
      }
    }
  } catch (err) {
    console.warn('[Marketplace Service] Seed notice:', err);
  }
};
