import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  ShieldCheck, 
  AlertTriangle, 
  AlertOctagon, 
  CheckCircle2, 
  Clock, 
  UserX, 
  Scale, 
  FileText, 
  ExternalLink,
  Shield,
  HelpCircle,
  XCircle,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { 
  subscribeModerationRecords, 
  subscribeUserAppeals, 
  subscribeUserReports, 
  subscribeBlockedUsers,
  unblockUser 
} from '../services/moderationService';
import { 
  ModerationRecord, 
  AppealItem, 
  ReportItem, 
  BlockedUserItem 
} from '../types';
import { AppealModal } from './AppealModal';

interface AccountStatusViewProps {
  onBack: () => void;
  onOpenCommunityStandards: () => void;
}

export const AccountStatusView: React.FC<AccountStatusViewProps> = ({
  onBack,
  onOpenCommunityStandards
}) => {
  const { currentUser, profile } = useAuth();

  const [records, setRecords] = useState<ModerationRecord[]>([]);
  const [appeals, setAppeals] = useState<AppealItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserItem[]>([]);
  
  const [activeTab, setActiveTab] = useState<'standing' | 'appeals' | 'reports' | 'blocked'>('standing');
  const [selectedRecordForAppeal, setSelectedRecordForAppeal] = useState<ModerationRecord | null>(null);
  const [showAppealModal, setShowAppealModal] = useState(false);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState('');

  useEffect(() => {
    if (!currentUser) return;

    const unsubRecords = subscribeModerationRecords(currentUser.uid, setRecords);
    const unsubAppeals = subscribeUserAppeals(currentUser.uid, setAppeals);
    const unsubReports = subscribeUserReports(currentUser.uid, setReports);
    const unsubBlocked = subscribeBlockedUsers(currentUser.uid, setBlockedUsers);

    return () => {
      unsubRecords();
      unsubAppeals();
      unsubReports();
      unsubBlocked();
    };
  }, [currentUser]);

  // Derive actual stored standing. Zero invented warnings.
  const activeViolation = records.find(r => r.standing === 'restricted' || r.standing === 'under_review');
  const accountStanding = activeViolation ? activeViolation.standing : 'good';

  const handleUnblock = async (targetUserId: string) => {
    if (!currentUser) return;
    setUnblockingId(targetUserId);
    setActionSuccess('');
    try {
      await unblockUser(currentUser.uid, targetUserId);
      setActionSuccess('User successfully unblocked.');
      setTimeout(() => setActionSuccess(''), 3000);
    } catch (err: any) {
      console.error('[AccountStatus] Unblock failed:', err);
    } finally {
      setUnblockingId(null);
    }
  };

  const handleOpenAppeal = (record: ModerationRecord) => {
    setSelectedRecordForAppeal(record);
    setShowAppealModal(true);
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-4 pb-16 px-2 sm:px-0">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#242526] rounded-2xl border border-gray-200 dark:border-[#393a3b] p-4 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-[#3a3b3c] text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
              title="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#1877f2]" />
                <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
                  Account Status
                </h1>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Official standing, violation history, reports, and appeals
              </p>
            </div>
          </div>

          <button
            onClick={onOpenCommunityStandards}
            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-[#3a3b3c] dark:hover:bg-[#4e4f50] text-gray-700 dark:text-gray-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Community Standards</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Primary Account Standing Card */}
        {accountStanding === 'good' ? (
          <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 flex items-start gap-4">
            <div className="p-3 bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300 rounded-xl shrink-0">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                  Good Standing
                </h2>
                <span className="text-[10px] font-bold bg-emerald-600 text-white px-2 py-0.5 rounded-full uppercase">
                  Verified Clean
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                Thank you for being a responsible member of FACELOOK. You have zero active violations or restrictions on your account. 
                All features including post publishing, video Reels uploads, chat, and marketplace access are fully active.
              </p>
              <div className="pt-1 text-[11px] text-emerald-800 dark:text-emerald-300 font-medium">
                Verified against real stored moderation records &bull; No fabricated warnings
              </div>
            </div>
          </div>
        ) : accountStanding === 'under_review' ? (
          <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 rounded-2xl border border-amber-200 dark:border-amber-900/60 flex items-start gap-4">
            <div className="p-3 bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-300 rounded-xl shrink-0">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                  Account Under Review
                </h2>
                <span className="text-[10px] font-bold bg-amber-600 text-white px-2 py-0.5 rounded-full uppercase">
                  Investigation Active
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                A recent submission or profile activity is currently under review by our safety compliance team for potential standard violations.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-4 sm:p-5 bg-gradient-to-r from-rose-50 to-red-50 dark:from-rose-950/40 dark:to-red-950/30 rounded-2xl border border-rose-200 dark:border-rose-900/60 flex items-start gap-4">
            <div className="p-3 bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-300 rounded-xl shrink-0">
              <AlertOctagon className="w-8 h-8" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                  Account Restricted
                </h2>
                <span className="text-[10px] font-bold bg-rose-600 text-white px-2 py-0.5 rounded-full uppercase">
                  Action Taken
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                Your account has active feature limitations due to verified violations of our Community Standards.
              </p>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 mt-5 border-b border-gray-100 dark:border-[#393a3b] pt-1">
          <button
            onClick={() => setActiveTab('standing')}
            className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer border-b-2 ${
              activeTab === 'standing'
                ? 'border-[#1877f2] text-[#1877f2]'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            Violations History ({records.length})
          </button>
          <button
            onClick={() => setActiveTab('appeals')}
            className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer border-b-2 ${
              activeTab === 'appeals'
                ? 'border-[#1877f2] text-[#1877f2]'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            Appeals ({appeals.length})
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer border-b-2 ${
              activeTab === 'reports'
                ? 'border-[#1877f2] text-[#1877f2]'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            Reports Submitted ({reports.length})
          </button>
          <button
            onClick={() => setActiveTab('blocked')}
            className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer border-b-2 ${
              activeTab === 'blocked'
                ? 'border-[#1877f2] text-[#1877f2]'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            Blocked Users ({blockedUsers.length})
          </button>
        </div>
      </div>

      {actionSuccess && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* TAB 1: VIOLATIONS & STANDING */}
      {activeTab === 'standing' && (
        <div className="space-y-3">
          {records.length === 0 ? (
            <div className="bg-white dark:bg-[#242526] p-8 rounded-2xl border border-gray-200 dark:border-[#393a3b] text-center space-y-2">
              <ShieldCheck className="w-12 h-12 text-emerald-500 mx-auto" />
              <h3 className="font-bold text-base text-gray-900 dark:text-white">
                No Violations Recorded
              </h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Your content strictly complies with our standards. We do not invent warnings or simulate violations.
              </p>
            </div>
          ) : (
            records.map((rec) => (
              <div 
                key={rec.id}
                className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        rec.standing === 'restricted'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                      }`}>
                        {rec.standing.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-gray-500">
                        {rec.createdAt ? new Date(rec.createdAt).toLocaleDateString() : 'Recent'}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm text-gray-900 dark:text-white mt-1">
                      {rec.actionTaken || 'Policy Enforcement Action'}
                    </h3>
                  </div>

                  {rec.appealable && (
                    <button
                      onClick={() => handleOpenAppeal(rec)}
                      className="px-3 py-1.5 bg-[#1877f2] hover:bg-blue-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      <span>Appeal Decision</span>
                    </button>
                  )}
                </div>

                {rec.violationReason && (
                  <div className="p-3 bg-gray-50 dark:bg-[#3a3b3c]/50 rounded-xl text-xs space-y-1">
                    <span className="font-semibold text-gray-800 dark:text-gray-200">Violation Reason:</span>
                    <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                      {rec.violationReason}
                    </p>
                  </div>
                )}

                {rec.affectedContentSnippet && (
                  <div className="text-xs text-gray-500 italic border-l-2 border-gray-300 dark:border-gray-600 pl-3">
                    Affected content: "{rec.affectedContentSnippet}"
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: APPEALS */}
      {activeTab === 'appeals' && (
        <div className="space-y-3">
          {appeals.length === 0 ? (
            <div className="bg-white dark:bg-[#242526] p-8 rounded-2xl border border-gray-200 dark:border-[#393a3b] text-center space-y-2">
              <Scale className="w-12 h-12 text-gray-400 mx-auto" />
              <h3 className="font-bold text-base text-gray-900 dark:text-white">
                No Appeals Filed
              </h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                When you appeal an enforcement decision, you can track its review progress and decision outcome right here.
              </p>
            </div>
          ) : (
            appeals.map((app) => (
              <div 
                key={app.id}
                className="bg-white dark:bg-[#242526] p-4 sm:p-5 rounded-2xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      app.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : app.status === 'rejected'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                        : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                    }`}>
                      {app.status === 'pending' ? 'Review In Progress' : app.status}
                    </span>
                    <span className="text-xs text-gray-500">
                      Submitted {app.createdAt ? new Date(app.createdAt).toLocaleDateString() : 'Recently'}
                    </span>
                  </div>

                  <span className="text-xs font-mono text-gray-400">
                    ID: {app.id.substring(0, 12)}
                  </span>
                </div>

                <div className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed bg-gray-50 dark:bg-[#3a3b3c]/40 p-3 rounded-xl">
                  <span className="font-semibold text-gray-900 dark:text-white">Your Explanation: </span>
                  {app.explanation}
                </div>

                {app.reviewNotes && (
                  <div className="text-xs text-gray-600 dark:text-gray-300 p-2.5 border border-gray-100 dark:border-[#393a3b] rounded-lg">
                    <span className="font-semibold">Review Outcome Note:</span> {app.reviewNotes}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: REPORTS SUBMITTED */}
      {activeTab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="bg-white dark:bg-[#242526] p-8 rounded-2xl border border-gray-200 dark:border-[#393a3b] text-center space-y-2">
              <FileText className="w-12 h-12 text-gray-400 mx-auto" />
              <h3 className="font-bold text-base text-gray-900 dark:text-white">
                No Reports Submitted
              </h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Any profiles, posts, or reels you report for violating our standards will be tracked securely here.
              </p>
            </div>
          ) : (
            reports.map((rep) => (
              <div 
                key={rep.id}
                className="bg-white dark:bg-[#242526] p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 uppercase">
                      {rep.targetType} Report
                    </span>
                    <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                      Category: {rep.category.replace('_', ' ')}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold bg-gray-100 dark:bg-[#3a3b3c] text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded-full uppercase">
                    {rep.status.replace('_', ' ')}
                  </span>
                </div>

                {rep.targetAuthorName && (
                  <div className="text-xs text-gray-500">
                    Reported item by: {rep.targetAuthorName}
                  </div>
                )}

                {rep.details && (
                  <p className="text-xs text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-[#3a3b3c]/30 p-2 rounded-lg">
                    "{rep.details}"
                  </p>
                )}

                <div className="text-[11px] text-gray-400">
                  Submitted {rep.createdAt ? new Date(rep.createdAt).toLocaleString() : 'Recently'}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: BLOCKED USERS */}
      {activeTab === 'blocked' && (
        <div className="space-y-3">
          {blockedUsers.length === 0 ? (
            <div className="bg-white dark:bg-[#242526] p-8 rounded-2xl border border-gray-200 dark:border-[#393a3b] text-center space-y-2">
              <UserX className="w-12 h-12 text-gray-400 mx-auto" />
              <h3 className="font-bold text-base text-gray-900 dark:text-white">
                No Blocked Users
              </h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Users you block will no longer be able to message you, see your profile, or view your posts and reels.
              </p>
            </div>
          ) : (
            blockedUsers.map((b) => (
              <div 
                key={b.id}
                className="bg-white dark:bg-[#242526] p-3.5 sm:p-4 rounded-xl border border-gray-200 dark:border-[#393a3b] shadow-xs flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={b.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${b.id}`}
                    alt={b.name}
                    className="w-10 h-10 rounded-full object-cover bg-gray-100"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-gray-900 dark:text-white truncate">
                      {b.name}
                    </div>
                    <div className="text-xs text-gray-500">
                      Blocked on {b.blockedAt ? new Date(b.blockedAt).toLocaleDateString() : 'Recently'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleUnblock(b.id)}
                  disabled={unblockingId === b.id}
                  className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-[#3a3b3c] dark:hover:bg-[#4e4f50] text-gray-800 dark:text-gray-200 text-xs font-bold rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {unblockingId === b.id ? 'Unblocking...' : 'Unblock'}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Appeal Submission Modal */}
      <AppealModal
        isOpen={showAppealModal}
        onClose={() => {
          setShowAppealModal(false);
          setSelectedRecordForAppeal(null);
        }}
        record={selectedRecordForAppeal}
      />
    </div>
  );
};
