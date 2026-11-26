import React, { useState, useEffect, useRef } from 'react';
import { 
  Store, 
  Tag, 
  MapPin, 
  Search, 
  Plus, 
  Filter, 
  Heart, 
  MessageCircle, 
  Check, 
  X, 
  Image as ImageIcon,
  Loader2,
  DollarSign,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MarketplaceProduct, MarketplaceInquiry } from '../types';
import { 
  subscribeMarketplaceItems, 
  createMarketplaceItem, 
  updateMarketplaceItemStatus, 
  deleteMarketplaceItem,
  seedInitialMarketplaceIfEmpty,
  sendMarketplaceInquiry,
  subscribeMyMarketplaceInquiries
} from '../services/marketplaceService';
import { uploadMediaFile } from '../lib/storage';

export const MarketplaceView: React.FC<{ onOpenChatWithUser: (user: { id: string; name: string; avatarUrl?: string }) => void }> = ({
  onOpenChatWithUser
}) => {
  const { profile, currentUser } = useAuth();
  const [items, setItems] = useState<MarketplaceProduct[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [showCreateModal, setShowCreateModal] = useState(false);
  
  // Create listing form state
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newCurrency, setNewCurrency] = useState<'USD' | 'PKR'>('USD');
  const [newCategory, setNewCategory] = useState('Electronics');
  const [newCondition, setNewCondition] = useState<'New' | 'Used - Like New' | 'Used - Good' | 'Used - Fair'>('Used - Like New');
  const [newLocation, setNewLocation] = useState(profile?.location || 'San Francisco, CA');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Private buyer-seller inquiry modal state
  const [activeInquiryItem, setActiveInquiryItem] = useState<MarketplaceProduct | null>(null);
  const [inquiriesList, setInquiriesList] = useState<MarketplaceInquiry[]>([]);
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquiryOfferPrice, setInquiryOfferPrice] = useState('');
  const [sendingInquiry, setSendingInquiry] = useState(false);
  const [inquiryNotice, setInquiryNotice] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const categories = ['All', 'Electronics', 'Furniture', 'Apparel', 'Vehicles & Bicycles', 'Hobbies & Sports', 'Other'];

  useEffect(() => {
    seedInitialMarketplaceIfEmpty();
    const unsub = subscribeMarketplaceItems(setItems);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!activeInquiryItem || !currentUser) {
      setInquiriesList([]);
      return;
    }
    const isSeller = activeInquiryItem.sellerId === currentUser.uid;
    const unsub = subscribeMyMarketplaceInquiries(
      activeInquiryItem.id,
      currentUser.uid,
      isSeller,
      setInquiriesList
    );
    return () => unsub();
  }, [activeInquiryItem, currentUser]);

  const handleSendPrivateInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !activeInquiryItem || !inquiryMessage.trim()) return;
    setSendingInquiry(true);
    setInquiryNotice('');
    try {
      const parsedOffer = inquiryOfferPrice ? Number(inquiryOfferPrice) : undefined;
      await sendMarketplaceInquiry({
        itemId: activeInquiryItem.id,
        sellerId: activeInquiryItem.sellerId,
        buyerId: currentUser.uid,
        buyerName: profile?.name || currentUser.displayName || 'Buyer',
        message: inquiryMessage.trim(),
        offerPrice: parsedOffer && !Number.isNaN(parsedOffer) ? parsedOffer : undefined
      });
      setInquiryMessage('');
      setInquiryOfferPrice('');
      setInquiryNotice('Private inquiry sent securely to the seller.');
    } catch (err: any) {
      setInquiryNotice(err?.message || 'Could not send private inquiry.');
    } finally {
      setSendingInquiry(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!newTitle.trim() || !newPrice) {
      setError('Please provide a title and price.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      let finalImageUrl = 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=800';

      if (selectedFile) {
        setUploadProgress(10);
        const uploadRes = await uploadMediaFile(selectedFile, 'posts', (pct) => {
          setUploadProgress(pct);
        });
        finalImageUrl = uploadRes.url;
      }

      await createMarketplaceItem({
        title: newTitle.trim(),
        description: newDescription.trim() || 'No description provided.',
        price: parseFloat(newPrice),
        currency: newCurrency,
        category: newCategory,
        condition: newCondition,
        location: newLocation.trim() || 'Local Area',
        imageUrl: finalImageUrl,
        sellerId: currentUser.uid,
        sellerName: profile?.name || currentUser.displayName || 'FaceLook Member',
        sellerAvatar: profile?.avatarUrl || currentUser.photoURL || undefined,
        status: 'available'
      });

      setShowCreateModal(false);
      setNewTitle('');
      setNewDescription('');
      setNewPrice('');
      setSelectedFile(null);
      setPreviewUrl('');
      setUploadProgress(null);
    } catch (err: any) {
      setError(err?.message || 'Failed to publish listing.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSold = async (item: MarketplaceProduct) => {
    const newStatus = item.status === 'sold' ? 'available' : 'sold';
    try {
      await updateMarketplaceItemStatus(item.id, newStatus);
    } catch (err) {
      console.error('Update status error:', err);
    }
  };

  const handleDelete = async (itemId: string) => {
    if (window.confirm('Delete this listing from Marketplace?')) {
      try {
        await deleteMarketplaceItem(itemId);
      } catch (err) {
        console.error('Delete item error:', err);
      }
    }
  };

  const filtered = items.filter(item => {
    const matchCat = selectedCategory === 'All' || item.category === selectedCategory;
    const matchSearch = item.title.toLowerCase().includes(search.toLowerCase()) || 
      item.location.toLowerCase().includes(search.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(search.toLowerCase()));
    return matchCat && matchSearch;
  });

  return (
    <div className="max-w-6xl mx-auto w-full p-3 sm:p-6 space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-[#242526] p-4 sm:p-6 rounded-2xl shadow-xs border border-gray-200 dark:border-[#393a3b] flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-gray-900 dark:text-white flex items-center gap-2">
            <Store className="w-6 h-6 text-[#1877f2]" />
            FACELOOK Marketplace
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
            Buy and sell goods with verified members in your community with instant Messenger chat.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-sm transition-transform active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Create New Listing</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Marketplace listings..."
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-[#242526] border border-gray-200 dark:border-[#393a3b] rounded-xl text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
          />
        </div>

        {/* Categories */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#1877f2] text-white shadow-xs'
                  : 'bg-white dark:bg-[#242526] text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] border border-gray-200 dark:border-[#393a3b]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Listings */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#242526] p-12 rounded-2xl border border-gray-200 dark:border-[#393a3b] text-center space-y-3">
          <Store className="w-12 h-12 text-gray-400 mx-auto" />
          <h3 className="font-bold text-gray-800 dark:text-gray-200">No listings found</h3>
          <p className="text-xs text-gray-500">Try adjusting your search keywords or be the first to create a listing.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((item) => {
            const isMyListing = currentUser?.uid === item.sellerId;
            return (
              <div
                key={item.id}
                className="bg-white dark:bg-[#242526] rounded-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col group hover:shadow-lg transition-all"
              >
                {/* Image & Badges */}
                <div className="relative aspect-4/3 w-full overflow-hidden bg-gray-100 dark:bg-gray-800">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  {item.status === 'sold' && (
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center">
                      <span className="bg-red-600 text-white text-xs font-black uppercase px-3 py-1 rounded-full tracking-wider">
                        SOLD
                      </span>
                    </div>
                  )}

                  <span className="absolute top-2 left-2 bg-black/60 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                    {item.category}
                  </span>

                  {item.condition && (
                    <span className="absolute top-2 right-2 bg-white/90 dark:bg-black/80 text-gray-800 dark:text-gray-200 text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs">
                      {item.condition}
                    </span>
                  )}
                </div>

                {/* Details */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="text-base font-black text-gray-900 dark:text-white flex items-center justify-between">
                      <span>{item.currency === 'PKR' ? '₨' : '$'}{item.price.toLocaleString()}</span>
                      {isMyListing && (
                        <span className="text-[10px] font-bold text-blue-600 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-full">
                          Your Listing
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-xs text-gray-800 dark:text-gray-200 line-clamp-2 mt-1">
                      {item.title}
                    </h4>

                    {item.description && (
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 line-clamp-2 mt-1">
                        {item.description}
                      </p>
                    )}

                    <div className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400 mt-2">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </div>
                  </div>

                  {/* Seller & Action */}
                  <div className="pt-2 border-t border-gray-100 dark:border-[#393a3b] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <img
                        src={item.sellerAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${item.sellerId}`}
                        alt={item.sellerName}
                        className="w-5 h-5 rounded-full object-cover shrink-0"
                      />
                      <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-300 truncate">
                        {item.sellerName}
                      </span>
                    </div>

                    {isMyListing ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setInquiryNotice('');
                            setActiveInquiryItem(item);
                          }}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold bg-blue-50 dark:bg-blue-950/40 text-[#1877f2] hover:bg-blue-100 cursor-pointer"
                        >
                          Inquiries
                        </button>
                        <button
                          onClick={() => handleToggleSold(item)}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold bg-gray-100 dark:bg-[#3a3b3c] hover:bg-gray-200 text-gray-800 dark:text-gray-200 cursor-pointer"
                        >
                          {item.status === 'sold' ? 'Mark Available' : 'Mark Sold'}
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="p-1 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          title="Delete Listing"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => {
                            setInquiryNotice('');
                            setActiveInquiryItem(item);
                          }}
                          className="bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-300 font-bold text-[11px] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          Offer
                        </button>
                        <button
                          onClick={() => onOpenChatWithUser({
                            id: item.sellerId,
                            name: item.sellerName,
                            avatarUrl: item.sellerAvatar
                          })}
                          className="bg-blue-50 dark:bg-blue-950/40 hover:bg-[#1877f2] hover:text-white text-[#1877f2] font-bold text-[11px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Message</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Listing Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-4 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between">
              <h3 className="font-bold text-gray-900 dark:text-white text-base flex items-center gap-2">
                <Store className="w-5 h-5 text-[#1877f2]" />
                Create New Marketplace Item
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateListing} className="p-5 overflow-y-auto space-y-4 text-xs">
              {error && (
                <div className="p-2.5 bg-red-50 dark:bg-red-950/30 text-red-600 rounded-lg">
                  {error}
                </div>
              )}

              {/* Photo Upload Area */}
              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Item Photo
                </label>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {previewUrl ? (
                  <div className="relative aspect-16/9 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 group">
                    <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => { setSelectedFile(null); setPreviewUrl(''); }}
                      className="absolute top-2 right-2 p-1.5 bg-black/60 hover:bg-red-600 text-white rounded-full transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-32 border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-[#1877f2] rounded-xl flex flex-col items-center justify-center gap-1.5 text-gray-500 hover:text-[#1877f2] transition-colors cursor-pointer"
                  >
                    <ImageIcon className="w-6 h-6" />
                    <span className="font-semibold text-xs">Click to upload item photo</span>
                    <span className="text-[10px] text-gray-400">JPG, PNG, WebP up to 15MB</span>
                  </button>
                )}
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., iPhone 14 Pro Max 256GB Deep Purple"
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Price
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      required
                      step="any"
                      min="0"
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      placeholder="0.00"
                      className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Currency
                  </label>
                  <select
                    value={newCurrency}
                    onChange={(e: any) => setNewCurrency(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="PKR">PKR (₨)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                  >
                    {categories.filter(c => c !== 'All').map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Condition
                  </label>
                  <select
                    value={newCondition}
                    onChange={(e: any) => setNewCondition(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                  >
                    <option value="New">Brand New</option>
                    <option value="Used - Like New">Used - Like New</option>
                    <option value="Used - Good">Used - Good</option>
                    <option value="Used - Fair">Used - Fair</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="e.g., Downtown, San Francisco, CA"
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Describe your item, key specifications, accessories included..."
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Publishing Listing... {uploadProgress ? `(${uploadProgress}%)` : ''}</span>
                  </>
                ) : (
                  <span>Publish to Marketplace</span>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Private Buyer-Seller Inquiry Modal */}
      {activeInquiryItem && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white dark:bg-[#242526] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[88vh]">
            <div className="p-4 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="font-bold text-gray-900 dark:text-white text-sm truncate">
                  Private Inquiries: {activeInquiryItem.title}
                </h3>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  Visible only to buyer & seller
                </p>
              </div>
              <button
                onClick={() => setActiveInquiryItem(null)}
                className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 flex-1 text-xs">
              {inquiryNotice && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
                  {inquiryNotice}
                </div>
              )}

              {inquiriesList.length === 0 ? (
                <div className="py-6 text-center text-gray-500">
                  No private inquiries yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {inquiriesList.map((inq) => (
                    <div key={inq.id} className="p-3 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-[#393a3b] space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-gray-900 dark:text-white">{inq.buyerName}</span>
                        {inq.offerPrice !== undefined && (
                          <span className="font-black text-emerald-600 dark:text-emerald-400">
                            Offer: {activeInquiryItem.currency === 'PKR' ? '₨' : '$'}{inq.offerPrice.toLocaleString()}
                          </span>
                        )}
                      </div>
                      <p className="text-gray-700 dark:text-gray-300">{inq.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {currentUser?.uid !== activeInquiryItem.sellerId && (
              <form onSubmit={handleSendPrivateInquiry} className="p-4 border-t border-gray-200 dark:border-[#393a3b] space-y-2.5 text-xs">
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={inquiryOfferPrice}
                    onChange={(e) => setInquiryOfferPrice(e.target.value)}
                    placeholder={`Offer (${activeInquiryItem.currency || 'USD'})`}
                    className="w-28 p-2 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                  />
                  <input
                    type="text"
                    required
                    value={inquiryMessage}
                    onChange={(e) => setInquiryMessage(e.target.value)}
                    placeholder="Write a private message or offer..."
                    className="flex-1 p-2 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sendingInquiry || !inquiryMessage.trim()}
                  className="w-full py-2 bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {sendingInquiry ? 'Sending...' : 'Send Private Offer / Inquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
