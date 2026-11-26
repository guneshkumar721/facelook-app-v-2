import React from 'react';
import { X, ShieldCheck, FileText, CheckCircle2, AlertTriangle, DollarSign, Award } from 'lucide-react';

interface MonetizationPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MonetizationPolicyModal: React.FC<MonetizationPolicyModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      <div 
        className="bg-white dark:bg-[#242526] w-full max-w-2xl rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between bg-gray-50/70 dark:bg-[#1e1f20]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1877f2]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                FaceLook Partner Monetization Policies
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Standards and eligibility requirements for creators earning money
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

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 text-xs sm:text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
          {/* Section 1 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white text-sm sm:text-base">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>1. Authentic Creator Presence & Original Content</span>
            </div>
            <p className="pl-6 text-gray-600 dark:text-gray-400">
              Creators must establish an authentic presence on FaceLook. Only original video and post content created or co-created by the account holder is eligible for monetization. Content repurposed from third parties without significant value addition, commentary, or transformative creativity will not qualify for ad revenue.
            </p>
          </div>

          {/* Section 2 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white text-sm sm:text-base">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              <span>2. Strict Community Standards Compliance</span>
            </div>
            <p className="pl-6 text-gray-600 dark:text-gray-400">
              Accounts must maintain Good Standing with zero active policy violations. Misleading information, spam, copyright infringement, artificial engagement (purchased likes or views), harassment, or graphic content will immediately pause monetization and forfeit pending earnings.
            </p>
          </div>

          {/* Section 3 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white text-sm sm:text-base">
              <Award className="w-4 h-4 text-purple-500 shrink-0" />
              <span>3. Established Audience & Activity Thresholds</span>
            </div>
            <ul className="pl-10 list-disc space-y-1 text-gray-600 dark:text-gray-400">
              <li>Minimum 1,000 verified followers or reciprocal connections.</li>
              <li>At least 5 public posts or short video Reels published within the last 30 days.</li>
              <li>Account active for at least 30 continuous calendar days.</li>
              <li>Compliance with local age and legal entity guidelines (18+ years of age).</li>
            </ul>
          </div>

          {/* Section 4 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white text-sm sm:text-base">
              <DollarSign className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>4. Payout Terms & Minimum Balances</span>
            </div>
            <p className="pl-6 text-gray-600 dark:text-gray-400">
              Approved earnings accumulate on a net-30 schedule. Disbursements require an authenticated payout method (PayPal, verified direct bank transfer, or Stripe Connect) and a minimum accumulated balance of $25.00 USD. FaceLook charges no withdrawal fees for standard digital payouts.
            </p>
          </div>

          {/* Section 5 */}
          <div className="p-3.5 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-100 dark:border-blue-900/40 space-y-1">
            <div className="font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Zero-Simulation & Real Earnings Verification</span>
            </div>
            <p className="text-xs text-blue-800/90 dark:text-blue-300">
              FaceLook strictly prohibits fabricated earnings or artificial simulation. Only revenue generated through verified advertising impressions, stars, gifts, or bonuses approved by our ad exchange is credited to creator accounts.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 dark:border-[#393a3b] bg-gray-50/70 dark:bg-[#1e1f20] flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-[#1877f2] hover:bg-blue-600 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-xs"
          >
            I Understand the Policies
          </button>
        </div>
      </div>
    </div>
  );
};
