'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Tags,
  Sparkles,
  X,
  ShieldCheck,
  Clock,
  CheckCircle2,
  CircleSlash,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BRAND_LOGO_PATH,
  BRAND_TAGLINE,
  formatRupiah,
  type ServicePrice,
  type ServiceUnit,
} from '@/lib/types';
import { servicePriceSchema } from '@/lib/validation';
import { useAuth } from './AuthContext';
import { useDashboardData } from './DashboardDataContext';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { useToast } from './ToastProvider';

const UNIT_OPTIONS: { value: ServiceUnit; label: string; shortLabel: string }[] = [
  { value: 'kg', label: 'Kiloan (kg)', shortLabel: 'Kiloan' },
  { value: 'pcs', label: 'Satuan (pcs)', shortLabel: 'Satuan' },
  { value: 'pasang', label: 'Pasang (pasang)', shortLabel: 'Pasang' },
  { value: 'set', label: 'Set (set)', shortLabel: 'Set' },
];

const UNIT_LABEL_MAP: Record<ServiceUnit, string> = {
  kg: 'Kiloan (kg)',
  pcs: 'Satuan (pcs)',
  pasang: 'Pasang',
  set: 'Set',
};

function formatDurationEstimate(hours: number): string {
  if (hours >= 24 && hours % 24 === 0) {
    const days = hours / 24;
    return `${days} hari (${hours} jam)`;
  }
  return `${hours} jam`;
}

export function ServicesView({ embedded = false }: { embedded?: boolean }) {
  const { isOwner } = useAuth();
  const { servicePrices, saveServicePrice, deleteServicePrice, seedDefaultServices } =
    useDashboardData();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [unitFilter, setUnitFilter] = useState<'all' | ServiceUnit>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServicePrice | null>(null);
  const [serviceToDelete, setServiceToDelete] = useState<ServicePrice | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<ServiceUnit>('kg');
  const [price, setPrice] = useState<string>('8000');
  const [durationHours, setDurationHours] = useState<string>('48');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => {
    const total = servicePrices.length;
    const active = servicePrices.filter((s) => s.isActive).length;
    if (total === 0) {
      return { total: 0, active: 0, minPrice: 0, maxPrice: 0 };
    }
    const prices = servicePrices.map((s) => s.price);
    return {
      total,
      active,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
    };
  }, [servicePrices]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...servicePrices]
      .filter((s) => {
        if (unitFilter !== 'all' && s.unit !== unitFilter) return false;
        if (q && !s.name.toLowerCase().includes(q) && !UNIT_LABEL_MAP[s.unit].toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        return a.name.localeCompare(b.name, 'id');
      });
  }, [servicePrices, searchQuery, unitFilter]);

  if (!isOwner) {
    return (
      <div className="bg-white border border-[#E2E8EA] rounded-xl p-8 text-center space-y-2.5 max-w-lg mx-auto my-6">
        <div className="w-11 h-11 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center mx-auto">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <h2 className="text-base font-semibold text-[#0D1B1E]">Halaman Khusus Pemilik</h2>
        <p className="text-sm text-[#5D7277] leading-relaxed">
          Pengaturan nama, jenis, dan harga layanan hanya dapat diakses oleh pemilik atau admin
          utama A Laundry.
        </p>
      </div>
    );
  }

  const openAddModal = () => {
    setEditingService(null);
    setName('');
    setUnit('kg');
    setPrice('8000');
    setDurationHours('48');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (svc: ServicePrice) => {
    setEditingService(svc);
    setName(svc.name);
    setUnit(svc.unit);
    setPrice(String(svc.price));
    setDurationHours(String(svc.durationHours));
    setIsActive(svc.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(price);
    const numericHours = Number(durationHours);

    const parsed = servicePriceSchema.safeParse({
      name,
      unit,
      price: Number.isFinite(numericPrice) ? numericPrice : -1,
      durationHours: Number.isFinite(numericHours) ? numericHours : 0,
      isActive,
    });

    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa kembali data layanan.', 'error');
      return;
    }

    setSaving(true);
    try {
      await saveServicePrice(editingService?.id || null, parsed.data);
      showToast(
        editingService
          ? `Layanan "${parsed.data.name}" berhasil diperbarui.`
          : `Layanan "${parsed.data.name}" berhasil ditambahkan.`
      );
      setModalOpen(false);
    } catch {
      showToast('Gagal menyimpan jenis layanan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (svc: ServicePrice) => {
    setTogglingId(svc.id);
    try {
      await saveServicePrice(svc.id, {
        name: svc.name,
        unit: svc.unit,
        price: svc.price,
        durationHours: svc.durationHours,
        isActive: !svc.isActive,
      });
      showToast(
        `Layanan "${svc.name}" ${!svc.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
      );
    } catch {
      showToast('Gagal mengubah status layanan.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      const count = await seedDefaultServices();
      if (count > 0) {
        showToast(`${count} template layanan standar berhasil ditambahkan.`);
      }
    } catch {
      showToast('Gagal mengisi template layanan standar.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {!embedded && (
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
          )}
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#0D1B1E] truncate">
              {embedded ? 'Katalog Jenis Layanan & Tarif' : 'Jenis Layanan A Laundry'}
            </h2>
            {!embedded && (
              <p className="text-[11px] font-medium tracking-wide text-[#0F766E]">
                {BRAND_TAGLINE}
              </p>
            )}
            <p className="text-xs text-[#5D7277] mt-0.5">
              Tambah, ubah, atau hapus nama, jenis/satuan, harga, dan estimasi selesai layanan.
              Layanan aktif otomatis muncul saat membuat atau mengedit pesanan.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Layanan
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8EA] rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#5D7277]">Total Jenis Layanan</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#0D1B1E] mt-1">
              {stats.total}
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#F4F7F7] text-[#0F766E] flex items-center justify-center shrink-0">
            <Tags className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#5D7277]">Layanan Aktif</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
              {stats.active}
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E2E8EA] rounded-xl p-4">
          <p className="text-xs font-medium text-[#5D7277]">Rentang Harga</p>
          <p className="text-lg font-bold font-mono tabular-nums text-[#0D1B1E] mt-1.5 truncate">
            {stats.total === 0
              ? '—'
              : stats.minPrice === stats.maxPrice
                ? formatRupiah(stats.minPrice)
                : `${formatRupiah(stats.minPrice)} – ${formatRupiah(stats.maxPrice)}`}
          </p>
        </div>
      </div>

      {/* Empty State vs Toolbar & Table */}
      {servicePrices.length === 0 ? (
        <div className="bg-white border border-[#E2E8EA] rounded-xl p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center mx-auto">
            <Tags className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-base font-semibold text-[#0D1B1E]">
              Belum Ada Jenis Layanan Tersimpan
            </h3>
            <p className="text-sm text-[#5D7277] leading-relaxed">
              Saat ini formulir pesanan menggunakan daftar layanan standar sementara. Anda dapat
              mengisi template standar sekali klik agar bisa langsung diedit, atau tambah layanan
              secara manual.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDefaults}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              {seeding ? 'Mengisi Template...' : 'Isi Template Layanan Standar'}
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0D1B1E] bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Tambah Layanan Manual
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
          {/* Toolbar */}
          <div className="p-4 border-b border-[#E2E8EA] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative w-full lg:max-w-xs">
              <Search className="w-4 h-4 text-[#5D7277] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama layanan..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg text-[#0D1B1E] placeholder:text-[#5D7277] focus:outline-none focus:bg-white focus:border-[#0F766E] transition-colors"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setUnitFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  unitFilter === 'all'
                    ? 'bg-white text-[#0D1B1E] shadow-xs'
                    : 'text-slate-600 hover:text-[#0D1B1E]'
                }`}
              >
                Semua ({servicePrices.length})
              </button>
              {UNIT_OPTIONS.map((opt) => {
                const count = servicePrices.filter((s) => s.unit === opt.value).length;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setUnitFilter(opt.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      unitFilter === opt.value
                        ? 'bg-white text-[#0D1B1E] shadow-xs'
                        : 'text-slate-600 hover:text-[#0D1B1E]'
                    }`}
                  >
                    {opt.shortLabel} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Table */}
          {filteredServices.length === 0 ? (
            <div className="p-10 text-center space-y-1.5">
              <p className="text-sm font-medium text-[#0D1B1E]">Tidak ada layanan yang cocok</p>
              <p className="text-xs text-[#5D7277]">
                Ubah kata kunci pencarian atau pilih filter jenis layanan lain.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFB] border-b border-[#E2E8EA] text-xs font-semibold text-[#5D7277]">
                    <th className="px-5 py-3">Nama Layanan</th>
                    <th className="px-5 py-3">Jenis / Satuan</th>
                    <th className="px-5 py-3 text-right">Harga</th>
                    <th className="px-5 py-3">Estimasi</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F3]">
                  {filteredServices.map((svc) => (
                    <tr
                      key={svc.id}
                      className={`hover:bg-[#F8FAFB] transition-colors ${
                        !svc.isActive ? 'opacity-70' : ''
                      }`}
                    >
                      <td className="px-5 py-3.5 font-medium text-[#0D1B1E]">{svc.name}</td>
                      <td className="px-5 py-3.5 text-[#5D7277] whitespace-nowrap">
                        {UNIT_LABEL_MAP[svc.unit]}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold tabular-nums text-[#0D1B1E] whitespace-nowrap">
                        {formatRupiah(svc.price)}{' '}
                        <span className="text-xs font-normal text-[#5D7277]">/ {svc.unit}</span>
                      </td>
                      <td className="px-5 py-3.5 text-[#5D7277] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-[#8DA4A9]" />
                          {formatDurationEstimate(svc.durationHours)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={togglingId === svc.id}
                          onClick={() => handleToggleActive(svc)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors disabled:opacity-50 ${
                            svc.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                          }`}
                          title="Klik untuk ubah status aktif"
                        >
                          {svc.isActive ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <CircleSlash className="w-3.5 h-3.5" />
                          )}
                          {svc.isActive ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(svc)}
                            className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-md transition-colors"
                            title="Edit layanan"
                            aria-label={`Edit ${svc.name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setServiceToDelete(svc)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            title="Hapus layanan"
                            aria-label={`Hapus ${svc.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50 backdrop-blur-[1px]"
            onClick={() => {
              if (!saving) setModalOpen(false);
            }}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.98, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSave}
              className="w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[#E2E8EA] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-white border border-[#E2E8EA] p-0.5 flex items-center justify-center shrink-0">
                    <Image
                      src={BRAND_LOGO_PATH}
                      alt="Logo A Laundry"
                      width={32}
                      height={29}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#0D1B1E]">
                      {editingService ? 'Edit Jenis Layanan' : 'Tambah Jenis Layanan'}
                    </h3>
                    <p className="text-[11px] font-medium tracking-wide text-[#0F766E]">
                      {BRAND_TAGLINE}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md disabled:opacity-50"
                  aria-label="Tutup form"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="svc-name" className="block text-xs font-medium text-slate-700">
                    Nama Layanan
                  </label>
                  <input
                    id="svc-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Cuci Komplit Express"
                    className="w-full px-3 py-2.5 text-sm border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label htmlFor="svc-unit" className="block text-xs font-medium text-slate-700">
                      Jenis / Satuan
                    </label>
                    <select
                      id="svc-unit"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value as ServiceUnit)}
                      className="w-full px-3 py-2.5 text-sm bg-white border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                    >
                      {UNIT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="svc-price" className="block text-xs font-medium text-slate-700">
                      Harga (Rp)
                    </label>
                    <input
                      id="svc-price"
                      type="number"
                      required
                      min="0"
                      max="100000000"
                      step="500"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="svc-hours" className="block text-xs font-medium text-slate-700">
                    Estimasi Selesai (Jam)
                  </label>
                  <input
                    id="svc-hours"
                    type="number"
                    required
                    min="1"
                    max="720"
                    value={durationHours}
                    onChange={(e) => setDurationHours(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono tabular-nums border border-[#E2E8EA] rounded-lg text-[#0D1B1E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                  />
                  <p className="text-[11px] text-[#5D7277]">
                    Contoh: 6 jam untuk express, 24 jam (1 hari), 48 jam (2 hari), 72 jam (3 hari).
                  </p>
                </div>

                <label className="flex items-start gap-2.5 pt-1 text-sm text-[#0D1B1E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#0F766E] rounded"
                  />
                  <span>
                    <span className="font-medium block leading-tight">
                      Layanan aktif
                    </span>
                    <span className="text-xs text-[#5D7277]">
                      Tampil sebagai pilihan tambah cepat di Pesanan Baru &amp; Edit Pesanan.
                    </span>
                  </span>
                </label>
              </div>

              <div className="px-6 py-4 bg-[#F4F7F7] border-t border-[#E2E8EA] flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] hover:bg-slate-50 rounded-lg disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : editingService ? 'Simpan Perubahan' : 'Simpan Layanan'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(serviceToDelete)}
        title="Hapus Jenis Layanan"
        description="Layanan ini akan dihapus permanen dari katalog. Pesanan yang sudah tercatat sebelumnya tidak akan berubah."
        details={
          serviceToDelete
            ? [
                { label: 'Nama Layanan', value: serviceToDelete.name },
                { label: 'Jenis / Satuan', value: UNIT_LABEL_MAP[serviceToDelete.unit] },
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
            showToast(`Layanan "${serviceToDelete.name}" berhasil dihapus.`);
          } catch {
            showToast('Gagal menghapus layanan.', 'error');
          }
        }}
        onClose={() => setServiceToDelete(null)}
      />
    </div>
  );
}
