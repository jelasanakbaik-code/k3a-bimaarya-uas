/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AuthGateway } from './components/AuthGateway';
import { BackofficeLayout } from './components/backoffice/BackofficeLayout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EmployeeMobilePWA } from './components/mobile/EmployeeMobilePWA';
import { OfflineBanner } from './components/OfflineBanner';
import { auth } from './firebase';
import {
  ensureAdminRecord,
  resolveAndLinkEmployeeSession,
} from './services/hrmService';
import type { AdminProfile, Employee, PortalMode } from './types/hrm';

function AppShell() {
  const [portalMode, setPortalMode] = useState<PortalMode>('backoffice');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [resolvingRole, setResolvingRole] = useState(false);

  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [employeeProfile, setEmployeeProfile] = useState<Employee | null>(null);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      setAdminProfile(null);
      setEmployeeProfile(null);
      setResolvingRole(false);
      return;
    }

    let cancelled = false;
    async function resolveSession(user: User) {
      setResolvingRole(true);
      setAuthError('');
      try {
        if (portalMode === 'backoffice') {
          const admin = await ensureAdminRecord(
            user.uid,
            user.email || '',
            user.displayName || 'HR Admin'
          );
          if (cancelled) return;
          if (admin) {
            setAdminProfile(admin);
            setEmployeeProfile(null);
          } else {
            await signOut(auth);
            setAdminProfile(null);
            setAuthError(
              'Akun ini tidak memiliki akses Backoffice Admin. Jika Anda karyawan, pilih tab "Mobile Karyawan".'
            );
          }
        } else {
          const emp = await resolveAndLinkEmployeeSession(
            user.uid,
            user.email,
            user.emailVerified
          );
          if (cancelled) return;
          if (emp) {
            setEmployeeProfile(emp);
            setAdminProfile(null);
          } else {
            await signOut(auth);
            setEmployeeProfile(null);
            setAuthError(
              'Email Anda belum terdaftar pada data karyawan atau akun ESS belum diaktifkan oleh HRD di Backoffice.'
            );
          }
        }
      } catch (err) {
        if (cancelled) return;
        await signOut(auth).catch(() => undefined);
        setAdminProfile(null);
        setEmployeeProfile(null);
        if (err instanceof Error && err.message === 'ESS_DISABLED') {
          setAuthError('Akses ESS Anda sedang dinonaktifkan oleh Backoffice Management.');
        } else {
          setAuthError(
            err instanceof Error ? err.message : 'Gagal memverifikasi sesi akun.'
          );
        }
      } finally {
        if (!cancelled) setResolvingRole(false);
      }
    }

    void resolveSession(firebaseUser);
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser, portalMode]);

  const handleLogout = async () => {
    setAdminProfile(null);
    setEmployeeProfile(null);
    await signOut(auth);
  };

  const handleSwitchPortal = async (nextMode: PortalMode) => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setAdminProfile(null);
    setEmployeeProfile(null);
    setAuthError('');
    setPortalMode(nextMode);
  };

  if (!authReady || resolvingRole) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="w-11 h-11 rounded-2xl bg-slate-900 text-emerald-400 flex items-center justify-center font-bold text-lg font-display animate-pulse">
          K
        </div>
        <p className="mt-4 text-xs font-medium text-slate-500">
          Menghubungkan ke KerjaFlow HRM...
        </p>
      </div>
    );
  }

  if (portalMode === 'backoffice' && adminProfile) {
    return (
      <>
        <BackofficeLayout
          admin={adminProfile}
          onLogout={handleLogout}
          onSwitchToMobilePortal={() => void handleSwitchPortal('mobile')}
        />
        <OfflineBanner />
      </>
    );
  }

  if (portalMode === 'mobile' && employeeProfile && firebaseUser) {
    return (
      <>
        <EmployeeMobilePWA
          initialEmployee={employeeProfile}
          authUid={firebaseUser.uid}
          onLogout={handleLogout}
          onSwitchToBackoffice={() => void handleSwitchPortal('backoffice')}
        />
        <OfflineBanner />
      </>
    );
  }

  return (
    <>
      <AuthGateway
        portalMode={portalMode}
        onChangePortalMode={(m) => {
          setPortalMode(m);
          setAuthError('');
        }}
        authError={authError}
        onClearError={() => setAuthError('')}
      />
      <OfflineBanner />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
