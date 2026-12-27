'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  MessageCircle,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  buildWaUrl,
  formatRupiah,
  type Customer,
} from '@/lib/types';
import { customerSchema } from '@/lib/validation';
import { useAuth } from './AuthContext';
import { useDashboardData } from './DashboardDataContext';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { useToast } from './ToastProvider';

export function CustomersView() {
  const { isOwner } = useAuth();
  const {
    customers,
    branches,
    orders,
    selectedBranchId,
    isBranchLocked,
    createCustomer,
    updateCustomer,
    deleteCustomer,
  } = useDashboardData();
  const { showToast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [branchId, setBranchId] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);

  const branchMap = useMemo(
    () => Object.fromEntries(branches.map((b) => [b.id, b.name])),
    [branches]
  );

  const customerStats = useMemo(() => {
    const map: Record<string, { orders: number; spent: number }> = {};
    for (const o of orders) {
      if (!map[o.customerId]) map[o.customerId] = { orders: 0, spent: 0 };
      map[o.customerId].orders += 1;
      map[o.customerId].spent += o.totalAmount;
    }
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return customers.filter((c) => {
      if (selectedBranchId !== 'all' && c.branchId !== selectedBranchId) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
      );
    });
  }, [customers, selectedBranchId, searchTerm]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setAddress('');
    setBranchId(
      selectedBranchId !== 'all' ? selectedBranchId : branches[0]?.id || ''
    );
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setAddress(c.address);
    setBranchId(c.branchId);
    setNotes(c.notes);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveBranchId = isBranchLocked ? selectedBranchId : branchId;
    const parsed = customerSchema.safeParse({
      name,
      phone,
      address,
      branchId: effectiveBranchId,
      notes,
    });
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message || 'Periksa data pelanggan.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateCustomer(editing.id, parsed.data);
        showToast('Data pelanggan diperbarui.');
      } else {
        await createCustomer(parsed.data);
        showToast('Pelanggan baru ditambahkan.');
      }
      setModalOpen(false);
    } catch {
      showToast('Gagal menyimpan data pelanggan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!isOwner || !customerToDelete) return;
    try {
      await deleteCustomer(customerToDelete.id);
      showToast(`Pelanggan ${customerToDelete.name} dihapus.`);
    } catch {
      showToast('Gagal menghapus pelanggan.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E2E8EA] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama, no. WhatsApp, atau alamat pelanggan..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F4F7F7] border border-[#E2E8EA] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F766E]"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={branches.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Pelanggan
        </button>
      </div>

      <div className="bg-white border border-[#E2E8EA] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-medium text-[#0D1B1E]">Belum ada data pelanggan</p>
            <p className="text-xs text-[#5D7277]">
              Tambahkan pelanggan untuk mempermudah pembuatan nota dan kirim WhatsApp otomatis.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8EA] text-xs font-medium text-[#5D7277] bg-[#F4F7F7]">
                  <th className="py-3 px-5">Nama Pelanggan</th>
                  <th className="py-3 px-4">No. WhatsApp</th>
                  <th className="py-3 px-4">Alamat</th>
                  <th className="py-3 px-4">Cabang</th>
                  <th className="py-3 px-4 text-right">Pesanan</th>
                  <th className="py-3 px-4 text-right">Total Transaksi</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F3] text-sm">
                {filtered.map((c) => {
                  const st = customerStats[c.id] || {
                    orders: c.totalOrders || 0,
                    spent: c.totalSpent || 0,
                  };
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-5">
                        <p className="font-medium text-[#0D1B1E]">{c.name}</p>
                        {c.notes && (
                          <p className="text-xs text-[#5D7277] truncate max-w-[200px]">{c.notes}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700">
                        {c.phone}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px] truncate">
                        {c.address || '-'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {branchMap[c.branchId] || '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {st.orders}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-sm font-semibold tabular-nums text-[#0D1B1E]">
                        {formatRupiah(st.spent)}
                      </td>
                      <td className="py-3 px-5">
                        <div className="flex items-center justify-end gap-1">
                          <a
                            href={buildWaUrl(
                              c.phone,
                              `Halo Kak ${c.name}, terima kasih telah menjadi pelanggan setia A Laundry — more than just clean.`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md"
                            title="Chat WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="p-1.5 text-[#5D7277] hover:text-[#0D1B1E] hover:bg-slate-100 rounded-md"
                            title="Edit pelanggan"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => setCustomerToDelete(c)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                              title="Hapus pelanggan"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1618]/50"
            onClick={() => setModalOpen(false)}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSubmit}
              className="w-full max-w-md bg-white border border-[#E2E8EA] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#0D1B1E]">
                  {editing ? 'Edit Pelanggan' : 'Tambah Pelanggan'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Siti Aminah"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">No. WhatsApp</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Alamat</label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Jalan, nomor rumah, RT/RW..."
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Cabang</label>
                  <select
                    value={isBranchLocked ? selectedBranchId : branchId}
                    disabled={isBranchLocked}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8EA] rounded-lg disabled:bg-slate-50 disabled:text-slate-600 focus:outline-none focus:border-[#0F766E]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Catatan (opsional)</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Alergi pewangi tertentu, antar jemput, dll."
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EA] rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8EA] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      <ConfirmDeleteModal
        open={Boolean(customerToDelete)}
        title="Hapus Pelanggan"
        description="Data pelanggan ini akan dihapus permanen dari daftar. Riwayat nota lama tetap tersimpan."
        details={
          customerToDelete
            ? [
                { label: 'Nama Pelanggan', value: customerToDelete.name },
                { label: 'No. WhatsApp', value: customerToDelete.phone, mono: true },
                { label: 'Cabang', value: branchMap[customerToDelete.branchId] || '-' },
              ]
            : []
        }
        confirmLabel="Hapus Pelanggan"
        onConfirm={handleConfirmDelete}
        onClose={() => setCustomerToDelete(null)}
      />
    </div>
  );
}
