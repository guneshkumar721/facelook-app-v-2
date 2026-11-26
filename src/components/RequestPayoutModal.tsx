import React, { useState } from 'react';
import { X, DollarSign, AlertCircle, Building2, Smartphone, Globe } from 'lucide-react';
import { PayoutMethod } from '../types';
import { requestPayout } from '../services/monetizationService';

interface RequestPayoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  currentBalance: number;
  minimumThreshold: number;
  currency?: 'USD' | 'PKR';
  payoutMethod: PayoutMethod | null;
  onRequestedSuccess: () => void;
}

export const RequestPayoutModal: React.FC<RequestPayoutModalProps> = ({
  isOpen,
  onClose,
  userId,
  currentBalance,
  minimumThreshold,
  currency = 'USD',
  payoutMethod,
  onRequestedSuccess
}) => {
  const isPKR = currency === 'PKR' || payoutMethod?.currency === 'PKR';
  const effectiveThreshold = isPKR ? 7000 : minimumThreshold || 25;
  const [amount, setAmount] = useState<string>(
    currentBalance >= effectiveThreshold ? currentBalance.toFixed(2) : effectiveThreshold.toString()
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const parsedAmount = parseFloat(amount) || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutMethod) {
      setError('Please configure a payout method first.');
      return;
    }
    if (parsedAmount <= 0) {
      setError('Please enter a valid payout amount.');
      return;
    }
    if (parsedAmount < effectiveThreshold) {
      setError(`Minimum payout amount is ${isPKR ? 'PKR 7,000' : `$${effectiveThreshold.toFixed(2)} USD`}.`);
      return;
    }
    if (parsedAmount > currentBalance) {
      setError(`Requested amount exceeds available withdrawable balance (${isPKR ? 'PKR' : '$'} ${currentBalance.toFixed(2)}).`);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const destinationSummary = 
        payoutMethod.type === 'bank_transfer'
          ? `${payoutMethod.bankName || 'Bank'}: ${payoutMethod.iban || payoutMethod.accountEmailOrNumber}`
          : payoutMethod.type === 'jazzcash' || payoutMethod.type === 'easypaisa'
          ? `${payoutMethod.type.toUpperCase()}: ${payoutMethod.mobileWalletNumber || payoutMethod.accountEmailOrNumber}`
          : `${payoutMethod.type.toUpperCase()}: ${payoutMethod.accountEmailOrNumber}`;

      await requestPayout({
        userId,
        amount: parsedAmount,
        destinationSummary,
        payoutMethodType: payoutMethod.type,
        currency: isPKR ? 'PKR' : 'USD'
      });
      onRequestedSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to request payout.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      <div 
        className="bg-white dark:bg-[#242526] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between bg-gray-50/70 dark:bg-[#1e1f20]">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Request Earnings Withdrawal
              </h2>
              <p className="text-[11px] text-gray-500">
                Withdrawable balance reconciliation
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-gray-200 dark:hover:bg-[#3a3b3c] text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="p-3 bg-gray-50 dark:bg-[#1e1f20] rounded-xl border border-gray-200 dark:border-[#393a3b] space-y-1">
            <div className="text-xs text-gray-500 dark:text-gray-400">Available Withdrawable Balance</div>
            <div className="text-2xl font-black text-gray-900 dark:text-white">
              {isPKR ? 'PKR ' : '$'}{currentBalance.toFixed(2)} {isPKR ? '' : 'USD'}
            </div>
            <div className="text-[11px] text-gray-400">
              Minimum payout threshold: {isPKR ? 'PKR 7,000' : `$${effectiveThreshold.toFixed(2)} USD`}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
              Withdrawal Amount ({isPKR ? 'PKR' : 'USD'})
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">
                {isPKR ? 'Rs.' : '$'}
              </span>
              <input
                type="number"
                step="0.01"
                min={effectiveThreshold}
                max={currentBalance}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full pl-10 pr-3 py-2 text-sm font-bold rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
              />
            </div>
          </div>

          {payoutMethod ? (
            <div className="p-3 rounded-xl border border-gray-200 dark:border-[#393a3b] text-xs space-y-1">
              <span className="text-gray-500">Destination Account:</span>
              <div className="font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                {payoutMethod.type === 'bank_transfer' ? <Building2 className="w-4 h-4 text-emerald-600" /> :
                 payoutMethod.type === 'jazzcash' || payoutMethod.type === 'easypaisa' ? <Smartphone className="w-4 h-4 text-red-500" /> :
                 <Globe className="w-4 h-4 text-blue-500" />}
                <span>{payoutMethod.beneficiaryName} &bull; {payoutMethod.type.toUpperCase()}</span>
              </div>
              <div className="text-[11px] text-gray-400">
                {payoutMethod.bankName ? `${payoutMethod.bankName} - ` : ''}
                {payoutMethod.iban || payoutMethod.mobileWalletNumber || payoutMethod.accountEmailOrNumber}
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-300">
              No payout method connected yet. Please configure a payout method first.
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100 dark:border-[#393a3b]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#3a3b3c] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !payoutMethod || currentBalance < effectiveThreshold}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
            >
              {submitting ? 'Requesting...' : 'Confirm Withdrawal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
