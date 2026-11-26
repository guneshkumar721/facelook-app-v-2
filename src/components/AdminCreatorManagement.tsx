import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Users, 
  DollarSign, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertCircle, 
  Search,
  RefreshCw,
  ExternalLink,
  Sliders,
  Receipt,
  Server,
  Building2,
  Smartphone,
  Globe,
  Lock,
  ChevronRight,
  Filter,
  Flag,
  Scale
} from 'lucide-react';
import { 
  CreatorApplication, 
  PayoutRecord,
  EligibilityConfig,
  TransactionRecord,
  ReportItem,
  AppealItem
} from '../types';
import { 
  checkIsAdmin,
  subscribeAllCreatorApplications, 
  reviewCreatorApplication, 
  subscribeAllPayoutRequests, 
  processPayoutRequest,
  subscribeEligibilityConfig,
  updateEligibilityConfig,
  subscribeAllTransactions
} from '../services/monetizationService';
import {
  subscribeAllReports,
  reviewReport,
  subscribeAllAppeals,
  reviewAppeal
} from '../services/moderationService';
import { useAuth } from '../context/AuthContext';
import { getApiUrl } from '../lib/api';

export const AdminCreatorManagement: React.FC = () => {
  const { currentUser } = useAuth();
  const [subTab, setSubTab] = useState<'applications' | 'payouts' | 'eligibility' | 'ledger' | 'gateways' | 'moderation' | 'appeals'>('applications');
  
  // Data states
  const [applications, setApplications] = useState<CreatorApplication[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [eligibilityConfig, setEligibilityConfig] = useState<EligibilityConfig | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [gatewayStatus, setGatewayStatus] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Application review modal state
  const [selectedApp, setSelectedApp] = useState<CreatorApplication | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewing, setReviewing] = useState(false);

  // Payout process state
  const [selectedPayout, setSelectedPayout] = useState<PayoutRecord | null>(null);
  const [transactionRef, setTransactionRef] = useState('');
  const [payoutNotes, setPayoutNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingPayout, setProcessingPayout] = useState(false);

  // Eligibility config editing state
  const [savingConfig, setSavingConfig] = useState(false);
  const [configForm, setConfigForm] = useState<Partial<EligibilityConfig>>({});

  // Moderation and Appeals state
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [appeals, setAppeals] = useState<AppealItem[]>([]);
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);
  const [reportResolutionNotes, setReportResolutionNotes] = useState('');
  const [selectedAppeal, setSelectedAppeal] = useState<AppealItem | null>(null);
  const [appealReviewNotes, setAppealReviewNotes] = useState('');
  const [processingModeration, setProcessingModeration] = useState(false);

  const [isAdminAuthorized, setIsAdminAuthorized] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    let cleanups: Array<() => void> = [];

    checkIsAdmin(currentUser).then((allowed) => {
      if (cancelled) return;
      setIsAdminAuthorized(allowed);
      if (!allowed) {
        setLoading(false);
        return;
      }

      const unsubApps = subscribeAllCreatorApplications((loadedApps) => {
        setApplications(loadedApps);
        setLoading(false);
      });
      const unsubPayouts = subscribeAllPayoutRequests((loadedPayouts) => {
        setPayouts(loadedPayouts);
      });
      const unsubConfig = subscribeEligibilityConfig((cfg) => {
        setEligibilityConfig(cfg);
        setConfigForm(cfg);
      });
      const unsubLedger = subscribeAllTransactions((txs) => {
        setTransactions(txs);
      });
      const unsubReports = subscribeAllReports((loadedReports) => {
        setReports(loadedReports);
      });
      const unsubAppeals = subscribeAllAppeals((loadedAppeals) => {
        setAppeals(loadedAppeals);
      });

      cleanups = [unsubApps, unsubPayouts, unsubConfig, unsubLedger, unsubReports, unsubAppeals];

      fetch(getApiUrl('/api/payments/status'))
        .then(res => res.json())
        .then(setGatewayStatus)
        .catch(() => {});
    }).catch(() => {
      if (!cancelled) {
        setIsAdminAuthorized(false);
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
      cleanups.forEach(fn => fn());
    };
  }, [currentUser]);

  const handleApproveApp = async (appId: string) => {
    setReviewing(true);
    setActionError(null);
    try {
      await reviewCreatorApplication(
        appId, 
        'approved', 
        reviewNotes || 'Approved for FaceLook Creator Partner Program', 
        currentUser?.uid
      );
      setActionSuccess('Application approved successfully. Creator earnings account initialized.');
      setSelectedApp(null);
      setReviewNotes('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to approve application.');
    } finally {
      setReviewing(false);
    }
  };

  const handleRejectApp = async (appId: string) => {
    if (!reviewNotes.trim()) {
      setActionError('A rejection reason is strictly required so the creator knows how to improve.');
      return;
    }

    setReviewing(true);
    setActionError(null);
    try {
      await reviewCreatorApplication(
        appId, 
        'rejected', 
        reviewNotes.trim(), 
        currentUser?.uid
      );
      setActionSuccess('Application rejected with explanation provided.');
      setSelectedApp(null);
      setReviewNotes('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to reject application.');
    } finally {
      setReviewing(false);
    }
  };

  const handleCompletePayout = async (payoutId: string) => {
    setProcessingPayout(true);
    setActionError(null);
    try {
      const ref = transactionRef.trim() || 'TX-' + Math.random().toString(36).substring(2, 9).toUpperCase();
      await processPayoutRequest(
        payoutId, 
        'completed', 
        ref,
        payoutNotes || 'Processed and confirmed via banking gateway'
      );
      setActionSuccess('Payout marked as completed. Funds updated in ledger.');
      setSelectedPayout(null);
      setTransactionRef('');
      setPayoutNotes('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to process payout.');
    } finally {
      setProcessingPayout(false);
    }
  };

  const handleRejectPayout = async (payoutId: string) => {
    if (!rejectionReason.trim()) {
      setActionError('A rejection reason is required so the funds can be refunded and creator notified.');
      return;
    }

    setProcessingPayout(true);
    setActionError(null);
    try {
      await processPayoutRequest(
        payoutId, 
        'rejected', 
        undefined,
        payoutNotes,
        rejectionReason.trim()
      );
      setActionSuccess('Payout rejected. Funds safely restored to creator balance.');
      setSelectedPayout(null);
      setRejectionReason('');
      setPayoutNotes('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to reject payout.');
    } finally {
      setProcessingPayout(false);
    }
  };

  const handleSaveEligibilityConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSavingConfig(true);
    setActionError(null);
    try {
      await updateEligibilityConfig(configForm, currentUser.uid);
      setActionSuccess('Eligibility rules updated successfully.');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to save eligibility configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResolveReport = async (reportId: string, status: 'resolved' | 'dismissed' | 'action_taken') => {
    setProcessingModeration(true);
    setActionError(null);
    try {
      await reviewReport(reportId, status, reportResolutionNotes);
      setActionSuccess(`Report successfully updated to ${status}.`);
      setSelectedReport(null);
      setReportResolutionNotes('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to review report.');
    } finally {
      setProcessingModeration(false);
    }
  };

  const handleReviewAppealAction = async (appealId: string, status: 'approved' | 'rejected') => {
    setProcessingModeration(true);
    setActionError(null);
    try {
      await reviewAppeal(appealId, status, appealReviewNotes);
      setActionSuccess(`Appeal successfully marked as ${status}.`);
      setSelectedAppeal(null);
      setAppealReviewNotes('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to review appeal.');
    } finally {
      setProcessingModeration(false);
    }
  };

  const pendingAppsCount = applications.filter(a => a.status === 'under_review').length;
  const pendingPayoutsCount = payouts.filter(p => p.status === 'pending').length;
  const pendingReportsCount = reports.filter(r => r.status === 'submitted').length;
  const pendingAppealsCount = appeals.filter(a => a.status === 'pending').length;

  const filteredApps = applications.filter(a => 
    !searchTerm || 
    a.userName?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    a.userEmail?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.category?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredPayouts = payouts.filter(p =>
    !searchTerm ||
    p.userId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.destinationSummary?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredTransactions = transactions.filter(t =>
    !searchTerm ||
    t.creatorName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.senderName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.id?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredReports = reports.filter(r =>
    !searchTerm ||
    r.targetType?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.category?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.reporterName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.targetAuthorName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.id?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredAppeals = appeals.filter(a =>
    !searchTerm ||
    a.reason?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.explanation?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.userId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.id?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isAdminAuthorized === false) {
    return (
      <div className="p-8 bg-white dark:bg-[#242526] rounded-2xl border border-gray-200 dark:border-[#393a3b] text-center space-y-2">
        <Lock className="w-8 h-8 text-amber-500 mx-auto" />
        <h2 className="text-base font-bold text-gray-900 dark:text-white">Administrator Access Required</h2>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          This moderation and financial control panel is restricted to authorized FaceLook administrators.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header banner */}
      <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 rounded-2xl border border-amber-200 dark:border-amber-900/40 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500 text-white shadow-xs">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <span>FaceLook AI Manager & Admin Control Panel</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                Verified Admin Access
              </span>
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Content moderation, appeals review, fraud-guarded payouts, creator monetization, and auditable transaction ledger
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold flex-wrap">
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
            {pendingAppsCount} Applications
          </span>
          <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200">
            {pendingPayoutsCount} Payouts
          </span>
          <span className="px-2.5 py-1 rounded-full bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-200">
            {pendingReportsCount} Reports
          </span>
          <span className="px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200">
            {pendingAppealsCount} Appeals
          </span>
        </div>
      </div>

      {/* Notifications */}
      {actionError && (
        <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 rounded-xl flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 rounded-xl flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Subtab Navigation */}
      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-[#393a3b] pb-2 overflow-x-auto text-xs font-bold">
        <button
          onClick={() => { setSubTab('applications'); setSearchTerm(''); }}
          className={`px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            subTab === 'applications'
              ? 'bg-[#1877f2] text-white shadow-xs'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#3a3b3c]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Creator Applications ({applications.length})</span>
          {pendingAppsCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-amber-400 text-black text-[10px] flex items-center justify-center font-black">
              {pendingAppsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => { setSubTab('payouts'); setSearchTerm(''); }}
          className={`px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            subTab === 'payouts'
              ? 'bg-[#1877f2] text-white shadow-xs'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#3a3b3c]'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Payout Requests ({payouts.length})</span>
          {pendingPayoutsCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-amber-400 text-black text-[10px] flex items-center justify-center font-black">
              {pendingPayoutsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => { setSubTab('moderation'); setSearchTerm(''); }}
          className={`px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            subTab === 'moderation'
              ? 'bg-[#1877f2] text-white shadow-xs'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#3a3b3c]'
          }`}
        >
          <Flag className="w-4 h-4" />
          <span>Content Reports ({reports.length})</span>
          {pendingReportsCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center font-black">
              {pendingReportsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => { setSubTab('appeals'); setSearchTerm(''); }}
          className={`px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            subTab === 'appeals'
              ? 'bg-[#1877f2] text-white shadow-xs'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#3a3b3c]'
          }`}
        >
          <Scale className="w-4 h-4" />
          <span>Appeals Review ({appeals.length})</span>
          {pendingAppealsCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-purple-500 text-white text-[10px] flex items-center justify-center font-black">
              {pendingAppealsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => { setSubTab('eligibility'); setSearchTerm(''); }}
          className={`px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            subTab === 'eligibility'
              ? 'bg-[#1877f2] text-white shadow-xs'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#3a3b3c]'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Eligibility Rules</span>
        </button>

        <button
          onClick={() => { setSubTab('ledger'); setSearchTerm(''); }}
          className={`px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            subTab === 'ledger'
              ? 'bg-[#1877f2] text-white shadow-xs'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#3a3b3c]'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Transaction Ledger ({transactions.length})</span>
        </button>

        <button
          onClick={() => { setSubTab('gateways'); setSearchTerm(''); }}
          className={`px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            subTab === 'gateways'
              ? 'bg-[#1877f2] text-white shadow-xs'
              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#3a3b3c]'
          }`}
        >
          <Server className="w-4 h-4" />
          <span>Gateways & Payout Setup</span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* SUBTAB 1: CREATOR APPLICATIONS REVIEW */}
      {/* ======================================================== */}
      {subTab === 'applications' && (
        <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1877f2]" />
              Creator Applications for Review
            </h3>

            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search applicant name, email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#1877f2]"
              />
            </div>
          </div>

          {filteredApps.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500 space-y-1">
              <Users className="w-8 h-8 text-gray-400 mx-auto" />
              <p>No creator applications found.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-[#393a3b]">
              {filteredApps.map((app) => (
                <div key={app.id} className="py-3.5 flex items-center justify-between gap-3 text-xs flex-wrap sm:flex-nowrap">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center font-bold text-blue-700 shrink-0">
                      {app.userName?.charAt(0).toUpperCase() || 'C'}
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                        <span>{app.userName}</span>
                        <span className="text-[11px] text-gray-500 font-normal">({app.legalName})</span>
                        <span className={`text-[10px] font-bold px-2 py-0.2 rounded-full ${
                          app.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : app.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}>
                          {app.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-gray-500 dark:text-gray-400 text-[11px]">
                        {app.userEmail} &bull; Category: <span className="font-semibold">{app.category}</span> &bull; Country: {app.country}
                      </div>
                      <div className="text-[11px] text-gray-400 flex items-center gap-3 pt-0.5">
                        <span>Followers: <strong>{app.followersCount}</strong></span>
                        <span>Posts: <strong>{app.postsCount}</strong></span>
                        <span>Reels: <strong>{app.reelsCount}</strong></span>
                        <span>Applied: {new Date(app.appliedAt).toLocaleDateString()}</span>
                      </div>
                      {app.reviewNotes && (
                        <div className="text-[11px] text-gray-600 dark:text-gray-300 pt-0.5 italic">
                          Review note: "{app.reviewNotes}"
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSelectedApp(app);
                        setReviewNotes(app.reviewNotes || '');
                      }}
                      className="px-3.5 py-1.5 rounded-xl border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-[#3a3b3c] font-bold text-xs text-[#1877f2] cursor-pointer"
                    >
                      {app.status === 'under_review' ? 'Review & Decide' : 'Edit Review'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBTAB 2: PAYOUT REQUESTS PROCESSING */}
      {/* ======================================================== */}
      {subTab === 'payouts' && (
        <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-500" />
              Creator Payout Withdrawal Requests
            </h3>

            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search payout requests..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#1877f2]"
              />
            </div>
          </div>

          {filteredPayouts.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500 space-y-1">
              <DollarSign className="w-8 h-8 text-gray-400 mx-auto" />
              <p>No payout requests found.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-[#393a3b]">
              {filteredPayouts.map((rec) => (
                <div key={rec.id} className="py-3.5 flex items-center justify-between gap-3 text-xs flex-wrap sm:flex-nowrap">
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-black text-gray-900 dark:text-white">
                        {rec.currency === 'PKR' ? 'PKR' : '$'}{rec.amount.toFixed(2)} {rec.currency}
                      </span>
                      <span className={`px-2 py-0.2 rounded-full text-[10px] font-bold ${
                        rec.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : rec.status === 'rejected'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}>
                        {rec.status.toUpperCase()}
                      </span>
                    </div>

                    <div className="text-gray-600 dark:text-gray-300 font-medium">
                      Destination: {rec.destinationSummary}
                    </div>

                    <div className="text-[11px] text-gray-400">
                      Creator UID: <code className="font-mono text-[10px]">{rec.userId}</code> &bull; Requested on {new Date(rec.requestedAt).toLocaleString()}
                    </div>

                    {rec.transactionReference && (
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono">
                        Bank / Gateway Ref: {rec.transactionReference}
                      </div>
                    )}

                    {rec.rejectionReason && (
                      <div className="text-[11px] text-rose-600 dark:text-rose-400 italic">
                        Rejection reason: "{rec.rejectionReason}" (balance refunded to creator)
                      </div>
                    )}
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    {rec.status === 'pending' ? (
                      <button
                        onClick={() => {
                          setSelectedPayout(rec);
                          setTransactionRef('UTR-' + Date.now().toString().slice(-8));
                          setPayoutNotes('');
                          setRejectionReason('');
                        }}
                        className="px-4 py-1.5 bg-[#1877f2] hover:bg-blue-600 text-white rounded-xl font-bold text-xs cursor-pointer shadow-xs"
                      >
                        Process Payout
                      </button>
                    ) : (
                      <button
                        onClick={() => setSelectedPayout(rec)}
                        className="px-3 py-1 rounded-lg border border-gray-300 dark:border-gray-600 text-xs font-semibold text-gray-600 dark:text-gray-300 cursor-pointer"
                      >
                        Inspect
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBTAB 3: CONFIGURABLE ELIGIBILITY RULES */}
      {/* ======================================================== */}
      {subTab === 'eligibility' && (
        <form onSubmit={handleSaveEligibilityConfig} className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#1877f2]" />
              Configurable Monetization Partner Requirements
            </h3>
            <span className="text-xs text-gray-400">
              Changes apply in real-time to creator eligibility evaluations
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300">
                Minimum Followers Required
              </label>
              <input
                type="number"
                min="0"
                value={configForm.minFollowers ?? 1000}
                onChange={(e) => setConfigForm({ ...configForm, minFollowers: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300">
                Minimum Content Posts / Reels in Last 30 Days
              </label>
              <input
                type="number"
                min="0"
                value={configForm.minContentCount ?? 5}
                onChange={(e) => setConfigForm({ ...configForm, minContentCount: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300">
                Minimum Account Age (Days)
              </label>
              <input
                type="number"
                min="0"
                value={configForm.minAccountAgeDays ?? 30}
                onChange={(e) => setConfigForm({ ...configForm, minAccountAgeDays: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300">
                FaceLook Platform Commission Fee (%)
              </label>
              <input
                type="number"
                min="0"
                max="50"
                value={configForm.platformFeePercent ?? 5}
                onChange={(e) => setConfigForm({ ...configForm, platformFeePercent: parseFloat(e.target.value) || 5 })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300">
                Minimum Payout Threshold (USD $)
              </label>
              <input
                type="number"
                min="5"
                value={configForm.minimumPayoutThresholdUSD ?? 25}
                onChange={(e) => setConfigForm({ ...configForm, minimumPayoutThresholdUSD: parseFloat(e.target.value) || 25 })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300">
                Minimum Payout Threshold (PKR Rs.)
              </label>
              <input
                type="number"
                min="1000"
                value={configForm.minimumPayoutThresholdPKR ?? 7000}
                onChange={(e) => setConfigForm({ ...configForm, minimumPayoutThresholdPKR: parseFloat(e.target.value) || 7000 })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-[#1877f2]"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingConfig}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-[#1877f2] hover:bg-blue-600 text-white transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
            >
              {savingConfig ? 'Saving...' : 'Save Eligibility Configuration'}
            </button>
          </div>
        </form>
      )}

      {/* ======================================================== */}
      {/* SUBTAB 4: AUDITABLE TRANSACTION LEDGER */}
      {/* ======================================================== */}
      {subTab === 'ledger' && (
        <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-500" />
                Auditable Financial Ledger
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Verified record of stars gifts, subscriptions, brand sponsorships, and disbursements
              </p>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search transactions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#1877f2]"
              />
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500 space-y-1">
              <Receipt className="w-8 h-8 text-gray-400 mx-auto" />
              <p>No transactions recorded in the ledger yet.</p>
              <p className="text-[11px] text-gray-400">
                Real transactions are added here when stars are sent, subscriptions purchased, or payouts completed.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-[#393a3b] text-gray-500 text-[11px]">
                    <th className="pb-2 font-bold">Transaction ID</th>
                    <th className="pb-2 font-bold">Creator</th>
                    <th className="pb-2 font-bold">Event Type</th>
                    <th className="pb-2 font-bold">Gross</th>
                    <th className="pb-2 font-bold">Platform Fee</th>
                    <th className="pb-2 font-bold">Net Credited</th>
                    <th className="pb-2 font-bold">Status</th>
                    <th className="pb-2 font-bold">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-[#393a3b]">
                  {filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-gray-50 dark:hover:bg-[#1e1f20]">
                      <td className="py-2.5 font-mono text-[11px] text-gray-700 dark:text-gray-300">
                        {tx.id}
                      </td>
                      <td className="py-2.5 font-semibold text-gray-900 dark:text-white">
                        {tx.creatorName || tx.creatorId}
                      </td>
                      <td className="py-2.5">
                        <span className="capitalize">{tx.type.replace('_', ' ')}</span>
                      </td>
                      <td className="py-2.5 font-bold">
                        {tx.currency === 'PKR' ? 'PKR' : '$'}{tx.grossAmount.toFixed(2)}
                      </td>
                      <td className="py-2.5 text-gray-500">
                        {tx.currency === 'PKR' ? 'PKR' : '$'}{tx.platformFee.toFixed(2)}
                      </td>
                      <td className="py-2.5 font-black text-emerald-600 dark:text-emerald-400">
                        {tx.currency === 'PKR' ? 'PKR' : '$'}{tx.netAmount.toFixed(2)}
                      </td>
                      <td className="py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          tx.status === 'verified' || tx.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : tx.status === 'reversed' || tx.status === 'failed'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}>
                          {tx.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-2.5 text-[11px] text-gray-400">
                        {new Date(tx.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBTAB 5: GATEWAYS & PAYOUT SETUP */}
      {/* ======================================================== */}
      {subTab === 'gateways' && (
        <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Server className="w-4 h-4 text-purple-600" />
                Payment Gateway & Payout Provider Status
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Setup guide for Pakistan local financial networks (JazzCash / 1Link) & global providers
              </p>
            </div>

            <button
              onClick={() => {
                fetch(getApiUrl('/api/payments/status')).then(r => r.json()).then(setGatewayStatus);
              }}
              className="p-1.5 rounded-xl border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-[#3a3b3c] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {/* JazzCash Card */}
            <div className="p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] space-y-2 bg-gray-50/50 dark:bg-[#1e1f20]/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                  <Smartphone className="w-4 h-4 text-red-600" />
                  <span>JazzCash (Pakistan)</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  gatewayStatus?.providers?.jazzcash?.configured
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {gatewayStatus?.providers?.jazzcash?.configured ? 'Configured' : 'Setup Required'}
                </span>
              </div>
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Supports JazzCash Mobile Accounts, OTC Vouchers, and Pakistani Debit Cards.
              </p>
              <div className="text-[10px] text-gray-500 font-mono bg-white dark:bg-[#18191a] p-2 rounded-lg border border-gray-200 dark:border-[#393a3b]">
                Required vars: JAZZCASH_MERCHANT_ID, JAZZCASH_PASSWORD, JAZZCASH_INTEGRITY_SALT
              </div>
            </div>

            {/* Direct Bank Transfer (1Link Raast) */}
            <div className="p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] space-y-2 bg-gray-50/50 dark:bg-[#1e1f20]/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  <span>1Link Raast / IBAN Bank Transfer</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                  Ready for Disbursements
                </span>
              </div>
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Direct bank settlement to any Pakistani commercial bank (Meezan, HBL, UBL, Alfalah, etc.) via 24-digit IBAN.
              </p>
              <div className="text-[10px] text-gray-500 font-mono bg-white dark:bg-[#18191a] p-2 rounded-lg border border-gray-200 dark:border-[#393a3b]">
                Clearing Network: 1Link / PRISM / Raast Real-Time Settlement
              </div>
            </div>

            {/* Payoneer */}
            <div className="p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] space-y-2 bg-gray-50/50 dark:bg-[#1e1f20]/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                  <Globe className="w-4 h-4 text-orange-500" />
                  <span>Payoneer Creator Account</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                  Ready for Disbursements
                </span>
              </div>
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Global creator withdrawal partner for Pakistan. Direct integration into JazzCash or local bank transfer.
              </p>
              <div className="text-[10px] text-gray-500 font-mono bg-white dark:bg-[#18191a] p-2 rounded-lg border border-gray-200 dark:border-[#393a3b]">
                Currency: USD (Withdrawable to PKR) &bull; Min: $25.00
              </div>
            </div>

            {/* Stripe */}
            <div className="p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] space-y-2 bg-gray-50/50 dark:bg-[#1e1f20]/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                  <Server className="w-4 h-4 text-indigo-600" />
                  <span>Stripe International</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  gatewayStatus?.providers?.stripe?.configured
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {gatewayStatus?.providers?.stripe?.configured ? 'Configured' : 'Setup Required'}
                </span>
              </div>
              <p className="text-[11px] text-gray-500 leading-relaxed">
                Global credit/debit card checkout. For Pakistani businesses, supported via Stripe Atlas or Payoneer.
              </p>
              <div className="text-[10px] text-gray-500 font-mono bg-white dark:bg-[#18191a] p-2 rounded-lg border border-gray-200 dark:border-[#393a3b]">
                Required vars: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBTAB 6: CONTENT REPORTS & MODERATION */}
      {/* ======================================================== */}
      {subTab === 'moderation' && (
        <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Flag className="w-4 h-4 text-red-500" />
              Content Reports & Community Safety
            </h3>

            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search report reason, user, content..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#1877f2]"
              />
            </div>
          </div>

          {filteredReports.length === 0 ? (
            <div className="text-center py-10 text-gray-500 text-xs space-y-1">
              <ShieldCheck className="w-8 h-8 text-emerald-500 mx-auto" />
              <p className="font-bold text-gray-800 dark:text-gray-200">No active content reports</p>
              <p>Platform standards are maintained with clean community feeds.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredReports.map((report) => (
                <div 
                  key={report.id}
                  className="p-3.5 rounded-xl border border-gray-200 dark:border-[#393a3b] bg-gray-50/60 dark:bg-[#1c1d1e] flex items-center justify-between gap-3 flex-wrap"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300">
                        {report.targetType}
                      </span>
                      <span className="text-xs font-bold text-gray-900 dark:text-white">
                        Reason: {report.category}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        report.status === 'submitted'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300'
                          : report.status === 'resolved' || report.status === 'action_taken'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                          : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                      }`}>
                        {report.status}
                      </span>
                    </div>

                    <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-2">
                      {report.details || 'No additional details provided by reporter.'}
                    </p>

                    {report.targetContentPreview && (
                      <div className="text-[11px] bg-white dark:bg-[#242526] p-2 rounded-lg border border-gray-200 dark:border-[#393a3b] text-gray-500 italic">
                        "{report.targetContentPreview}"
                      </div>
                    )}

                    <div className="text-[10px] text-gray-400 flex items-center gap-2 flex-wrap">
                      <span>Reporter: {report.reporterName || report.reporterId}</span>
                      {report.targetAuthorName && <span>&bull; Author: {report.targetAuthorName}</span>}
                      <span>&bull; Reported: {new Date(report.createdAt).toLocaleString()}</span>
                      {report.resolutionNotes && <span>&bull; Resolution: {report.resolutionNotes}</span>}
                    </div>
                  </div>

                  {report.status === 'submitted' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => setSelectedReport(report)}
                        className="px-3 py-1.5 rounded-xl bg-[#1877f2] hover:bg-blue-600 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                      >
                        Review & Take Action
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBTAB 7: APPEALS REVIEW */}
      {/* ======================================================== */}
      {subTab === 'appeals' && (
        <div className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-purple-500" />
              Community Standards Appeals Review
            </h3>

            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search appeal reason, explanation, UID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-[#18191a] text-gray-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#1877f2]"
              />
            </div>
          </div>

          {filteredAppeals.length === 0 ? (
            <div className="text-center py-10 text-gray-500 text-xs space-y-1">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
              <p className="font-bold text-gray-800 dark:text-gray-200">No pending appeals</p>
              <p>All submitted user appeals have been processed.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAppeals.map((appeal) => (
                <div 
                  key={appeal.id}
                  className="p-3.5 rounded-xl border border-gray-200 dark:border-[#393a3b] bg-gray-50/60 dark:bg-[#1c1d1e] flex items-center justify-between gap-3 flex-wrap"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-gray-900 dark:text-white">
                        Reason: {appeal.reason}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        appeal.status === 'pending'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300'
                          : appeal.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300'
                      }`}>
                        {appeal.status}
                      </span>
                    </div>

                    <p className="text-xs text-gray-600 dark:text-gray-300">
                      {appeal.explanation}
                    </p>

                    <div className="text-[10px] text-gray-400 flex items-center gap-2 flex-wrap">
                      <span>User UID: <code>{appeal.userId}</code></span>
                      <span>&bull; Record: <code>{appeal.recordId}</code></span>
                      <span>&bull; Submitted: {new Date(appeal.createdAt).toLocaleString()}</span>
                      {appeal.reviewNotes && <span>&bull; Notes: {appeal.reviewNotes}</span>}
                    </div>
                  </div>

                  {appeal.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => setSelectedAppeal(appeal)}
                        className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                      >
                        Review Appeal
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* REPORT REVIEW MODAL */}
      {/* ======================================================== */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-[#242526] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-gray-200 dark:border-[#393a3b] pb-3">
              <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                <Flag className="w-4 h-4 text-red-500" />
                Moderation Action: Report {selectedReport.id}
              </h3>
              <button
                onClick={() => setSelectedReport(null)}
                className="p-1 rounded-full text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs space-y-1.5 p-3 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-[#393a3b]">
              <div><strong>Target Type:</strong> <span className="uppercase font-bold">{selectedReport.targetType}</span></div>
              <div><strong>Violation Category:</strong> {selectedReport.category}</div>
              <div><strong>Reporter:</strong> {selectedReport.reporterName}</div>
              {selectedReport.details && <div><strong>User Note:</strong> {selectedReport.details}</div>}
              {selectedReport.targetContentPreview && (
                <div><strong>Content Preview:</strong> "{selectedReport.targetContentPreview}"</div>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                Action / Resolution Notes (Recorded in Audit Log)
              </label>
              <textarea
                rows={2}
                value={reportResolutionNotes}
                onChange={(e) => setReportResolutionNotes(e.target.value)}
                placeholder="e.g. Warning issued to user, content removed, or report unfounded..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200 dark:border-[#393a3b]">
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingModeration}
                onClick={() => handleResolveReport(selectedReport.id, 'dismissed')}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gray-600 hover:bg-gray-700 text-white cursor-pointer disabled:opacity-50"
              >
                Dismiss (No Violation)
              </button>
              <button
                type="button"
                disabled={processingModeration}
                onClick={() => handleResolveReport(selectedReport.id, 'action_taken')}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
              >
                Enforce Violation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* APPEAL REVIEW MODAL */}
      {/* ======================================================== */}
      {selectedAppeal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-[#242526] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-gray-200 dark:border-[#393a3b] pb-3">
              <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                <Scale className="w-4 h-4 text-purple-500" />
                Review User Appeal {selectedAppeal.id}
              </h3>
              <button
                onClick={() => setSelectedAppeal(null)}
                className="p-1 rounded-full text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs space-y-1.5 p-3 rounded-xl bg-gray-50 dark:bg-[#18191a] border border-gray-200 dark:border-[#393a3b]">
              <div><strong>User UID:</strong> <code>{selectedAppeal.userId}</code></div>
              <div><strong>Appeal Reason:</strong> {selectedAppeal.reason}</div>
              <div><strong>Explanation:</strong> {selectedAppeal.explanation}</div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                Appeal Decision Notes
              </label>
              <textarea
                rows={2}
                value={appealReviewNotes}
                onChange={(e) => setAppealReviewNotes(e.target.value)}
                placeholder="Reason for overturning or upholding the decision..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200 dark:border-[#393a3b]">
              <button
                type="button"
                onClick={() => setSelectedAppeal(null)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingModeration}
                onClick={() => handleReviewAppealAction(selectedAppeal.id, 'rejected')}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
              >
                Uphold Penalty
              </button>
              <button
                type="button"
                disabled={processingModeration}
                onClick={() => handleReviewAppealAction(selectedAppeal.id, 'approved')}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
              >
                Approve & Reinstate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* APPLICATION REVIEW MODAL */}
      {/* ======================================================== */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-[#242526] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-gray-200 dark:border-[#393a3b] pb-3">
              <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                Review Creator Application
              </h3>
              <button
                onClick={() => setSelectedApp(null)}
                className="p-1 rounded-full text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs space-y-1.5">
              <div><strong>Creator:</strong> {selectedApp.userName} ({selectedApp.legalName})</div>
              <div><strong>Email:</strong> {selectedApp.userEmail}</div>
              <div><strong>Category:</strong> {selectedApp.category}</div>
              <div><strong>Country:</strong> {selectedApp.country}</div>
              <div><strong>Followers:</strong> {selectedApp.followersCount}</div>
              <div><strong>Published Content:</strong> {selectedApp.postsCount} posts, {selectedApp.reelsCount} reels</div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                Decision Notes / Rejection Reason (Strictly required if rejecting)
              </label>
              <textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Explain the approval terms or specific requirements remaining..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200 dark:border-[#393a3b]">
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reviewing}
                onClick={() => handleRejectApp(selectedApp.id)}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
              >
                Reject Application
              </button>
              <button
                type="button"
                disabled={reviewing}
                onClick={() => handleApproveApp(selectedApp.id)}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
              >
                Approve & Enroll
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* PAYOUT PROCESS MODAL */}
      {/* ======================================================== */}
      {selectedPayout && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-[#242526] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-[#393a3b] overflow-hidden space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-gray-200 dark:border-[#393a3b] pb-3">
              <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                Process Creator Payout Withdrawal
              </h3>
              <button
                onClick={() => setSelectedPayout(null)}
                className="p-1 rounded-full text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-gray-50 dark:bg-[#1e1f20] rounded-xl text-xs space-y-1">
              <div>Amount: <strong className="text-sm font-black">{selectedPayout.currency === 'PKR' ? 'PKR' : '$'}{selectedPayout.amount.toFixed(2)} {selectedPayout.currency}</strong></div>
              <div>Destination: <strong>{selectedPayout.destinationSummary}</strong></div>
              <div>Creator UID: <code>{selectedPayout.userId}</code></div>
              <div>Requested: {new Date(selectedPayout.requestedAt).toLocaleString()}</div>
            </div>

            <div className="space-y-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                  Bank / Gateway Transfer Reference (UTR, Transaction ID)
                </label>
                <input
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g. UTR-20261012-4921"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300">
                  Rejection Reason (If rejecting, funds are safely refunded to creator balance)
                </label>
                <input
                  type="text"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Invalid IBAN or Account Title mismatch"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#18191a] text-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200 dark:border-[#393a3b]">
              <button
                type="button"
                onClick={() => setSelectedPayout(null)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingPayout}
                onClick={() => handleRejectPayout(selectedPayout.id)}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
              >
                Reject & Refund Balance
              </button>
              <button
                type="button"
                disabled={processingPayout}
                onClick={() => handleCompletePayout(selectedPayout.id)}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
              >
                Confirm Payout Disbursed
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
