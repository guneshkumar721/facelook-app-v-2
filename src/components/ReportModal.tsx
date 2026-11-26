import React, { useState } from 'react';
import { 
  X, 
  AlertTriangle, 
  ShieldAlert, 
  CheckCircle2, 
  UserX, 
  Send,
  Lock,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { submitReport, blockUser } from '../services/moderationService';
import { ReportCategory } from '../types';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: 'user' | 'post' | 'reel';
  targetId: string;
  targetAuthorId?: string;
  targetAuthorName?: string;
  targetContentPreview?: string;
  onBlockedSuccess?: () => void;
  onOpenCommunityStandards?: () => void;
}

const REPORT_REASONS: { category: ReportCategory; title: string; desc: string }[] = [
  {
    category: 'spam',
    title: 'Spam or Fake Engagement',
    desc: 'Automated posts, repetitive links, deceptive hashtags, or engagement manipulation'
  },
  {
    category: 'scam_fraud',
    title: 'Scam, Fraud or Financial Harm',
    desc: 'Phishing links, deceptive investment schemes, fraudulent items, or identity theft'
  },
  {
    category: 'harassment_hate',
    title: 'Harassment or Hate Speech',
    desc: 'Targeted hostility, threats, bullying, slurs, or degradation based on protected traits'
  },
  {
    category: 'impersonation',
    title: 'Impersonation or Identity Fraud',
    desc: 'Pretending to be someone else, fake profile credentials, or copying another member'
  },
  {
    category: 'copyright',
    title: 'Copyright or IP Infringement',
    desc: 'Unauthorized distribution of copyrighted video, music, photography, or trademark'
  },
  {
    category: 'harmful_violence',
    title: 'Harmful, Violent or Graphic Content',
    desc: 'Dangerous activities, physical violence, dangerous substances, or graphic harm'
  },
  {
    category: 'other',
    title: 'Other Policy Violation',
    desc: 'Breach of FACELOOK Community Standards not covered in categories above'
  }
];

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetAuthorId,
  targetAuthorName,
  targetContentPreview,
  onBlockedSuccess,
  onOpenCommunityStandards
}) => {
  const { currentUser, profile } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory>('spam');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setError('You must be signed in to submit a report.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await submitReport({
        reporterId: currentUser.uid,
        reporterName: profile?.name || currentUser.displayName || undefined,
        targetType,
        targetId,
        targetAuthorId,
        targetAuthorName,
        targetContentPreview,
        category: selectedCategory,
        details
      });

      if (alsoBlock && targetAuthorId && targetAuthorId !== currentUser.uid) {
        try {
          await blockUser(currentUser.uid, {
            id: targetAuthorId,
            name: targetAuthorName || 'User',
            avatarUrl: undefined
          });
          if (onBlockedSuccess) onBlockedSuccess();
        } catch (blockErr) {
          console.warn('[ReportModal] Optional block error:', blockErr);
        }
      }

      setSubmitted(true);
    } catch (err: any) {
      console.error('[ReportModal] Submit failed:', err);
      setError(err?.message || 'Failed to submit report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setSubmitted(false);
    setDetails('');
    setSelectedCategory('spam');
    setAlsoBlock(false);
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-gray-100 dark:border-[#393a3b] flex items-center justify-between">
          <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-base sm:text-lg">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <span>Report {targetType === 'user' ? 'Profile' : targetType === 'reel' ? 'Reel' : 'Post'}</span>
          </div>
          <button 
            onClick={handleClose} 
            className="p-1 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {submitted ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                Thank you for reporting
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-300 max-w-sm mx-auto leading-relaxed">
                Your report has been securely saved in our moderation system. Our safety team evaluates reports against our Community Standards.
                {alsoBlock && ' We have also blocked this user for you.'}
              </p>
              <div className="pt-3">
                <button
                  onClick={handleClose}
                  className="px-5 py-2 bg-[#1877f2] hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Target Preview Box */}
              {(targetAuthorName || targetContentPreview) && (
                <div className="p-3 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl border border-gray-100 dark:border-[#393a3b] text-xs space-y-1">
                  <div className="font-semibold text-gray-800 dark:text-gray-200 flex items-center justify-between">
                    <span>Target: {targetType.toUpperCase()}</span>
                    {targetAuthorName && <span className="text-gray-500">By {targetAuthorName}</span>}
                  </div>
                  {targetContentPreview && (
                    <p className="text-gray-600 dark:text-gray-400 italic line-clamp-2">
                      "{targetContentPreview}"
                    </p>
                  )}
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 mb-2">
                  Why are you reporting this {targetType}?
                </label>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {REPORT_REASONS.map((r) => (
                    <label 
                      key={r.category}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                        selectedCategory === r.category 
                          ? 'border-[#1877f2] bg-blue-50/60 dark:bg-blue-950/40 text-[#1877f2]' 
                          : 'border-gray-200 dark:border-[#393a3b] hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/40 text-gray-800 dark:text-gray-200'
                      }`}
                    >
                      <input 
                        type="radio" 
                        name="reportCategory" 
                        value={r.category}
                        checked={selectedCategory === r.category}
                        onChange={() => setSelectedCategory(r.category)}
                        className="mt-0.5 accent-[#1877f2]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-gray-900 dark:text-white">
                          {r.title}
                        </div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 leading-snug">
                          {r.desc}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 mb-1">
                  Additional context (Optional)
                </label>
                <textarea
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Provide any additional details to help our moderation team evaluate this issue..."
                  className="w-full text-xs p-3 rounded-xl border border-gray-200 dark:border-[#393a3b] bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2] resize-none h-20"
                  maxLength={1000}
                />
              </div>

              {/* Optional Block Checkbox */}
              {targetAuthorId && targetAuthorId !== currentUser?.uid && (
                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-gray-50 dark:bg-[#3a3b3c]/40 border border-gray-100 dark:border-[#393a3b] text-xs cursor-pointer">
                  <input 
                    type="checkbox"
                    checked={alsoBlock}
                    onChange={(e) => setAlsoBlock(e.target.checked)}
                    className="accent-rose-600 rounded"
                  />
                  <UserX className="w-4 h-4 text-rose-500 shrink-0" />
                  <span className="text-gray-700 dark:text-gray-300 font-medium">
                    Also block {targetAuthorName || 'this user'} from contacting me or seeing my profile
                  </span>
                </label>
              )}

              {/* Community Standards Link */}
              {onOpenCommunityStandards && (
                <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1">
                  <span>Questions about our rules?</span>
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onOpenCommunityStandards();
                    }}
                    className="text-[#1877f2] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>Read Community Standards</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* Submit Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100 dark:border-[#393a3b]">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  {submitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit Report</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
