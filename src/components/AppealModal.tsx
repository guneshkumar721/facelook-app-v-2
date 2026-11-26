import React, { useState } from 'react';
import { 
  X, 
  Send, 
  CheckCircle2, 
  AlertTriangle, 
  Scale, 
  FileText,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { submitAppeal } from '../services/moderationService';
import { ModerationRecord } from '../types';

interface AppealModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: ModerationRecord | null;
  onAppealSubmitted?: () => void;
}

export const AppealModal: React.FC<AppealModalProps> = ({
  isOpen,
  onClose,
  record,
  onAppealSubmitted
}) => {
  const { currentUser } = useAuth();
  const [reason, setReason] = useState('decision_mistake');
  const [explanation, setExplanation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen || !record) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (!explanation.trim()) {
      setError('Please provide an explanation for your appeal.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await submitAppeal({
        userId: currentUser.uid,
        recordId: record.id,
        reason,
        explanation
      });

      setSubmitted(true);
      if (onAppealSubmitted) onAppealSubmitted();
    } catch (err: any) {
      console.error('[AppealModal] Submit error:', err);
      setError(err?.message || 'Failed to submit appeal. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setSubmitted(false);
    setExplanation('');
    setReason('decision_mistake');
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
        <div className="px-5 py-4 border-b border-gray-100 dark:border-[#393a3b] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#1877f2] font-bold text-base sm:text-lg">
            <Scale className="w-5 h-5 shrink-0" />
            <span>Appeal Moderation Decision</span>
          </div>
          <button 
            onClick={handleClose} 
            className="p-1 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#3a3b3c] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {submitted ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                Appeal Submitted Successfully
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-300 max-w-sm mx-auto leading-relaxed">
                Your appeal has been received by the safety review board. Status updates are available in your Account Status tab in real time.
              </p>
              <div className="pt-3">
                <button
                  onClick={handleClose}
                  className="px-5 py-2 bg-[#1877f2] hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Record Summary */}
              <div className="p-3.5 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl border border-gray-100 dark:border-[#393a3b] text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-gray-900 dark:text-white">
                    Action: {record.actionTaken || 'Enforcement Decision'}
                  </span>
                  <span className="text-[10px] bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 font-bold px-1.5 py-0.5 rounded-sm">
                    {record.policyCategory || 'Standard Policy'}
                  </span>
                </div>
                {record.violationReason && (
                  <p className="text-gray-600 dark:text-gray-300">
                    <span className="font-semibold">Reason:</span> {record.violationReason}
                  </p>
                )}
                {record.affectedContentSnippet && (
                  <p className="text-gray-500 italic line-clamp-2">
                    Affected content: "{record.affectedContentSnippet}"
                  </p>
                )}
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 mb-1.5">
                  Basis for Appeal
                </label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-200 dark:border-[#393a3b] bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
                >
                  <option value="decision_mistake">I believe this decision was a mistake</option>
                  <option value="context_misunderstood">The context of my post/reel was misunderstood</option>
                  <option value="fair_use_licensed">I have authorization or licensed rights to this content</option>
                  <option value="account_compromised">My account was accessed without my authorization</option>
                  <option value="other">Other reason</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 mb-1">
                  Explain why this decision should be reconsidered
                </label>
                <textarea
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Provide details, context, or links showing that this content complies with Community Standards..."
                  className="w-full text-xs p-3 rounded-xl border border-gray-200 dark:border-[#393a3b] bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2] resize-none h-28"
                  maxLength={1500}
                  required
                />
              </div>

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
                  className="px-5 py-2 bg-[#1877f2] hover:bg-blue-600 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  {submitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit Appeal</span>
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
