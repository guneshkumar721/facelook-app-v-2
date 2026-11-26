import React, { useState, useEffect } from 'react';
import { X, Sparkles, AlertCircle, CheckCircle2, ShieldCheck, Lock, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiUrl } from '../lib/api';

interface SendStarsModalProps {
  isOpen: boolean;
  onClose: () => void;
  creatorId: string;
  creatorName: string;
  contentId?: string;
  contentType?: 'post' | 'reel';
  onSuccess?: () => void;
}

const STAR_BUNDLES = [
  { stars: 50, usdPrice: 0.50, pkrPrice: 140, label: '50 Stars' },
  { stars: 100, usdPrice: 1.00, pkrPrice: 280, label: '100 Stars' },
  { stars: 250, usdPrice: 2.50, pkrPrice: 700, label: '250 Stars' },
  { stars: 500, usdPrice: 5.00, pkrPrice: 1400, label: '500 Stars (Popular)' },
  { stars: 1000, usdPrice: 10.00, pkrPrice: 2800, label: '1,000 Stars' }
];

export const SendStarsModal: React.FC<SendStarsModalProps> = ({
  isOpen,
  onClose,
  creatorId,
  creatorName,
  contentId,
  contentType = 'post',
  onSuccess
}) => {
  const { currentUser } = useAuth();
  const [selectedBundle, setSelectedBundle] = useState(STAR_BUNDLES[1]);
  const [currency, setCurrency] = useState<'USD' | 'PKR'>('USD');
  const [message, setMessage] = useState('');
  const [isSandboxMode, setIsSandboxMode] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<any>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Check backend payment gateway config status
  useEffect(() => {
    if (isOpen) {
      fetch(getApiUrl('/api/payments/status'))
        .then(res => res.json())
        .then(data => {
          setGatewayStatus(data);
          // Only enable sandbox mode when live gateways are absent AND server explicitly permits sandbox testing
          setIsSandboxMode(!data.liveGatewaysConfigured && Boolean(data.sandboxModeEnabled));
        })
        .catch(() => {
          setIsSandboxMode(false);
        });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSendStars = async () => {
    if (!currentUser) {
      setError('Please log in to send Stars.');
      return;
    }

    if (currentUser.uid === creatorId) {
      setError('You cannot send Stars to your own account.');
      return;
    }

    setProcessing(true);
    setError(null);
    setSuccess(null);

    const price = currency === 'PKR' ? selectedBundle.pkrPrice : selectedBundle.usdPrice;

    try {
      const idToken = await currentUser.getIdToken();
      const authHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      };

      // 1. Create intent via server
      const starDescription = `Sent ${selectedBundle.stars} Stars${message.trim() ? `: "${message.trim()}"` : ''}`;
      const intentRes = await fetch(getApiUrl('/api/payments/create-intent'), {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          creatorId,
          creatorName,
          amount: price,
          currency,
          type: 'stars_gift',
          description: starDescription,
          senderName: currentUser.displayName || 'Fan',
          targetContentId: contentId,
          targetContentType: contentType,
          metadata: {
            starsCount: selectedBundle.stars,
            message: message.trim(),
            contentType
          }
        })
      });

      const intent = await intentRes.json();
      if (!intentRes.ok || !intent.success) {
        throw new Error(intent.error || 'Failed to create payment session.');
      }

      // 2. Provider checkout (JazzCash for PKR / Stripe for USD)
      const providerEndpoint = currency === 'PKR' ? '/api/payments/jazzcash/checkout' : '/api/payments/stripe/checkout';
      const checkoutRes = await fetch(getApiUrl(providerEndpoint), {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          orderId: intent.orderId,
          creatorId,
          amount: price,
          currency,
          isSandbox: isSandboxMode
        })
      });

      const checkoutData = await checkoutRes.json();
      if (!checkoutRes.ok || !checkoutData.success) {
        throw new Error(checkoutData.error || 'Provider checkout session failed.');
      }

      // Live gateways require real external checkout completion before confirmation
      if (checkoutData.mode === 'live' && checkoutData.requiresGatewayCompletion) {
        if (checkoutData.checkoutUrl) {
          window.location.assign(checkoutData.checkoutUrl);
          return;
        }
        throw new Error(checkoutData.message || 'Complete live gateway checkout and IPN verification before confirming.');
      }

      // 3. Authoritative server-side payment verification & transactional ledger settlement
      const confirmRes = await fetch(getApiUrl('/api/payments/confirm-transaction'), {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          orderId: intent.orderId,
          creatorId,
          creatorName,
          provider: currency === 'PKR' ? 'jazzcash' : 'stripe',
          grossAmount: price,
          currency,
          type: 'stars_gift',
          description: starDescription,
          targetContentId: contentId,
          targetContentType: contentType,
          sessionId: checkoutData.sessionId,
          isSandbox: Boolean(checkoutData.isSandbox ?? isSandboxMode),
          signature: checkoutData.signature || intent.signature,
          expiresAt: checkoutData.expiresAt || intent.expiresAt
        })
      });

      const confirmData = await confirmRes.json();
      if (!confirmRes.ok || !confirmData.confirmed) {
        throw new Error(confirmData.error || 'Server payment verification failed.');
      }

      setSuccess(
        confirmData.isSandbox
          ? `Sandbox test (non-withdrawable): Recorded ${selectedBundle.stars} Stars for ${creatorName} (${price} ${currency} test transaction — no withdrawable balance credited).`
          : `Successfully sent ${selectedBundle.stars} Stars to ${creatorName}! (${price} ${currency})`
      );
      if (onSuccess) onSuccess();
      setTimeout(() => {
        onClose();
      }, 1800);
    } catch (err: any) {
      setError(err?.message || 'Transaction could not be completed.');
    } finally {
      setProcessing(false);
    }
  };

  const currentPrice = currency === 'PKR' ? selectedBundle.pkrPrice : selectedBundle.usdPrice;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      <div 
        className="bg-white dark:bg-[#242526] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500 text-white shadow-xs">
              <Sparkles className="w-5 h-5 fill-white" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Send Stars to {creatorName}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Support the creator with real, verified earnings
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

        {/* Content Body */}
        <div className="p-4 sm:p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {/* Setup Required Banner if live gateway not configured */}
          {gatewayStatus && !gatewayStatus.liveGatewaysConfigured && (
            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <span>Payment Gateway Setup Required</span>
              </div>
              <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                Live card payments require provider credentials in your server environment:
                <br />
                &bull; <strong>Pakistan (JazzCash):</strong> <code className="text-[10px] bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded">JAZZCASH_MERCHANT_ID</code>, <code className="text-[10px] bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded">JAZZCASH_PASSWORD</code>
                <br />
                &bull; <strong>International:</strong> <code className="text-[10px] bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded">STRIPE_SECRET_KEY</code>
              </p>
              <div className="pt-1 flex items-center justify-between text-[11px] text-amber-800 dark:text-amber-300 font-semibold">
                <span>Fee: 5% FaceLook Fee &bull; 95% to Creator</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-[10px] font-bold">
                  {gatewayStatus.sandboxModeEnabled ? 'Sandbox Test Active (Non-Withdrawable)' : 'Live Gateway Required'}
                </span>
              </div>
            </div>
          )}

          {/* Currency Toggle */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300">Select Currency:</span>
            <div className="flex bg-gray-100 dark:bg-[#3a3b3c] p-0.5 rounded-lg text-xs font-bold">
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                  currency === 'USD' ? 'bg-white dark:bg-[#242526] text-[#1877f2] shadow-xs' : 'text-gray-500'
                }`}
              >
                USD ($)
              </button>
              <button
                type="button"
                onClick={() => setCurrency('PKR')}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                  currency === 'PKR' ? 'bg-white dark:bg-[#242526] text-[#1877f2] shadow-xs' : 'text-gray-500'
                }`}
              >
                PKR (Rs.)
              </button>
            </div>
          </div>

          {/* Star Bundles Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
              Choose Stars Amount
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {STAR_BUNDLES.map((bundle) => {
                const isSelected = selectedBundle.stars === bundle.stars;
                const price = currency === 'PKR' ? `PKR ${bundle.pkrPrice}` : `$${bundle.usdPrice.toFixed(2)}`;
                return (
                  <button
                    key={bundle.stars}
                    type="button"
                    onClick={() => setSelectedBundle(bundle)}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                      isSelected
                        ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-bold shadow-xs ring-1 ring-amber-400'
                        : 'border-gray-200 dark:border-[#393a3b] hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/50 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-1 text-amber-500 font-black text-sm">
                      <Sparkles className="w-4 h-4 fill-amber-500" />
                      <span>{bundle.stars}</span>
                    </div>
                    <span className="text-xs font-bold text-gray-900 dark:text-white">
                      {price}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Message */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
              Encouraging Message (Optional)
            </label>
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Keep creating great content!"
              maxLength={120}
              className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
            />
          </div>

          {/* Fee & Distribution Breakdown */}
          <div className="p-3 bg-gray-50 dark:bg-[#1e1f20] rounded-xl border border-gray-200 dark:border-[#393a3b] text-xs space-y-1">
            <div className="flex items-center justify-between text-gray-600 dark:text-gray-400">
              <span>Gross Price:</span>
              <span className="font-bold text-gray-900 dark:text-white">
                {currency === 'PKR' ? `PKR ${currentPrice}` : `$${currentPrice.toFixed(2)}`}
              </span>
            </div>
            <div className="flex items-center justify-between text-gray-500 text-[11px]">
              <span>FaceLook Platform Fee (5%):</span>
              <span>
                {currency === 'PKR' ? `PKR ${(currentPrice * 0.05).toFixed(2)}` : `$${(currentPrice * 0.05).toFixed(2)}`}
              </span>
            </div>
            <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-bold text-xs pt-1 border-t border-gray-200 dark:border-[#393a3b]">
              <span>Verified Creator Revenue (95%):</span>
              <span>
                {currency === 'PKR' ? `PKR ${(currentPrice * 0.95).toFixed(2)}` : `$${(currentPrice * 0.95).toFixed(2)}`}
              </span>
            </div>
          </div>

          {/* Security & Verification note */}
          <div className="p-2.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 flex items-center gap-2 text-[11px] text-blue-700 dark:text-blue-300">
            <ShieldCheck className="w-4 h-4 shrink-0 text-blue-600" />
            <span>Server-side cryptographic HMAC validation ensures ledger integrity.</span>
          </div>

          {/* Action Button */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100 dark:border-[#393a3b]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#3a3b3c] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSendStars}
              disabled={processing}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white transition-colors cursor-pointer disabled:opacity-50 shadow-xs flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4 fill-white" />
              <span>
                {processing ? 'Processing Payment...' : `Send ${selectedBundle.stars} Stars (${currency === 'PKR' ? `PKR ${currentPrice}` : `$${currentPrice.toFixed(2)}`})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
