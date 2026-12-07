import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  Loader2,
  LogOut,
  Shield,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { UserProfile, UserRole } from '../types/auth';
import { StatusLabel } from './StatusLabel';

interface AccountAccessModalProps {
  open: boolean;
  onClose: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  buyer: 'Buyer (Standard)',
  manager: 'Plant Manager',
  admin: 'Administrator',
};

export function AccountAccessModal({ open, onClose }: AccountAccessModalProps) {
  const {
    profile,
    isAdmin,
    authError,
    clearAuthError,
    linkGoogleAccount,
    signOutUser,
    listAllUsers,
    updateUserRole,
  } = useAuth();

  const [linking, setLinking] = useState(false);
  const [linkSuccess, setLinkSuccess] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !isAdmin) return;
    setLoadingUsers(true);
    listAllUsers()
      .then((rows) => setUsers(rows))
      .catch(() => {
        // Handled by ErrorBoundary / AuthContext if permission denied
      })
      .finally(() => setLoadingUsers(false));
  }, [open, isAdmin, listAllUsers]);

  if (!open || !profile) return null;

  const hasGoogleLinked = profile.providers.includes('google.com');
  const initials = profile.displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLinkGoogle = async () => {
    clearAuthError();
    setLinkSuccess(false);
    setLinking(true);
    try {
      const ok = await linkGoogleAccount();
      if (ok) setLinkSuccess(true);
    } finally {
      setLinking(false);
    }
  };

  const handleRoleChange = async (targetUid: string, nextRole: UserRole) => {
    setUpdatingUid(targetUid);
    try {
      await updateUserRole(targetUid, nextRole);
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, role: nextRole } : u))
      );
    } finally {
      setUpdatingUid(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account and Access Control"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-start justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            {profile.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-md object-cover border border-slate-200"
              />
            ) : (
              <div className="w-11 h-11 rounded-md bg-slate-900 text-white text-sm font-bold flex items-center justify-center">
                {initials || 'MP'}
              </div>
            )}
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {profile.displayName}
              </h2>
              <p className="text-xs text-slate-500">{profile.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
            aria-label="Close account modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-md p-3.5 text-xs">
          <div>
            <div className="text-slate-500">Verified Role</div>
            <div className="mt-1">
              <StatusLabel
                label={ROLE_LABELS[profile.role]}
                tone={
                  profile.role === 'admin'
                    ? 'info'
                    : profile.role === 'manager'
                    ? 'success'
                    : 'neutral'
                }
                icon="check"
              />
            </div>
          </div>
          <div>
            <div className="text-slate-500">Firebase UID</div>
            <div className="mt-1 font-mono text-[11px] text-slate-800 truncate" title={profile.uid}>
              {profile.uid}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Auth Providers</div>
            <div className="mt-1 font-mono text-[11px] text-slate-800">
              {profile.providers.join(' · ')}
            </div>
          </div>
        </div>

        {authError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        )}

        {linkSuccess && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Google account linked securely to your MiniP2P profile.</span>
          </div>
        )}

        {!hasGoogleLinked && (
          <div className="mt-4 p-3.5 border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Link Google Sign-In
              </div>
              <div className="text-xs text-slate-500">
                Attach your Google account to sign in with either method without creating a duplicate profile.
              </div>
            </div>
            <button
              type="button"
              disabled={linking}
              onClick={handleLinkGoogle}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0] disabled:opacity-60 whitespace-nowrap"
            >
              {linking ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Link Google Account
            </button>
          </div>
        )}

        {/* Admin-Only User Role Management Table */}
        {isAdmin && (
          <div className="mt-5 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-2 mb-3">
              <Shield className="w-4 h-4 text-[#0A6ED1]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">
                Administrator Role Governance
              </h3>
            </div>
            {loadingUsers ? (
              <div className="py-6 text-xs text-slate-500 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Loading verified directory...
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-3 font-medium">User</th>
                      <th className="py-2 px-3 font-medium">Providers</th>
                      <th className="py-2 px-3 font-medium text-right">Assigned Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.uid}>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-900">{u.displayName}</div>
                          <div className="text-slate-500 font-mono text-[11px]">{u.email}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                          {u.providers?.join(', ')}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {u.uid === profile.uid ? (
                            <span className="font-mono text-xs font-semibold text-slate-700">
                              {u.role} (You)
                            </span>
                          ) : (
                            <select
                              aria-label={`Role for ${u.email}`}
                              disabled={updatingUid === u.uid}
                              value={u.role}
                              onChange={(e) =>
                                void handleRoleChange(u.uid, e.target.value as UserRole)
                              }
                              className="border border-slate-200 rounded-sm px-2 py-1 text-xs bg-white focus:outline-none focus:border-[#0A6ED1]"
                            >
                              <option value="buyer">buyer</option>
                              <option value="manager">manager</option>
                              <option value="admin">admin</option>
                            </select>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              void signOutUser();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 border border-red-200 rounded-md hover:bg-red-50"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
