import React, { useState } from 'react';
import { X, Sparkles, AlertCircle, CheckCircle2, ShieldCheck, DollarSign, Clock, Tag } from 'lucide-react';
import { MonetizationProgramId, CreatorApplication } from '../types';
import { submitCreatorApplication } from '../services/monetizationService';

interface CreatorApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  userName: string;
  userEmail: string;
  creatorAvatar?: string;
  followersCount: number;
  postsCount: number;
  reelsCount: number;
  isEligible: boolean;
  unmetReasons: string[];
  existingApplication?: CreatorApplication | null;
  onSubmittedSuccess: () => void;
}

const CREATOR_CATEGORIES = [
  'Video Creator & Vlogger',
  'Comedy & Entertainment',
  'Gaming & Esports',
  'Education & Tutorials',
  'Technology & Coding',
  'Music & Performing Arts',
  'Lifestyle & Travel',
  'News & Commentary',
  'Fitness & Wellness',
  'Art & Photography',
  'Business & Finance',
  'Other'
];

export const CreatorApplicationModal: React.FC<CreatorApplicationModalProps> = ({
  isOpen,
  onClose,
  userId,
  userName,
  userEmail,
  creatorAvatar,
  followersCount,
  postsCount,
  reelsCount,
  isEligible,
  unmetReasons,
  existingApplication,
  onSubmittedSuccess
}) => {
  const [legalName, setLegalName] = useState(userName || '');
  const [category, setCategory] = useState(existingApplication?.category || 'Video Creator & Vlogger');
  const [country, setCountry] = useState(existingApplication?.country || 'United States');
  const [selectedPrograms, setSelectedPrograms] = useState<MonetizationProgramId[]>(
    existingApplication?.programsRequested || [
      'in_stream_ads',
      'reels_performance',
      'stars_gifts'
    ]
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isPending = existingApplication?.status === 'under_review';

  const toggleProgram = (id: MonetizationProgramId) => {
    if (selectedPrograms.includes(id)) {
      if (selectedPrograms.length > 1) {
        setSelectedPrograms(selectedPrograms.filter(p => p !== id));
      }
    } else {
      setSelectedPrograms([...selectedPrograms, id]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) {
      setError('You already have an application under review. Please wait for an administrator decision.');
      return;
    }
    if (!isEligible) {
      setError('Your account does not currently satisfy all eligibility requirements.');
      return;
    }
    if (!legalName.trim()) {
      setError('Please provide your legal creator or tax name.');
      return;
    }
    if (!category.trim()) {
      setError('Please select a creator category.');
      return;
    }
    if (selectedPrograms.length === 0) {
      setError('Please select at least one monetization program.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await submitCreatorApplication({
        userId,
        userName,
        userEmail,
        creatorAvatar,
        legalName: legalName.trim(),
        category: category.trim(),
        country: country.trim(),
        programsRequested: selectedPrograms,
        followersCount,
        postsCount,
        reelsCount
      });
      onSubmittedSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to submit application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      <div 
        className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between bg-gray-50/70 dark:bg-[#1e1f20]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1877f2]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                Apply for FaceLook Monetization
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Join the Creator Partner Program
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-200 dark:hover:bg-[#3a3b3c] text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Pending Application Status Notice */}
          {isPending && (
            <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#1877f2]" />
                <span>Application Currently Under Review</span>
              </div>
              <p className="text-[11px] leading-relaxed text-blue-800/90 dark:text-blue-300">
                You already submitted an application on {existingApplication?.appliedAt ? new Date(existingApplication.appliedAt).toLocaleDateString() : 'recent date'}. Duplicate submissions are prevented while under review.
              </p>
            </div>
          )}

          {/* Previous Rejection Banner */}
          {existingApplication?.status === 'rejected' && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-900 dark:text-rose-200 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>Previous Application Decision: Rejected</span>
              </div>
              <p className="text-[11px] text-rose-800 dark:text-rose-300">
                <strong>Reviewer Feedback:</strong> {existingApplication.reviewNotes || 'Does not meet program standards.'}
              </p>
              <p className="text-[10px] text-rose-600 dark:text-rose-400">
                You may update your details below and re-submit for review.
              </p>
            </div>
          )}

          {/* Eligibility Requirements Warning */}
          {!isEligible && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-200 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <span>Eligibility Requirements Not Fully Met</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                {unmetReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Legal Name */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
              Legal Creator Name / Entity
            </label>
            <input
              type="text"
              required
              disabled={isPending}
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              placeholder="e.g. Johnathan Doe or Acme Media LLC"
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2] disabled:opacity-60"
            />
            <span className="text-[10px] text-gray-500">
              Must match your legal identification for tax and payout clearance.
            </span>
          </div>

          {/* Creator Category */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#1877f2]" />
              <span>Primary Creator Category</span>
            </label>
            <select
              value={category}
              disabled={isPending}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2] disabled:opacity-60"
            >
              {CREATOR_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <span className="text-[10px] text-gray-500">
              Select the genre that best reflects your regular video and post content.
            </span>
          </div>

          {/* Tax Residence Country */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
              Country of Residence
            </label>
            <select
              value={country}
              disabled={isPending}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2] disabled:opacity-60"
            >
              <option value="United States">United States</option>
              <option value="United Kingdom">United Kingdom</option>
              <option value="Canada">Canada</option>
              <option value="Australia">Australia</option>
              <option value="India">India</option>
              <option value="Germany">Germany</option>
              <option value="France">France</option>
              <option value="Brazil">Brazil</option>
              <option value="Mexico">Mexico</option>
              <option value="Other">Other / International</option>
            </select>
          </div>

          {/* Programs Requested */}
          <div className="space-y-2 pt-1">
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300 block">
              Programs to Activate
            </label>
            <div className="space-y-2">
              <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200 dark:border-[#393a3b] cursor-pointer hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/40">
                <input
                  type="checkbox"
                  disabled={isPending}
                  checked={selectedPrograms.includes('in_stream_ads')}
                  onChange={() => toggleProgram('in_stream_ads')}
                  className="rounded-sm text-[#1877f2] focus:ring-[#1877f2]"
                />
                <div className="text-xs">
                  <div className="font-bold text-gray-900 dark:text-white">In-Stream Video Ads</div>
                  <div className="text-gray-500 text-[11px]">Earn revenue on eligible public videos & clips</div>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200 dark:border-[#393a3b] cursor-pointer hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/40">
                <input
                  type="checkbox"
                  disabled={isPending}
                  checked={selectedPrograms.includes('reels_performance')}
                  onChange={() => toggleProgram('reels_performance')}
                  className="rounded-sm text-[#1877f2] focus:ring-[#1877f2]"
                />
                <div className="text-xs">
                  <div className="font-bold text-gray-900 dark:text-white">Reels Performance Rewards</div>
                  <div className="text-gray-500 text-[11px]">Bonuses based on original short-form views and reach</div>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200 dark:border-[#393a3b] cursor-pointer hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/40">
                <input
                  type="checkbox"
                  disabled={isPending}
                  checked={selectedPrograms.includes('stars_gifts')}
                  onChange={() => toggleProgram('stars_gifts')}
                  className="rounded-sm text-[#1877f2] focus:ring-[#1877f2]"
                />
                <div className="text-xs">
                  <div className="font-bold text-gray-900 dark:text-white">Stars & Digital Gifts</div>
                  <div className="text-gray-500 text-[11px]">Receive direct viewer contributions and gifts</div>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200 dark:border-[#393a3b] cursor-pointer hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/40">
                <input
                  type="checkbox"
                  disabled={isPending}
                  checked={selectedPrograms.includes('fan_subscriptions')}
                  onChange={() => toggleProgram('fan_subscriptions')}
                  className="rounded-sm text-[#1877f2] focus:ring-[#1877f2]"
                />
                <div className="text-xs">
                  <div className="font-bold text-gray-900 dark:text-white">Creator Subscriptions</div>
                  <div className="text-gray-500 text-[11px]">Offer monthly subscriber perks and exclusive badges</div>
                </div>
              </label>
            </div>
          </div>

          {/* Current Real Metrics Summary */}
          <div className="p-3 bg-gray-50 dark:bg-[#1e1f20] rounded-xl border border-gray-200 dark:border-[#393a3b] grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <div className="text-gray-500 text-[10px]">Followers</div>
              <div className="font-bold text-gray-900 dark:text-white">{followersCount}</div>
            </div>
            <div>
              <div className="text-gray-500 text-[10px]">Feed Posts</div>
              <div className="font-bold text-gray-900 dark:text-white">{postsCount}</div>
            </div>
            <div>
              <div className="text-gray-500 text-[10px]">Reels</div>
              <div className="font-bold text-gray-900 dark:text-white">{reelsCount}</div>
            </div>
          </div>

          <p className="text-[11px] text-gray-500 dark:text-gray-400">
            By submitting, you agree to comply with FaceLook Community Standards and Partner Monetization Policies. Reviews generally conclude within 1-3 business days.
          </p>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100 dark:border-[#393a3b]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#3a3b3c] transition-colors cursor-pointer"
            >
              {isPending ? 'Close' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting || !isEligible || isPending}
              className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#1877f2] hover:bg-blue-600 text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
            >
              {submitting ? 'Submitting...' : isPending ? 'Application Pending Review' : 'Submit Application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
