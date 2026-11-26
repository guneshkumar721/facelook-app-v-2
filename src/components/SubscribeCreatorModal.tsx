import React, { useState, useEffect } from 'react';
import { X, Award, Check, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiUrl } from '../lib/api';

interface SubscribeCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  creatorId: string;
  creatorName: string;
  creatorAvatar?: string;
  onSuccess?: () => void;
}

const SUBSCRIPTION_TIERS = [
  {
    id: 'supporter',
    title: 'Supporter Tier',
    usdMonthly: 2.99,
    pkrMonthly: 850,
    perks: ['Exclusive Supporter badge on comments', 'Supporter-only posts & updates', 'Direct reply priority']
  },
  {
    id: 'super_fan',
    title: 'Super Fan Tier',
    usdMonthly: 4.99,
    pkrMonthly: 1400,
    popular: true,
    perks: ['All Supporter perks', 'Early access to new video reels', 'Monthly private creator Q&A stream']
  },
  {
    id: 'vip',
    title: 'VIP Creator Circle',
    usdMonthly: 9.99,
    pkrMonthly: 2800,
    perks: ['All Super Fan perks', 'Direct message priority channel', 'Name shoutout in creator video reels']
  }
];

export const SubscribeCreatorModal: React.FC<SubscribeCreatorModalProps> = ({
  isOpen,
  onClose,
  creatorId,
  creatorName,
  creatorAvatar,
  onSuccess
}) => {
  const { currentUser } = useAuth();
  const [selectedTier, setSelectedTier] = useState(SUBSCRIPTION_TIERS[1]);
  const [currency, setCurrency] = useState<'USD' | 'PKR'>('USD');
  const [gatewayStatus, setGatewayStatus] = useState<any>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetch(getApiUrl('/api/payments/status'))
        .then(res => res.json())
        .then(data => setGatewayStatus(data))
        .catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubscribe = async () => {
    if (!currentUser) {
      setError('Please log in to subscribe.');
      return;
    }
    if (currentUser.uid === creatorId) {
      setError('You cannot subscribe to your own account.');
      return;
    }

    setProcessing(true);
    setError(null);
    setSuccess(null);

    const price = currency === 'PKR' ? selectedTier.pkrMonthly : selectedTier.usdMonthly;

    const isSandboxMode = !gatewayStatus?.liveGatewaysConfigured && Boolean(gatewayStatus?.sandboxModeEnabled);

    try {
      const idToken = await currentUser.getIdToken();
      const authHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      };

      const subDescription = `Fan Subscription (${selectedTier.title}) - 1 Month`;

      // 1. Server intent creation
      const intentRes = await fetch(getApiUrl('/api/payments/create-intent'), {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          creatorId,
          creatorName,
          amount: price,
          currency,
          type: 'subscription',
          description: subDescription,
          senderName: currentUser.displayName || 'Subscriber',
          metadata: {
            tierId: selectedTier.id,
            tierTitle: selectedTier.title
          }
        })
      });

      const intent = await intentRes.json();
      if (!intentRes.ok || !intent.success) {
        throw new Error(intent.error || 'Failed to initialize subscription checkout.');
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
          type: 'subscription',
          description: subDescription,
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
          ? `Sandbox test (non-withdrawable): Subscribed to ${creatorName}'s ${selectedTier.title} (${price} ${currency} test transaction — no withdrawable balance credited).`
          : `Subscribed to ${creatorName}'s ${selectedTier.title}! (${price} ${currency})`
      );
      if (onSuccess) onSuccess();
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err: any) {
      setError(err?.message || 'Subscription failed.');
    } finally {
      setProcessing(false);
    }
  };

  const currentPrice = currency === 'PKR' ? selectedTier.pkrMonthly : selectedTier.usdMonthly;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      <div 
        className="bg-white dark:bg-[#242526] w-full max-w-lg rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-[#393a3b] flex items-center justify-between bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/40 dark:to-indigo-950/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-purple-600 text-white flex items-center justify-center font-bold">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                Subscribe to {creatorName}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Unlock exclusive supporter perks & directly fund creator content
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-200 dark:hover:bg-[#3a3b3c] text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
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

          {/* Setup Required Banner */}
          {gatewayStatus && !gatewayStatus.liveGatewaysConfigured && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl space-y-1 text-xs text-amber-900 dark:text-amber-200">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <span>Payment Gateway Setup Required for Live Subscriptions</span>
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                {gatewayStatus.sandboxModeEnabled
                  ? 'Live recurring billing requires Stripe or JazzCash credentials. Sandbox test mode is enabled (non-withdrawable).'
                  : 'Live recurring billing requires Stripe or JazzCash credentials configured on the server.'}
              </p>
            </div>
          )}

          {/* Currency Toggle */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300">Billing Currency:</span>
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

          {/* Tier Cards */}
          <div className="space-y-2.5">
            {SUBSCRIPTION_TIERS.map((tier) => {
              const isSelected = selectedTier.id === tier.id;
              const price = currency === 'PKR' ? `PKR ${tier.pkrMonthly}/mo` : `$${tier.usdMonthly.toFixed(2)}/mo`;

              return (
                <div
                  key={tier.id}
                  onClick={() => setSelectedTier(tier)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? 'border-purple-600 bg-purple-50/50 dark:bg-purple-950/40 ring-1 ring-purple-500 shadow-xs'
                      : 'border-gray-200 dark:border-[#393a3b] hover:bg-gray-50 dark:hover:bg-[#3a3b3c]/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-xs text-gray-900 dark:text-white flex items-center gap-1.5">
                        <span>{tier.title}</span>
                        {tier.popular && (
                          <span className="px-1.5 py-0.2 rounded-full bg-purple-600 text-white text-[10px] font-bold">
                            Most Popular
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-black text-purple-700 dark:text-purple-300 mt-0.5">
                        {price}
                      </div>
                    </div>

                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                      isSelected ? 'border-purple-600 bg-purple-600 text-white' : 'border-gray-300 dark:border-gray-600'
                    }`}>
                      {isSelected && <Check className="w-3 h-3 stroke-3" />}
                    </div>
                  </div>

                  <ul className="text-[11px] text-gray-600 dark:text-gray-300 space-y-1 pl-1">
                    {tier.perks.map((p, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* Revenue Breakdown */}
          <div className="p-3 bg-gray-50 dark:bg-[#1e1f20] rounded-xl border border-gray-200 dark:border-[#393a3b] text-xs space-y-1">
            <div className="flex items-center justify-between text-gray-500 text-[11px]">
              <span>Creator Revenue Share (95%):</span>
              <span className="font-bold text-emerald-600">
                {currency === 'PKR' ? `PKR ${(currentPrice * 0.95).toFixed(2)}` : `$${(currentPrice * 0.95).toFixed(2)}`}
              </span>
            </div>
            <div className="flex items-center justify-between text-gray-500 text-[11px]">
              <span>FaceLook Platform Fee (5%):</span>
              <span>
                {currency === 'PKR' ? `PKR ${(currentPrice * 0.05).toFixed(2)}` : `$${(currentPrice * 0.05).toFixed(2)}`}
              </span>
            </div>
          </div>

          {/* Actions */}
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
              onClick={handleSubscribe}
              disabled={processing}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white transition-colors cursor-pointer disabled:opacity-50 shadow-xs flex items-center gap-1.5"
            >
              <Award className="w-4 h-4" />
              <span>
                {processing ? 'Processing...' : `Subscribe (${currency === 'PKR' ? `PKR ${currentPrice}` : `$${currentPrice.toFixed(2)}`})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
