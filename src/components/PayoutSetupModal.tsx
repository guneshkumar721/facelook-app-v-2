import React, { useState } from 'react';
import { X, CreditCard, Building2, AlertCircle, ShieldCheck, Smartphone, Globe } from 'lucide-react';
import { PayoutMethod, PayoutMethodType } from '../types';
import { savePayoutMethod } from '../services/monetizationService';

interface PayoutSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  initialMethod?: PayoutMethod | null;
  onSavedSuccess: () => void;
}

export const PayoutSetupModal: React.FC<PayoutSetupModalProps> = ({
  isOpen,
  onClose,
  userId,
  initialMethod,
  onSavedSuccess
}) => {
  const [selectedType, setSelectedType] = useState<PayoutMethodType>(initialMethod?.type || 'bank_transfer');
  const [beneficiaryName, setBeneficiaryName] = useState(initialMethod?.beneficiaryName || '');
  const [accountEmailOrNumber, setAccountEmailOrNumber] = useState(initialMethod?.accountEmailOrNumber || '');
  const [bankName, setBankName] = useState(initialMethod?.bankName || 'Meezan Bank');
  const [iban, setIban] = useState(initialMethod?.iban || '');
  const [mobileWalletNumber, setMobileWalletNumber] = useState(initialMethod?.mobileWalletNumber || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!beneficiaryName.trim()) {
      setError('Please provide the account beneficiary name as on CNIC/Passport.');
      return;
    }

    if (selectedType === 'bank_transfer') {
      if (!iban.trim() && !accountEmailOrNumber.trim()) {
        setError('Please provide your 24-character Bank IBAN (e.g. PK36MEZN0001...) or Account Number.');
        return;
      }
    } else if (selectedType === 'jazzcash' || selectedType === 'easypaisa') {
      if (!mobileWalletNumber.trim()) {
        setError(`Please provide your registered ${selectedType === 'jazzcash' ? 'JazzCash' : 'Easypaisa'} mobile number (e.g. 0300-1234567).`);
        return;
      }
    } else if (selectedType === 'payoneer' || selectedType === 'paypal') {
      if (!accountEmailOrNumber.trim()) {
        setError(`Please provide your ${selectedType === 'payoneer' ? 'Payoneer' : 'PayPal'} account email address.`);
        return;
      }
    }

    setSaving(true);
    setError(null);

    const isPKR = selectedType === 'jazzcash' || selectedType === 'easypaisa' || selectedType === 'bank_transfer';
    const primaryAccount = 
      selectedType === 'bank_transfer' ? (iban.trim() || accountEmailOrNumber.trim()) :
      selectedType === 'jazzcash' || selectedType === 'easypaisa' ? mobileWalletNumber.trim() :
      accountEmailOrNumber.trim();

    try {
      await savePayoutMethod(userId, {
        type: selectedType,
        beneficiaryName: beneficiaryName.trim(),
        accountEmailOrNumber: primaryAccount,
        bankName: selectedType === 'bank_transfer' ? bankName.trim() : undefined,
        iban: selectedType === 'bank_transfer' ? iban.trim() : undefined,
        mobileWalletNumber: selectedType === 'jazzcash' || selectedType === 'easypaisa' ? mobileWalletNumber.trim() : undefined,
        currency: isPKR ? 'PKR' : 'USD'
      });
      onSavedSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save payout configuration.');
    } finally {
      setSaving(false);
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
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                Creator Payout Gateway Setup
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Direct bank transfer (1Link Raast / IBAN), JazzCash, Payoneer & global options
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Payment Gateway Grid Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center justify-between">
              <span>Select Disbursement Method</span>
              <span className="text-[10px] text-gray-400 font-normal">Supports Pakistan & Global</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {/* Direct Bank Transfer */}
              <button
                type="button"
                onClick={() => setSelectedType('bank_transfer')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                  selectedType === 'bank_transfer'
                    ? 'border-[#1877f2] bg-blue-50/60 dark:bg-blue-950/40 text-[#1877f2] font-bold shadow-xs'
                    : 'border-gray-200 dark:border-[#393a3b] hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/50 text-gray-700 dark:text-gray-300'
                }`}
              >
                <Building2 className="w-5 h-5 text-emerald-600" />
                <span className="text-xs font-semibold">1Link / Bank (IBAN)</span>
                <span className="text-[10px] text-gray-400">PKR &bull; Direct Raast</span>
              </button>

              {/* JazzCash */}
              <button
                type="button"
                onClick={() => setSelectedType('jazzcash')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                  selectedType === 'jazzcash'
                    ? 'border-[#1877f2] bg-blue-50/60 dark:bg-blue-950/40 text-[#1877f2] font-bold shadow-xs'
                    : 'border-gray-200 dark:border-[#393a3b] hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/50 text-gray-700 dark:text-gray-300'
                }`}
              >
                <Smartphone className="w-5 h-5 text-red-600" />
                <span className="text-xs font-semibold">JazzCash</span>
                <span className="text-[10px] text-gray-400">PKR &bull; Mobile Wallet</span>
              </button>

              {/* Easypaisa */}
              <button
                type="button"
                onClick={() => setSelectedType('easypaisa')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                  selectedType === 'easypaisa'
                    ? 'border-[#1877f2] bg-blue-50/60 dark:bg-blue-950/40 text-[#1877f2] font-bold shadow-xs'
                    : 'border-gray-200 dark:border-[#393a3b] hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/50 text-gray-700 dark:text-gray-300'
                }`}
              >
                <Smartphone className="w-5 h-5 text-emerald-500" />
                <span className="text-xs font-semibold">Easypaisa</span>
                <span className="text-[10px] text-gray-400">PKR &bull; Mobile Wallet</span>
              </button>

              {/* Payoneer */}
              <button
                type="button"
                onClick={() => setSelectedType('payoneer')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                  selectedType === 'payoneer'
                    ? 'border-[#1877f2] bg-blue-50/60 dark:bg-blue-950/40 text-[#1877f2] font-bold shadow-xs'
                    : 'border-gray-200 dark:border-[#393a3b] hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/50 text-gray-700 dark:text-gray-300'
                }`}
              >
                <Globe className="w-5 h-5 text-orange-500" />
                <span className="text-xs font-semibold">Payoneer</span>
                <span className="text-[10px] text-gray-400">USD &bull; Global / JazzCash</span>
              </button>

              {/* PayPal */}
              <button
                type="button"
                onClick={() => setSelectedType('paypal')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                  selectedType === 'paypal'
                    ? 'border-[#1877f2] bg-blue-50/60 dark:bg-blue-950/40 text-[#1877f2] font-bold shadow-xs'
                    : 'border-gray-200 dark:border-[#393a3b] hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/50 text-gray-700 dark:text-gray-300'
                }`}
              >
                <CreditCard className="w-5 h-5 text-blue-600" />
                <span className="text-xs font-semibold">PayPal</span>
                <span className="text-[10px] text-gray-400">USD &bull; Global</span>
              </button>

              {/* Stripe */}
              <button
                type="button"
                onClick={() => setSelectedType('stripe')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                  selectedType === 'stripe'
                    ? 'border-[#1877f2] bg-blue-50/60 dark:bg-blue-950/40 text-[#1877f2] font-bold shadow-xs'
                    : 'border-gray-200 dark:border-[#393a3b] hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/50 text-gray-700 dark:text-gray-300'
                }`}
              >
                <CreditCard className="w-5 h-5 text-indigo-600" />
                <span className="text-xs font-semibold">Stripe / Card</span>
                <span className="text-[10px] text-gray-400">USD &bull; Connect</span>
              </button>
            </div>
          </div>

          {/* Account Beneficiary Full Name */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
              Account Beneficiary Full Legal Name (as on CNIC / ID)
            </label>
            <input
              type="text"
              required
              value={beneficiaryName}
              onChange={(e) => setBeneficiaryName(e.target.value)}
              placeholder="e.g. Muhammad Ali Khan"
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
            />
          </div>

          {/* Direct Bank Fields */}
          {selectedType === 'bank_transfer' && (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                  Bank Name (Pakistan or International)
                </label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
                >
                  <option value="Meezan Bank">Meezan Bank Limited</option>
                  <option value="Habib Bank Limited (HBL)">Habib Bank Limited (HBL)</option>
                  <option value="United Bank Limited (UBL)">United Bank Limited (UBL)</option>
                  <option value="MCB Bank">MCB Bank Limited</option>
                  <option value="Bank Alfalah">Bank Alfalah</option>
                  <option value="Allied Bank (ABL)">Allied Bank Limited</option>
                  <option value="Faysal Bank">Faysal Bank</option>
                  <option value="Askari Bank">Askari Bank</option>
                  <option value="Standard Chartered Pakistan">Standard Chartered Pakistan</option>
                  <option value="National Bank of Pakistan (NBP)">National Bank of Pakistan (NBP)</option>
                  <option value="Other Bank">Other Bank / International</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                  Pakistani IBAN (24 Characters starting with PK)
                </label>
                <input
                  type="text"
                  required
                  value={iban}
                  onChange={(e) => setIban(e.target.value.toUpperCase())}
                  placeholder="PK36MEZN0001020304050607"
                  className="w-full px-3 py-2 font-mono text-xs sm:text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
                />
                <span className="text-[10px] text-gray-400">
                  Transfers are settled directly via 1Link Raast / PRISM clearing network into PKR.
                </span>
              </div>
            </div>
          )}

          {/* JazzCash or Easypaisa */}
          {(selectedType === 'jazzcash' || selectedType === 'easypaisa') && (
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                Registered {selectedType === 'jazzcash' ? 'JazzCash' : 'Easypaisa'} Mobile Number
              </label>
              <input
                type="tel"
                required
                value={mobileWalletNumber}
                onChange={(e) => setMobileWalletNumber(e.target.value)}
                placeholder="03001234567 or 03451234567"
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
              />
              <span className="text-[10px] text-gray-400">
                Disbursements are credited directly to your mobile wallet balance in PKR.
              </span>
            </div>
          )}

          {/* Payoneer */}
          {selectedType === 'payoneer' && (
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                Payoneer Registered Email Address
              </label>
              <input
                type="email"
                required
                value={accountEmailOrNumber}
                onChange={(e) => setAccountEmailOrNumber(e.target.value)}
                placeholder="creator@payoneer.com"
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
              />
              <span className="text-[10px] text-gray-400">
                Payoneer allows receiving USD earnings and withdrawing directly to Pakistani bank accounts or JazzCash wallet.
              </span>
            </div>
          )}

          {/* PayPal */}
          {selectedType === 'paypal' && (
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                PayPal Account Email Address
              </label>
              <input
                type="email"
                required
                value={accountEmailOrNumber}
                onChange={(e) => setAccountEmailOrNumber(e.target.value)}
                placeholder="creator.payouts@example.com"
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
              />
            </div>
          )}

          {/* Stripe */}
          {selectedType === 'stripe' && (
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                Stripe Connected Account ID or Email
              </label>
              <input
                type="text"
                required
                value={accountEmailOrNumber}
                onChange={(e) => setAccountEmailOrNumber(e.target.value)}
                placeholder="acct_12345... or email@stripe.com"
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
              />
            </div>
          )}

          {/* Security Guarantee */}
          <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-100 dark:border-blue-900/40 flex items-start gap-2 text-xs text-blue-800 dark:text-blue-300">
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <span>
              Your payout details are securely masked and stored in Firestore according to strict security rules. FaceLook never stores card CVVs or plain PIN codes.
            </span>
          </div>

          {/* Footer Actions */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100 dark:border-[#393a3b]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#3a3b3c] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
            >
              {saving ? 'Saving...' : 'Save Payout Gateway'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
