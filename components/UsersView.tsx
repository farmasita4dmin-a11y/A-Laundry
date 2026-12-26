'use client';

import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
  Trash2,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { OWNER_EMAIL } from '@/lib/firebase';
import { inviteSchema } from '@/lib/validation';
import { useAuth } from './AuthContext';
import { useDashboardData } from './DashboardDataContext';
import { useToast } from './ToastProvider';

export function UsersView() {
  const { user, isOwner } = useAuth();
  const {
    branches,
    teamMembers,
    teamInvites,
    inviteTeamMember,
    updateTeamMember,
    removeTeamMember,
    removeTeamInvite,
  } = useDashboardData();
  const { showToast } = useToast();

  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invBranch, setInvBranch] = useState('');
  const [inviting, setInviting] = useState(false);
  const [pendingBranchDraft, setPendingBranchDraft] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingMembers = useMemo(
    () => teamMembers.filter((m) => m.status === 'pending'),
    [teamMembers]
  );

  const activeMembers = useMemo(
    () =>
      teamMembers
        .filter((m) => m.status === 'active')
        .sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : a.displayName.localeCompare(b.displayName))),
    [teamMembers]
  );

  const unclaimedInvites = useMemo(
    () => teamInvites.filter((i) => i.status === 'invited'),
    [teamInvites]
  );

  if (!isOwner) {
    return (
      <div className="bg-white border border-[#E2E8EA] rounded-xl p-8 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto" />
        <p className="text-sm font-semibold text-[#0D1B1E]">Halaman Khusus Pemilik</p>
        <p className="text-xs text-[#5D7277]">
          Verifikasi dan pengelolaan akun karyawan hanya dapat diakses oleh pemilik ({OWNER_EMAIL}).
        </p>
      </div>
    );
  }

  const handleApprove = async (memberId: string, name: string) => {
    const assignedBranch = pendingBranchDraft[memberId] ?? '';
    if (branches.length > 0 && !assignedBranch) {
      showToast('Pilih cabang tugas karyawan terlebih dahulu sebelum mengaktifkan.', 'error');
      return;
    }
    setBusyId(memberId);
    try {
      await updateTeamMember(memberId, {
        status: 'active',
        branchId: assignedBranch,
      });
      showToast(`Akun ${name} telah diverifikasi dan diaktifkan.`);
    } catch {
      showToast('Gagal memverifikasi akun karyawan.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectOrRemove = async (memberId: string, name: string, isPending: boolean) => {
    setBusyId(memberId);
    try {
      await removeTeamMember(memberId);
      showToast(
        isPending
          ? `Permintaan akses ${name} ditolak.`
          : `Akses akun ${name} telah dihapus.`
      );
    } catch {
      showToast('Gagal memproses penghapusan akses.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSuspend = async (memberId: string, name: string) => {
    setBusyId(memberId);
    try {
      await updateTeamMember(memberId, { status: 'pending' });
      showToast(`Akun ${name} dinonaktifkan dan menunggu verifikasi ulang.`);
    } catch {
      showToast('Gagal menonaktifkan akun.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleBranchAssign = async (memberId: string, branchId: string, name: string) => {
    setBusyId(memberId);
    try {
      await updateTeamMember(memberId, { branchId });
      showToast(`Cabang penempatan ${name} diperbarui.`);
    } catch {
      showToast('Gagal memperbarui cabang karyawan.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handlePreVerifyInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = inviteSchema.safeParse({
      email: invEmail,
      displayName: invName,
      branchId: invBranch,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa email dan nama karyawan.', 'error');
      return;
    }
    if (branches.length > 0 && !parsed.data.branchId) {
      showToast('Pilih cabang tugas untuk karyawan ini.', 'error');
      return;
    }
    setInviting(true);
    try {
      await inviteTeamMember(parsed.data.email, parsed.data.displayName, parsed.data.branchId);
      setInvName('');
      setInvEmail('');
      setInvBranch('');
      showToast(
        'Email karyawan sudah dipra-verifikasi. Karyawan dapat langsung login menggunakan akun Google tersebut.'
      );
    } catch {
      showToast('Gagal menyimpan pra-verifikasi email.', 'error');
    } finally {
      setInviting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Menunggu Verifikasi</p>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums ${
              pendingMembers.length > 0 ? 'text-amber-700' : 'text-[#0D1B1E]'
            }`}
          >
            {pendingMembers.length}
          </p>
          <p className="text-xs text-[#5D7277]">Permintaan login karyawan baru</p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Pengguna Aktif</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-700">
            {activeMembers.length}
          </p>
          <p className="text-xs text-[#5D7277]">Pemilik &amp; karyawan terverifikasi</p>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-[#5D7277]">Pra-Verifikasi Email</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0D1B1E]">
            {unclaimedInvites.length}
          </p>
          <p className="text-xs text-[#5D7277]">Email disetujui sebelum login pertama</p>
        </div>
      </div>

      {/* Pending Verification Queue */}
      <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8EA] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#0D1B1E]">
              Permintaan Verifikasi Karyawan
            </h2>
            <p className="text-xs text-[#5D7277]">
              Karyawan yang masuk dengan akun Google baru akan muncul di sini hingga Anda setujui.
            </p>
          </div>
          {pendingMembers.length > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap shrink-0">
              <Clock className="w-3.5 h-3.5" />
              {pendingMembers.length} menunggu
            </span>
          )}
        </div>

        {pendingMembers.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5D7277]">
            Tidak ada permintaan login karyawan yang menunggu verifikasi saat ini.
          </div>
        ) : (
          <div className="divide-y divide-[#EDF2F3]">
            {pendingMembers.map((m) => (
              <div
                key={m.id}
                className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-amber-50/35"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0D1B1E]">{m.displayName}</p>
                  <p className="text-xs text-slate-600">
                    {m.email} · Karyawan ·{' '}
                    <span className="text-amber-700 font-medium">Menunggu Verifikasi</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={pendingBranchDraft[m.id] ?? ''}
                    onChange={(e) =>
                      setPendingBranchDraft((prev) => ({
                        ...prev,
                        [m.id]: e.target.value,
                      }))
                    }
                    className="px-3 py-2 text-xs bg-white border border-[#E2E8EA] rounded-lg text-slate-800 focus:outline-none focus:border-[#0F766E]"
                    aria-label={`Pilih cabang untuk ${m.displayName}`}
                  >
                    <option value="">— Pilih cabang tugas —</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleApprove(m.id, m.displayName)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Verifikasi &amp; Aktifkan
                  </button>

                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleRejectOrRemove(m.id, m.displayName, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    Tolak
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pre-Verify / Add Employee by Google Email */}
      <form
        onSubmit={handlePreVerifyInvite}
        className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-4"
      >
        <div>
          <h2 className="text-sm font-semibold text-[#0D1B1E]">
            Pra-Verifikasi Email Karyawan Baru
          </h2>
          <p className="text-xs text-[#5D7277] mt-0.5">
            Tambahkan email Google karyawan di sini jika ingin langsung menyetujui mereka sebelum
            login pertama kali.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={invName}
            onChange={(e) => setInvName(e.target.value)}
            placeholder="Nama karyawan"
            className="px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
          />
          <input
            type="email"
            required
            value={invEmail}
            onChange={(e) => setInvEmail(e.target.value)}
            placeholder="email.karyawan@gmail.com"
            className="px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
          />
          <select
            value={invBranch}
            onChange={(e) => setInvBranch(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
          >
            <option value="">— Pilih cabang tugas —</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={inviting}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            {inviting ? 'Menyimpan...' : 'Simpan & Verifikasi'}
          </button>
        </div>
      </form>

      {/* Active Users Directory */}
      <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8EA]">
          <h2 className="text-sm font-semibold text-[#0D1B1E]">Pengguna Aktif</h2>
          <p className="text-xs text-[#5D7277]">
            Atur cabang penempatan atau nonaktifkan akses karyawan kapan saja secara real-time.
          </p>
        </div>

        <div className="divide-y divide-[#EDF2F3]">
          {activeMembers.map((m) => {
            const isSelf = m.uid === user?.uid || m.role === 'owner';
            return (
              <div
                key={m.id}
                className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-[#0D1B1E]">{m.displayName}</p>
                    {m.role === 'owner' && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E]">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Pemilik
                      </span>
                    )}
                    {m.role !== 'owner' && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Terverifikasi
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5D7277] mt-0.5">{m.email}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isSelf ? (
                    <>
                      <select
                        value={m.branchId || ''}
                        disabled={busyId === m.id}
                        onChange={(e) => handleBranchAssign(m.id, e.target.value, m.displayName)}
                        className={`px-3 py-1.5 text-xs bg-white border rounded-lg focus:outline-none focus:border-[#0F766E] ${
                          !m.branchId
                            ? 'border-amber-300 text-amber-800 bg-amber-50'
                            : 'border-[#E2E8EA] text-slate-800'
                        }`}
                        aria-label={`Cabang untuk ${m.displayName}`}
                      >
                        <option value="">— Belum ditetapkan —</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleSuspend(m.id, m.displayName)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-white border border-amber-200 hover:bg-amber-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        Nonaktifkan
                      </button>

                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleRejectOrRemove(m.id, m.displayName, false)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Hapus akses karyawan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      Akses penuh pemilik
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Unclaimed Pre-Verified Invites */}
      {unclaimedInvites.length > 0 && (
        <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8EA]">
            <h2 className="text-sm font-semibold text-[#0D1B1E]">
              Daftar Email Pra-Verifikasi (Belum Login)
            </h2>
          </div>
          <div className="divide-y divide-[#EDF2F3]">
            {unclaimedInvites.map((inv) => {
              const branchName = branches.find((b) => b.id === inv.branchId)?.name;
              return (
                <div
                  key={inv.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#0D1B1E] truncate">{inv.displayName}</p>
                    <p className="text-xs text-[#5D7277] truncate">
                      {inv.email} · {branchName || 'Belum ditetapkan'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await removeTeamInvite(inv.id);
                      showToast(`Pra-verifikasi ${inv.email} dibatalkan.`);
                    }}
                    className="text-xs font-medium text-red-600 hover:underline whitespace-nowrap shrink-0"
                  >
                    Batalkan
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
