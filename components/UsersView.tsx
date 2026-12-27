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
  Pencil,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { OWNER_EMAIL } from '@/lib/firebase';
import type { TeamInvite, TeamMember } from '@/lib/types';
import { inviteSchema } from '@/lib/validation';
import { useAuth } from './AuthContext';
import { useDashboardData } from './DashboardDataContext';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { useToast } from './ToastProvider';

export function UsersView() {
  const { user, isOwner } = useAuth();
  const {
    branches,
    teamMembers,
    teamInvites,
    inviteTeamMember,
    updateTeamMember,
    updateTeamInvite,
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

  // Edit member modal
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberBranch, setEditMemberBranch] = useState('');
  const [savingMember, setSavingMember] = useState(false);

  // Edit invite modal
  const [editingInvite, setEditingInvite] = useState<TeamInvite | null>(null);
  const [editInviteName, setEditInviteName] = useState('');
  const [editInviteBranch, setEditInviteBranch] = useState('');
  const [savingInvite, setSavingInvite] = useState(false);

  // Delete confirmations
  const [memberToDelete, setMemberToDelete] = useState<{
    member: TeamMember;
    isPending: boolean;
  } | null>(null);
  const [inviteToDelete, setInviteToDelete] = useState<TeamInvite | null>(null);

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

  const handleConfirmDeleteMember = async () => {
    if (!memberToDelete) return;
    const { member, isPending } = memberToDelete;
    setBusyId(member.id);
    try {
      await removeTeamMember(member.id);
      showToast(
        isPending
          ? `Permintaan akses ${member.displayName} ditolak.`
          : `Akses akun ${member.displayName} telah dihapus.`
      );
    } catch {
      showToast('Gagal memproses penghapusan akses.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDeleteInvite = async () => {
    if (!inviteToDelete) return;
    try {
      await removeTeamInvite(inviteToDelete.id);
      showToast(`Pra-verifikasi ${inviteToDelete.email} dibatalkan.`);
    } catch {
      showToast('Gagal membatalkan pra-verifikasi.', 'error');
    }
  };

  const openEditMember = (m: TeamMember) => {
    setEditingMember(m);
    setEditMemberName(m.displayName);
    setEditMemberBranch(m.branchId || '');
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember || editMemberName.trim().length < 2) {
      showToast('Nama pengguna minimal 2 huruf.', 'error');
      return;
    }
    setSavingMember(true);
    try {
      const patch =
        editingMember.role === 'owner'
          ? { displayName: editMemberName.trim() }
          : { displayName: editMemberName.trim(), branchId: editMemberBranch };
      await updateTeamMember(editingMember.id, patch);
      showToast(`Data ${editMemberName.trim()} diperbarui.`);
      setEditingMember(null);
    } catch {
      showToast('Gagal memperbarui data pengguna.', 'error');
    } finally {
      setSavingMember(false);
    }
  };

  const openEditInvite = (inv: TeamInvite) => {
    setEditingInvite(inv);
    setEditInviteName(inv.displayName);
    setEditInviteBranch(inv.branchId || '');
  };

  const handleSaveInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvite || editInviteName.trim().length < 2) {
      showToast('Nama karyawan minimal 2 huruf.', 'error');
      return;
    }
    setSavingInvite(true);
    try {
      await updateTeamInvite(editingInvite.id, {
        displayName: editInviteName.trim(),
        branchId: editInviteBranch,
      });
      showToast(`Pra-verifikasi ${editingInvite.email} diperbarui.`);
      setEditingInvite(null);
    } catch {
      showToast('Gagal memperbarui pra-verifikasi.', 'error');
    } finally {
      setSavingInvite(false);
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
                    onClick={() => openEditMember(m)}
                    className="p-2 text-[#5D7277] hover:text-[#0D1B1E] bg-white border border-[#E2E8EA] hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors"
                    title="Edit nama & cabang"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => setMemberToDelete({ member: m, isPending: true })}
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
                        onClick={() => openEditMember(m)}
                        className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-lg transition-colors"
                        title="Edit data karyawan"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => setMemberToDelete({ member: m, isPending: false })}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Hapus akses karyawan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400 whitespace-nowrap">
                        Akses penuh pemilik
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditMember(m)}
                        className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-lg transition-colors"
                        title="Edit nama pemilik"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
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
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditInvite(inv)}
                      className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-md"
                      title="Edit pra-verifikasi"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setInviteToDelete(inv)}
                      className="text-xs font-medium text-red-600 hover:underline whitespace-nowrap shrink-0"
                    >
                      Batalkan
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Edit Member Modal */}
      <AnimatePresence>
        {editingMember && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50"
            onClick={() => {
              if (!savingMember) setEditingMember(null);
            }}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveMember}
              className="w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#0D1B1E]">Edit Data Pengguna</h3>
                  <p className="text-xs text-[#5D7277]">{editingMember.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Nama Tampilan</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={editMemberName}
                    onChange={(e) => setEditMemberName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                {editingMember.role !== 'owner' && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700">Cabang Tugas</label>
                    <select
                      value={editMemberBranch}
                      onChange={(e) => setEditMemberBranch(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                    >
                      <option value="">— Belum ditetapkan —</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg"
                >
                  {savingMember ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Invite Modal */}
      <AnimatePresence>
        {editingInvite && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50"
            onClick={() => {
              if (!savingInvite) setEditingInvite(null);
            }}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveInvite}
              className="w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#0D1B1E]">Edit Pra-Verifikasi Email</h3>
                  <p className="text-xs text-[#5D7277]">{editingInvite.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingInvite(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Nama Karyawan</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={editInviteName}
                    onChange={(e) => setEditInviteName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Cabang Tugas</label>
                  <select
                    value={editInviteBranch}
                    onChange={(e) => setEditInviteBranch(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  >
                    <option value="">— Belum ditetapkan —</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingInvite(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingInvite}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg"
                >
                  {savingInvite ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      <ConfirmDeleteModal
        open={Boolean(memberToDelete)}
        title={memberToDelete?.isPending ? 'Tolak Permintaan Akses' : 'Hapus Akses Karyawan'}
        description={
          memberToDelete?.isPending
            ? 'Permintaan verifikasi login karyawan ini akan dihapus dari antrean.'
            : 'Akses akun Google karyawan ini akan dicabut dari dashboard A Laundry.'
        }
        details={
          memberToDelete
            ? [
                { label: 'Nama', value: memberToDelete.member.displayName },
                { label: 'Email', value: memberToDelete.member.email },
              ]
            : []
        }
        confirmLabel={memberToDelete?.isPending ? 'Ya, Tolak' : 'Hapus Akses'}
        onConfirm={handleConfirmDeleteMember}
        onClose={() => setMemberToDelete(null)}
      />

      <ConfirmDeleteModal
        open={Boolean(inviteToDelete)}
        title="Batalkan Pra-Verifikasi"
        description="Email ini tidak akan otomatis disetujui saat login pertama kali."
        details={
          inviteToDelete
            ? [
                { label: 'Nama', value: inviteToDelete.displayName },
                { label: 'Email', value: inviteToDelete.email },
              ]
            : []
        }
        confirmLabel="Ya, Batalkan"
        onConfirm={handleConfirmDeleteInvite}
        onClose={() => setInviteToDelete(null)}
      />
    </div>
  );
}
