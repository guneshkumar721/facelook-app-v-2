import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Plus, 
  Megaphone, 
  Check, 
  ExternalLink, 
  BarChart3, 
  DollarSign, 
  Eye, 
  MousePointerClick, 
  Globe, 
  X, 
  Loader2,
  ShieldCheck,
  TrendingUp,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BusinessPage, AdCampaign } from '../types';
import { 
  subscribePages, 
  createBusinessPage, 
  togglePageFollow, 
  subscribeAdCampaigns, 
  createAdCampaign, 
  recordAdClick,
  seedInitialPagesAndAdsIfEmpty 
} from '../services/pagesService';

export const PagesAndAdsView: React.FC = () => {
  const { currentUser, profile } = useAuth();
  const [activeTab, setActiveTab] = useState<'pages' | 'ads'>('pages');
  const [pages, setPages] = useState<BusinessPage[]>([]);
  const [ads, setAds] = useState<AdCampaign[]>([]);

  // Page creation modal
  const [showCreatePageModal, setShowCreatePageModal] = useState(false);
  const [pageName, setPageName] = useState('');
  const [pageCategory, setPageCategory] = useState('Software & Technology');
  const [pageBio, setPageBio] = useState('');
  const [pageWebsite, setPageWebsite] = useState('');
  const [pageAvatar, setPageAvatar] = useState('https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200');
  const [creatingPage, setCreatingPage] = useState(false);

  // Ad campaign creation modal
  const [showCreateAdModal, setShowCreateAdModal] = useState(false);
  const [adHeadline, setAdHeadline] = useState('');
  const [adText, setAdText] = useState('');
  const [adDestination, setAdDestination] = useState('https://facelook.app');
  const [adMediaUrl, setAdMediaUrl] = useState('https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800');
  const [adCta, setAdCta] = useState<'Learn More' | 'Shop Now' | 'Sign Up' | 'Contact Us' | 'Install App'>('Learn More');
  const [adBudget, setAdBudget] = useState('100');
  const [adAudience, setAdAudience] = useState('Global Audience, Tech & Social Enthusiasts (Ages 18-50)');
  const [creatingAd, setCreatingAd] = useState(false);

  useEffect(() => {
    seedInitialPagesAndAdsIfEmpty();
    const unsubPages = subscribePages(setPages);
    const unsubAds = subscribeAdCampaigns(setAds);
    return () => {
      unsubPages();
      unsubAds();
    };
  }, []);

  const handleCreatePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !pageName.trim()) return;

    setCreatingPage(true);
    try {
      await createBusinessPage({
        name: pageName.trim(),
        category: pageCategory,
        bio: pageBio.trim() || 'Official FaceLook Business Page.',
        website: pageWebsite.trim() || undefined,
        avatarUrl: pageAvatar,
        coverUrl: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=800',
        ownerId: currentUser.uid,
        ownerName: profile?.name || currentUser.displayName || 'Page Admin'
      });
      setShowCreatePageModal(false);
      setPageName('');
      setPageBio('');
      setPageWebsite('');
    } catch (err) {
      console.error('Create page error:', err);
    } finally {
      setCreatingPage(false);
    }
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !adHeadline.trim() || !adText.trim()) return;

    setCreatingAd(true);
    try {
      await createAdCampaign({
        advertiserId: currentUser.uid,
        advertiserName: profile?.name || currentUser.displayName || 'Advertiser',
        headline: adHeadline.trim(),
        primaryText: adText.trim(),
        mediaUrl: adMediaUrl,
        mediaType: 'image',
        destinationUrl: adDestination.trim(),
        ctaButton: adCta,
        targetAudience: adAudience,
        budget: parseFloat(adBudget) || 100,
        status: 'active'
      });
      setShowCreateAdModal(false);
      setAdHeadline('');
      setAdText('');
    } catch (err) {
      console.error('Create ad campaign error:', err);
    } finally {
      setCreatingAd(false);
    }
  };

  const handleToggleFollowPage = async (page: BusinessPage) => {
    if (!currentUser) return;
    const isFollowing = page.followerIds?.includes(currentUser.uid);
    try {
      await togglePageFollow(page.id, currentUser.uid, !isFollowing);
    } catch (err) {
      console.error('Follow page error:', err);
    }
  };

  return (
    <div className="max-w-5xl mx-auto w-full p-3 sm:p-6 space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-[#242526] p-4 sm:p-6 rounded-2xl shadow-xs border border-gray-200 dark:border-[#393a3b] flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-gray-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-[#1877f2]" />
            Business Pages & Ads Manager
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
            Grow your company presence, engage customers, and run targeted ad campaigns across FaceLook.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'pages' ? (
            <button
              onClick={() => setShowCreatePageModal(true)}
              className="bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Create Page</span>
            </button>
          ) : (
            <button
              onClick={() => setShowCreateAdModal(true)}
              className="bg-purple-600 hover:bg-purple-700 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Launch Campaign</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-[#393a3b] gap-6 text-sm font-bold">
        <button
          onClick={() => setActiveTab('pages')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'pages'
              ? 'border-[#1877f2] text-[#1877f2]'
              : 'border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Business & Brand Pages ({pages.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('ads')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'ads'
              ? 'border-purple-600 text-purple-600 dark:text-purple-400'
              : 'border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>Ads Manager & Campaigns ({ads.length})</span>
        </button>
      </div>

      {/* Pages Tab Content */}
      {activeTab === 'pages' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pages.map((p) => {
            const isFollowing = Boolean(currentUser && p.followerIds?.includes(currentUser.uid));
            return (
              <div
                key={p.id}
                className="bg-white dark:bg-[#242526] rounded-2xl border border-gray-200 dark:border-[#393a3b] p-5 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div className="flex items-start gap-3.5">
                  <img
                    src={p.avatarUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200'}
                    alt={p.name}
                    className="w-14 h-14 rounded-2xl object-cover border border-gray-200 dark:border-gray-700 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-black text-sm text-gray-900 dark:text-white truncate">
                        {p.name}
                      </h3>
                      {p.verifiedBadge && (
                        <span title="Verified Business">
                          <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 block mt-0.5">
                      {p.category}
                    </span>
                    <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-2 mt-1.5">
                      {p.bio}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-100 dark:border-[#393a3b] flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-500">
                    <strong className="text-gray-900 dark:text-white">{p.followersCount.toLocaleString()}</strong> followers
                  </span>

                  <button
                    onClick={() => handleToggleFollowPage(p)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      isFollowing 
                        ? 'bg-gray-100 dark:bg-[#3a3b3c] text-gray-700 dark:text-gray-200' 
                        : 'bg-[#1877f2] hover:bg-[#166fe5] text-white'
                    }`}
                  >
                    {isFollowing ? 'Following Page' : 'Follow Page'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Ads Manager Tab Content */}
      {activeTab === 'ads' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white dark:bg-[#242526] p-4 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/40 text-purple-600 flex items-center justify-center">
                <Eye className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">Total Impressions</span>
                <span className="text-lg font-black text-gray-900 dark:text-white">
                  {ads.reduce((acc, a) => acc + (a.impressions || 0), 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-[#242526] p-4 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/40 text-[#1877f2] flex items-center justify-center">
                <MousePointerClick className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">Total Clicks</span>
                <span className="text-lg font-black text-gray-900 dark:text-white">
                  {ads.reduce((acc, a) => acc + (a.clicks || 0), 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-[#242526] p-4 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                <DollarSign className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider block">Total Ad Spend</span>
                <span className="text-lg font-black text-gray-900 dark:text-white">
                  ${ads.reduce((acc, a) => acc + (a.spent || 0), 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Campaigns List */}
          <div className="space-y-3">
            <h3 className="font-bold text-sm text-gray-900 dark:text-white">Active Ad Campaigns</h3>
            {ads.map((ad) => (
              <div
                key={ad.id}
                className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <img src={ad.mediaUrl} alt={ad.headline} className="w-16 h-16 rounded-xl object-cover shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="bg-purple-100 dark:bg-purple-950/40 text-purple-600 text-[10px] font-black uppercase px-2 py-0.5 rounded-md">
                        {ad.status}
                      </span>
                      <h4 className="font-black text-sm text-gray-900 dark:text-white">{ad.headline}</h4>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-1 mt-1">{ad.primaryText}</p>
                    <span className="text-[11px] text-gray-400 mt-1 block">Target: {ad.targetAudience}</span>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs font-semibold shrink-0">
                  <div className="text-right">
                    <span className="block text-gray-500 text-[10px]">Budget & Spend</span>
                    <span className="font-bold text-gray-900 dark:text-white">${ad.spent} / ${ad.budget}</span>
                  </div>
                  <div className="text-right">
                    <span className="block text-gray-500 text-[10px]">Results</span>
                    <span className="font-bold text-blue-600">{ad.clicks} clicks</span>
                  </div>
                  <a
                    href={ad.destinationUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => recordAdClick(ad.id)}
                    className="bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <span>{ad.ctaButton}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create Page Modal */}
      {showCreatePageModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-4 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between">
              <h3 className="font-bold text-gray-900 dark:text-white text-base flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#1877f2]" />
                Create Business or Brand Page
              </h3>
              <button onClick={() => setShowCreatePageModal(false)} className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePage} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Page Name
                </label>
                <input
                  type="text"
                  required
                  value={pageName}
                  onChange={(e) => setPageName(e.target.value)}
                  placeholder="e.g., TechFlow Cloud Solutions"
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Category
                </label>
                <select
                  value={pageCategory}
                  onChange={(e) => setPageCategory(e.target.value)}
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                >
                  <option value="Software & Technology">Software & Technology</option>
                  <option value="Media & Entertainment">Media & Entertainment</option>
                  <option value="Retail & E-commerce">Retail & E-commerce</option>
                  <option value="Education & Coaching">Education & Coaching</option>
                  <option value="Health & Wellness">Health & Wellness</option>
                  <option value="Community & Non-profit">Community & Non-profit</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Bio & Business Description
                </label>
                <textarea
                  rows={3}
                  value={pageBio}
                  onChange={(e) => setPageBio(e.target.value)}
                  placeholder="Tell customers what your company or brand does..."
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Website URL
                </label>
                <input
                  type="url"
                  value={pageWebsite}
                  onChange={(e) => setPageWebsite(e.target.value)}
                  placeholder="https://yourcompany.com"
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <button
                type="submit"
                disabled={creatingPage}
                className="w-full py-3 bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-50"
              >
                {creatingPage ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Launch Business Page</span>}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create Ad Modal */}
      {showCreateAdModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-4 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between">
              <h3 className="font-bold text-gray-900 dark:text-white text-base flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-purple-600" />
                Create FaceLook Sponsored Ad Campaign
              </h3>
              <button onClick={() => setShowCreateAdModal(false)} className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAd} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Campaign Headline
                </label>
                <input
                  type="text"
                  required
                  value={adHeadline}
                  onChange={(e) => setAdHeadline(e.target.value)}
                  placeholder="e.g., Transform Your Workflow with AI Studio"
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Primary Ad Copy
                </label>
                <textarea
                  rows={2}
                  required
                  value={adText}
                  onChange={(e) => setAdText(e.target.value)}
                  placeholder="Engaging pitch explaining the offer to social feed viewers..."
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Call-to-Action (CTA)
                  </label>
                  <select
                    value={adCta}
                    onChange={(e: any) => setAdCta(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                  >
                    <option value="Learn More">Learn More</option>
                    <option value="Shop Now">Shop Now</option>
                    <option value="Sign Up">Sign Up</option>
                    <option value="Contact Us">Contact Us</option>
                    <option value="Install App">Install App</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                    Budget ($ USD)
                  </label>
                  <input
                    type="number"
                    min="10"
                    value={adBudget}
                    onChange={(e) => setAdBudget(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Destination URL
                </label>
                <input
                  type="url"
                  required
                  value={adDestination}
                  onChange={(e) => setAdDestination(e.target.value)}
                  placeholder="https://..."
                  className="w-full p-2.5 bg-gray-50 dark:bg-[#18191a] border border-gray-300 dark:border-gray-700 rounded-xl"
                />
              </div>

              <button
                type="submit"
                disabled={creatingAd}
                className="w-full py-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-50"
              >
                {creatingAd ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Deploy Sponsored Ad Campaign</span>}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
