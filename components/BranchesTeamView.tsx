'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Building2,
  UserPlus,
  Check,
  Save,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BRAND_LOGO_PATH,
  DEFAULT_WA_TEMPLATES,
  formatRupiah,
  type Branch,
  type ServicePrice,
  type ServiceUnit,
  type TeamInvite,
  type TeamMember,
} from '@/lib/types';
import {
  branchSchema,
  inviteSchema,
  servicePriceSchema,
  settingsSchema,
} from '@/lib/validation';
import { useAuth } from './AuthContext';
import { useDashboardData } from './DashboardDataContext';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { useToast } from './ToastProvider';

export function BranchesTeamView() {
  const { isOwner, user } = useAuth();
  const {
    branches,
    orders,
    teamMembers,
    teamInvites,
    servicePrices,
    settings,
    createBranch,
    updateBranch,
    deleteBranch,
    inviteTeamMember,
    updateTeamMember,
    updateTeamInvite,
    removeTeamMember,
    removeTeamInvite,
    saveServicePrice,
    deleteServicePrice,
    saveSettings,
  } = useDashboardData();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<'cabang' | 'tim' | 'layanan' | 'whatsapp'>('cabang');

  // Confirmation dialogs
  const [branchToDelete, setBranchToDelete] = useState<Branch | null>(null);
  const [serviceToDelete, setServiceToDelete] = useState<ServicePrice | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<TeamMember | null>(null);
  const [inviteToDelete, setInviteToDelete] = useState<TeamInvite | null>(null);

  // Team member & invite edit modals
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberBranch, setEditMemberBranch] = useState('');
  const [savingMember, setSavingMember] = useState(false);

  const [editingInvite, setEditingInvite] = useState<TeamInvite | null>(null);
  const [editInviteName, setEditInviteName] = useState('');
  const [editInviteBranch, setEditInviteBranch] = useState('');
  const [savingInvite, setSavingInvite] = useState(false);

  // Branch Modal
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [bName, setBName] = useState('');
  const [bCode, setBCode] = useState('');
  const [bAddress, setBAddress] = useState('');
  const [bPhone, setBPhone] = useState('');
  const [bManager, setBManager] = useState('');
  const [bHours, setBHours] = useState('08:00 - 21:00');
  const [bActive, setBActive] = useState(true);
  const [savingBranch, setSavingBranch] = useState(false);

  // Team invite form
  const [invEmail, setInvEmail] = useState('');
  const [invName, setInvName] = useState('');
  const [invBranch, setInvBranch] = useState('');
  const [inviting, setInviting] = useState(false);

  // Service price modal
  const [svcModalOpen, setSvcModalOpen] = useState(false);
  const [editingSvc, setEditingSvc] = useState<ServicePrice | null>(null);
  const [sName, setSName] = useState('');
  const [sUnit, setSUnit] = useState<ServiceUnit>('kg');
  const [sPrice, setSPrice] = useState(8000);
  const [sHours, setSHours] = useState(48);
  const [sActive, setSActive] = useState(true);
  const [savingSvc, setSavingSvc] = useState(false);

  // WhatsApp settings (derived from live settings + local edits)
  const [businessNameDraft, setBusinessNameDraft] = useState<string | null>(null);
  const [autoPromptWaDraft, setAutoPromptWaDraft] = useState<boolean | null>(null);
  const [waReadyDraft, setWaReadyDraft] = useState<string | null>(null);
  const [waReceiptDraft, setWaReceiptDraft] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const businessName =
    businessNameDraft ?? settings?.businessName ?? DEFAULT_WA_TEMPLATES.businessName;
  const autoPromptWa = autoPromptWaDraft ?? settings?.autoPromptWa ?? true;
  const waReady =
    waReadyDraft ?? settings?.waTemplateReady ?? DEFAULT_WA_TEMPLATES.waTemplateReady;
  const waReceipt =
    waReceiptDraft ?? settings?.waTemplateReceipt ?? DEFAULT_WA_TEMPLATES.waTemplateReceipt;

  const openAddBranch = () => {
    setEditingBranch(null);
    setBName('');
    setBCode('');
    setBAddress('');
    setBPhone('');
    setBManager('');
    setBHours('08:00 - 21:00');
    setBActive(true);
    setBranchModalOpen(true);
  };

  const openEditBranch = (b: Branch) => {
    setEditingBranch(b);
    setBName(b.name);
    setBCode(b.code);
    setBAddress(b.address);
    setBPhone(b.phone);
    setBManager(b.managerName);
    setBHours(b.openHours);
    setBActive(b.isActive);
    setBranchModalOpen(true);
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = branchSchema.safeParse({
      name: bName,
      code: bCode.toUpperCase(),
      address: bAddress,
      phone: bPhone,
      managerName: bManager,
      openHours: bHours,
      isActive: bActive,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa data cabang.', 'error');
      return;
    }
    setSavingBranch(true);
    try {
      if (editingBranch) {
        await updateBranch(editingBranch.id, parsed.data);
        showToast('Cabang berhasil diperbarui.');
      } else {
        await createBranch(parsed.data);
        showToast('Cabang baru berhasil ditambahkan dan tersinkronisasi.');
      }
      setBranchModalOpen(false);
    } catch {
      showToast('Gagal menyimpan cabang.', 'error');
    } finally {
      setSavingBranch(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = inviteSchema.safeParse({
      email: invEmail,
      displayName: invName,
      branchId: invBranch,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa email karyawan.', 'error');
      return;
    }
    setInviting(true);
    try {
      await inviteTeamMember(parsed.data.email, parsed.data.displayName, parsed.data.branchId);
      setInvEmail('');
      setInvName('');
      setInvBranch('');
      showToast('Undangan karyawan disimpan. Mereka bisa langsung login dengan email tersebut.');
    } catch {
      showToast('Gagal mengundang karyawan.', 'error');
    } finally {
      setInviting(false);
    }
  };

  const openAddSvc = () => {
    setEditingSvc(null);
    setSName('');
    setSUnit('kg');
    setSPrice(8000);
    setSHours(48);
    setSActive(true);
    setSvcModalOpen(true);
  };

  const openEditSvc = (s: ServicePrice) => {
    setEditingSvc(s);
    setSName(s.name);
    setSUnit(s.unit);
    setSPrice(s.price);
    setSHours(s.durationHours);
    setSActive(s.isActive);
    setSvcModalOpen(true);
  };

  const handleSaveSvc = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = servicePriceSchema.safeParse({
      name: sName,
      unit: sUnit,
      price: Number(sPrice),
      durationHours: Number(sHours),
      isActive: sActive,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa data layanan.', 'error');
      return;
    }
    setSavingSvc(true);
    try {
      await saveServicePrice(editingSvc?.id || null, parsed.data);
      showToast('Tarif layanan berhasil disimpan.');
      setSvcModalOpen(false);
    } catch {
      showToast('Gagal menyimpan layanan.', 'error');
    } finally {
      setSavingSvc(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = settingsSchema.safeParse({
      businessName,
      autoPromptWa,
      waTemplateReady: waReady,
      waTemplateReceipt: waReceipt,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa pengaturan WhatsApp.', 'error');
      return;
    }
    setSavingSettings(true);
    try {
      await saveSettings(parsed.data);
      showToast('Template notifikasi WhatsApp disimpan.');
    } catch {
      showToast('Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit max-w-full overflow-x-auto">
        {(
          [
            { id: 'cabang' as const, label: 'Cabang' },
            ...(isOwner ? [{ id: 'tim' as const, label: 'Tim & Akses' }] : []),
            { id: 'layanan' as const, label: 'Daftar Harga' },
            { id: 'whatsapp' as const, label: 'Template WhatsApp' },
          ]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-white text-[#0D1B1E] shadow-sm'
                : 'text-slate-600 hover:text-[#0D1B1E]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* CABANG */}
      {subTab === 'cabang' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white border border-[#E2E8EA] p-0.5 flex items-center justify-center shrink-0">
                <Image
                  src={BRAND_LOGO_PATH}
                  alt="Logo A Laundry"
                  width={40}
                  height={36}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#0D1B1E]">
                  Kelola Cabang A Laundry
                </h2>
                <p className="text-[11px] font-medium tracking-wide text-[#0F766E]">
                  more than just clean
                </p>
                <p className="text-xs text-[#5D7277] mt-0.5">
                  Setiap cabang baru otomatis tersinkronisasi real-time dengan seluruh dashboard.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openAddBranch}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Tambah Cabang
            </button>
          </div>

          {branches.length === 0 ? (
            <div className="bg-white border border-[#E2E8EA] rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#0D1B1E]">Belum ada cabang</p>
              <p className="text-xs text-[#5D7277]">
                Klik tombol Tambah Cabang untuk mendaftarkan lokasi laundry pertama Anda.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {branches.map((b) => {
                const count = orders.filter((o) => o.branchId === b.id).length;
                const activeCount = orders.filter(
                  (o) => o.branchId === b.id && o.status !== 'diambil'
                ).length;
                return (
                  <div
                    key={b.id}
                    className="bg-white border border-[#E2E8EA] rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Building2 className="w-4 h-4 text-[#0F766E] shrink-0" />
                          <h3 className="text-sm font-semibold text-[#0D1B1E] truncate">{b.name}</h3>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-[#5D7277] shrink-0">
                          {b.code}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{b.address}</p>
                      <div className="text-xs text-[#5D7277] space-y-0.5 tabular-nums">
                        <p>WA/Telp: {b.phone}</p>
                        <p>Penanggung Jawab: {b.managerName}</p>
                        <p>Jam Buka: {b.openHours}</p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#EDF2F3] flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-600 tabular-nums">
                        {activeCount} aktif · {count} total nota
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditBranch(b)}
                          className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-md"
                          title="Edit cabang"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => setBranchToDelete(b)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                            title="Hapus cabang"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TIM & AKSES */}
      {subTab === 'tim' && (
        <div className="space-y-6">
          {isOwner && (
            <form
              onSubmit={handleInvite}
              className="bg-white border border-[#E2E8EA] rounded-xl p-5 space-y-4"
            >
              <div>
                <h3 className="text-sm font-semibold text-[#0D1B1E]">Undang Karyawan Baru</h3>
                <p className="text-xs text-[#5D7277]">
                  Masukkan email Google karyawan. Setelah login, mereka langsung mendapat dashboard
                  lengkap yang sama seperti pemilik.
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
                  placeholder="email@gmail.com"
                  className="px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
                <select
                  value={invBranch}
                  onChange={(e) => setInvBranch(e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                >
                  <option value="">Semua Cabang</option>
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
                  {inviting ? 'Mengirim...' : 'Undang'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8EA]">
              <h3 className="text-sm font-semibold text-[#0D1B1E]">Daftar Pemilik &amp; Karyawan</h3>
            </div>
            <div className="divide-y divide-[#EDF2F3]">
              {teamMembers.map((m) => (
                <div
                  key={m.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0D1B1E]">
                      {m.displayName}
                      {m.uid === user?.uid && (
                        <span className="text-xs text-slate-400 font-normal"> · Anda</span>
                      )}
                    </p>
                    <p className="text-xs text-[#5D7277]">
                      {m.email} · {m.role === 'owner' ? 'Pemilik' : 'Karyawan'} ·{' '}
                      <span
                        className={
                          m.status === 'active'
                            ? 'text-emerald-700 font-medium'
                            : 'text-amber-700 font-medium'
                        }
                      >
                        {m.status === 'active' ? 'Aktif' : 'Menunggu Aktivasi'}
                      </span>
                    </p>
                  </div>
                  {isOwner && m.uid !== user?.uid && (
                    <div className="flex items-center gap-2 shrink-0">
                      {m.status === 'pending' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await updateTeamMember(m.id, { status: 'active' });
                            showToast(`Akun ${m.displayName} diaktifkan.`);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Aktifkan
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMember(m);
                          setEditMemberName(m.displayName);
                          setEditMemberBranch(m.branchId || '');
                        }}
                        className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-md"
                        title="Edit anggota"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMemberToDelete(m)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                        title="Hapus akses"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {isOwner && teamInvites.filter((i) => i.status === 'invited').length > 0 && (
            <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E2E8EA]">
                <h3 className="text-sm font-semibold text-[#0D1B1E]">Undangan Belum Masuk</h3>
              </div>
              <div className="divide-y divide-[#EDF2F3]">
                {teamInvites
                  .filter((i) => i.status === 'invited')
                  .map((inv) => (
                    <div
                      key={inv.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#0D1B1E]">{inv.displayName}</p>
                        <p className="text-xs text-[#5D7277]">{inv.email}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingInvite(inv);
                            setEditInviteName(inv.displayName);
                            setEditInviteBranch(inv.branchId || '');
                          }}
                          className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-md"
                          title="Edit undangan"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setInviteToDelete(inv)}
                          className="text-xs text-red-600 hover:underline"
                        >
                          Batalkan
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* DAFTAR HARGA */}
      {subTab === 'layanan' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#0D1B1E]">Katalog Tarif Layanan</h2>
              <p className="text-xs text-[#5D7277]">
                Layanan aktif akan tampil sebagai tombol tambah cepat saat membuat pesanan.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddSvc}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Tambah Layanan
            </button>
          </div>

          <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
            {servicePrices.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#5D7277]">
                Belum ada tarif khusus. Sistem menggunakan daftar layanan standar sementara.
              </div>
            ) : (
              <div className="divide-y divide-[#EDF2F3]">
                {servicePrices.map((s) => (
                  <div
                    key={s.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm"
                  >
                    <div>
                      <p className="font-medium text-[#0D1B1E]">{s.name}</p>
                      <p className="text-xs text-[#5D7277] tabular-nums">
                        Estimasi {s.durationHours} jam · {s.isActive ? 'Aktif' : 'Nonaktif'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono font-semibold tabular-nums text-[#0D1B1E]">
                        {formatRupiah(s.price)} / {s.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditSvc(s)}
                        className="p-1.5 text-[#5D7277] hover:bg-slate-100 rounded-md"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => setServiceToDelete(s)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                          title="Hapus layanan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TEMPLATE WHATSAPP */}
      {subTab === 'whatsapp' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-5 max-w-2xl"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white border border-[#E2E8EA] p-0.5 flex items-center justify-center shrink-0">
              <Image
                src={BRAND_LOGO_PATH}
                alt="Logo A Laundry"
                width={40}
                height={36}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0D1B1E]">
                Pengaturan Notifikasi WhatsApp Otomatis
              </h2>
              <p className="text-xs text-[#5D7277] mt-0.5">
                Variabel yang tersedia: <code className="font-mono">{'{nama}'}</code>,{' '}
                <code className="font-mono">{'{bisnis}'}</code>,{' '}
                <code className="font-mono">{'{cabang}'}</code>,{' '}
                <code className="font-mono">{'{kode}'}</code>,{' '}
                <code className="font-mono">{'{ringkasan}'}</code>,{' '}
                <code className="font-mono">{'{total}'}</code>,{' '}
                <code className="font-mono">{'{status_bayar}'}</code>,{' '}
                <code className="font-mono">{'{sisa_info}'}</code>,{' '}
                <code className="font-mono">{'{jam_buka}'}</code>,{' '}
                <code className="font-mono">{'{tagline}'}</code>
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Nama Usaha pada Nota &amp; WA</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessNameDraft(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
            <p className="text-[11px] font-medium tracking-wide text-[#0F766E]">
              Tagline aktif: more than just clean
            </p>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={autoPromptWa}
              onChange={(e) => setAutoPromptWaDraft(e.target.checked)}
              className="w-4 h-4 accent-[#0F766E] rounded"
            />
            <span>Otomatis buka dialog kirim WhatsApp saat status pesanan diubah ke Selesai</span>
          </label>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">
              Template Pesan Cucian Selesai
            </label>
            <textarea
              rows={6}
              value={waReady}
              onChange={(e) => setWaReadyDraft(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">
              Template Kirim Nota / Kwitansi
            </label>
            <textarea
              rows={6}
              value={waReceipt}
              onChange={(e) => setWaReceiptDraft(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg"
          >
            <Save className="w-4 h-4" />
            {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </form>
      )}

      {/* Branch Modal */}
      <AnimatePresence>
        {branchModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50"
            onClick={() => setBranchModalOpen(false)}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveBranch}
              className="w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#0D1B1E]">
                  {editingBranch ? 'Edit Cabang' : 'Tambah Cabang Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => setBranchModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2 space-y-1">
                    <label className="text-xs font-medium text-slate-700">Nama Cabang</label>
                    <input
                      type="text"
                      required
                      value={bName}
                      onChange={(e) => setBName(e.target.value)}
                      placeholder="A Laundry Kemang"
                      className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700">Kode</label>
                    <input
                      type="text"
                      required
                      maxLength={10}
                      value={bCode}
                      onChange={(e) => setBCode(e.target.value.toUpperCase())}
                      placeholder="KMG"
                      className="w-full px-3 py-2 text-sm font-mono uppercase border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Alamat Lengkap</label>
                  <textarea
                    rows={2}
                    required
                    value={bAddress}
                    onChange={(e) => setBAddress(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700">No. WA / Telp</label>
                    <input
                      type="tel"
                      required
                      value={bPhone}
                      onChange={(e) => setBPhone(e.target.value)}
                      placeholder="0812..."
                      className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700">Jam Buka</label>
                    <input
                      type="text"
                      required
                      value={bHours}
                      onChange={(e) => setBHours(e.target.value)}
                      placeholder="08:00 - 21:00"
                      className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Penanggung Jawab</label>
                  <input
                    type="text"
                    required
                    value={bManager}
                    onChange={(e) => setBManager(e.target.value)}
                    placeholder="Nama kepala cabang"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBranchModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingBranch}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg"
                >
                  {savingBranch ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Service Price Modal */}
      <AnimatePresence>
        {svcModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50"
            onClick={() => setSvcModalOpen(false)}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveSvc}
              className="w-full max-w-sm bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#0D1B1E]">
                  {editingSvc ? 'Edit Layanan' : 'Tambah Layanan'}
                </h3>
                <button
                  type="button"
                  onClick={() => setSvcModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Nama Layanan</label>
                  <input
                    type="text"
                    required
                    value={sName}
                    onChange={(e) => setSName(e.target.value)}
                    placeholder="Cuci Komplit Express"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700">Satuan</label>
                    <select
                      value={sUnit}
                      onChange={(e) => setSUnit(e.target.value as ServiceUnit)}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg"
                    >
                      <option value="kg">kg</option>
                      <option value="pcs">pcs</option>
                      <option value="pasang">pasang</option>
                      <option value="set">set</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700">Harga (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={sPrice}
                      onChange={(e) => setSPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8EA] rounded-lg"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Estimasi (Jam)</label>
                  <input
                    type="number"
                    min="1"
                    max="720"
                    value={sHours}
                    onChange={(e) => setSHours(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8EA] rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSvcModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingSvc}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg"
                >
                  {savingSvc ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Team Member Modal */}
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
              onSubmit={async (e) => {
                e.preventDefault();
                if (editMemberName.trim().length < 2) {
                  showToast('Nama anggota minimal 2 huruf.', 'error');
                  return;
                }
                setSavingMember(true);
                try {
                  await updateTeamMember(editingMember.id, {
                    displayName: editMemberName.trim(),
                    branchId: editMemberBranch,
                  });
                  showToast(`Data ${editMemberName.trim()} diperbarui.`);
                  setEditingMember(null);
                } catch {
                  showToast('Gagal memperbarui anggota.', 'error');
                } finally {
                  setSavingMember(false);
                }
              }}
              className="w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#0D1B1E]">Edit Anggota Tim</h3>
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
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Cabang Tugas</label>
                  <select
                    value={editMemberBranch}
                    onChange={(e) => setEditMemberBranch(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg"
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
                  onClick={() => setEditingMember(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg"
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
              onSubmit={async (e) => {
                e.preventDefault();
                if (editInviteName.trim().length < 2) {
                  showToast('Nama karyawan minimal 2 huruf.', 'error');
                  return;
                }
                setSavingInvite(true);
                try {
                  await updateTeamInvite(editingInvite.id, {
                    displayName: editInviteName.trim(),
                    branchId: editInviteBranch,
                  });
                  showToast(`Undangan ${editingInvite.email} diperbarui.`);
                  setEditingInvite(null);
                } catch {
                  showToast('Gagal memperbarui undangan.', 'error');
                } finally {
                  setSavingInvite(false);
                }
              }}
              className="w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#0D1B1E]">Edit Undangan Karyawan</h3>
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
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Cabang Tugas</label>
                  <select
                    value={editInviteBranch}
                    onChange={(e) => setEditInviteBranch(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg"
                  >
                    <option value="">Semua Cabang</option>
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
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg"
                >
                  {savingInvite ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmations */}
      <ConfirmDeleteModal
        open={Boolean(branchToDelete)}
        title="Hapus Cabang"
        description="Cabang ini akan dihapus permanen dari daftar cabang aktif. Pastikan tidak ada transaksi berjalan yang masih menggunakan cabang ini."
        details={
          branchToDelete
            ? [
                { label: 'Nama Cabang', value: branchToDelete.name },
                { label: 'Kode', value: branchToDelete.code, mono: true },
                { label: 'Penanggung Jawab', value: branchToDelete.managerName },
              ]
            : []
        }
        confirmLabel="Hapus Cabang"
        onConfirm={async () => {
          if (!branchToDelete) return;
          try {
            await deleteBranch(branchToDelete.id);
            showToast(`Cabang ${branchToDelete.name} dihapus.`);
          } catch {
            showToast('Gagal menghapus cabang.', 'error');
          }
        }}
        onClose={() => setBranchToDelete(null)}
      />

      <ConfirmDeleteModal
        open={Boolean(serviceToDelete)}
        title="Hapus Tarif Layanan"
        description="Tarif layanan ini akan dihapus dari katalog tambah cepat pesanan."
        details={
          serviceToDelete
            ? [
                { label: 'Nama Layanan', value: serviceToDelete.name },
                {
                  label: 'Harga',
                  value: `${formatRupiah(serviceToDelete.price)} / ${serviceToDelete.unit}`,
                  mono: true,
                },
              ]
            : []
        }
        confirmLabel="Hapus Layanan"
        onConfirm={async () => {
          if (!serviceToDelete) return;
          try {
            await deleteServicePrice(serviceToDelete.id);
            showToast(`Layanan ${serviceToDelete.name} dihapus.`);
          } catch {
            showToast('Gagal menghapus layanan.', 'error');
          }
        }}
        onClose={() => setServiceToDelete(null)}
      />

      <ConfirmDeleteModal
        open={Boolean(memberToDelete)}
        title="Hapus Akses Anggota"
        description="Akses akun Google karyawan ini akan dicabut permanen dari sistem."
        details={
          memberToDelete
            ? [
                { label: 'Nama', value: memberToDelete.displayName },
                { label: 'Email', value: memberToDelete.email },
              ]
            : []
        }
        confirmLabel="Hapus Akses"
        onConfirm={async () => {
          if (!memberToDelete) return;
          try {
            await removeTeamMember(memberToDelete.id);
            showToast(`Akses ${memberToDelete.displayName} dicabut.`);
          } catch {
            showToast('Gagal mencabut akses anggota.', 'error');
          }
        }}
        onClose={() => setMemberToDelete(null)}
      />

      <ConfirmDeleteModal
        open={Boolean(inviteToDelete)}
        title="Batalkan Undangan"
        description="Undangan email ini akan dihapus dan tidak otomatis aktif saat login."
        details={
          inviteToDelete
            ? [
                { label: 'Nama', value: inviteToDelete.displayName },
                { label: 'Email', value: inviteToDelete.email },
              ]
            : []
        }
        confirmLabel="Ya, Batalkan"
        onConfirm={async () => {
          if (!inviteToDelete) return;
          try {
            await removeTeamInvite(inviteToDelete.id);
            showToast('Undangan dibatalkan.');
          } catch {
            showToast('Gagal membatalkan undangan.', 'error');
          }
        }}
        onClose={() => setInviteToDelete(null)}
      />
    </div>
  );
}
