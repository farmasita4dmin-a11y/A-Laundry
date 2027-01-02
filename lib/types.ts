import type { Timestamp } from 'firebase/firestore';

export type OrderStatus =
  | 'diterima'
  | 'dicuci'
  | 'dikeringkan'
  | 'disetrika'
  | 'selesai'
  | 'diambil';

export type PaymentStatus = 'belum_bayar' | 'dp' | 'lunas';
export type PaymentMethod = 'tunai' | 'qris' | 'transfer';
export type ServiceUnit = 'kg' | 'pcs' | 'pasang' | 'set';
export type UserRole = 'owner' | 'staff';
export type MemberStatus = 'active' | 'pending';
export type AttendanceStatus = 'hadir' | 'selesai';

export interface OrderItem {
  name: string;
  unit: ServiceUnit;
  qty: number;
  price: number;
  subtotal: number;
}

export interface Branch {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  managerName: string;
  openHours: string;
  isActive: boolean;
  createdByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  branchId: string;
  notes: string;
  totalOrders: number;
  totalSpent: number;
  createdByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LaundryOrder {
  id: string;
  orderCode: string;
  branchId: string;
  branchName: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: OrderItem[];
  totalQtyLabel: string;
  totalWeightKg: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  estimatedFinish: string;
  orderDate: string;
  orderMonth: string;
  notes: string;
  waNotified: boolean;
  createdByUid: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OrderTracking {
  orderCode: string;
  branchId: string;
  branchName: string;
  status: OrderStatus;
  totalQtyLabel: string;
  estimatedFinish: string;
  createdByUid: string;
  updatedAt?: Timestamp | null;
}

export interface TeamMember {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  branchId: string;
  status: MemberStatus;
  inviteKey: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TeamInvite {
  id: string;
  email: string;
  displayName: string;
  branchId: string;
  status: 'invited' | 'claimed';
  invitedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ServicePrice {
  id: string;
  name: string;
  unit: ServiceUnit;
  price: number;
  durationHours: number;
  isActive: boolean;
  createdByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AppSetting {
  businessName: string;
  autoPromptWa: boolean;
  waTemplateReady: string;
  waTemplateReceipt: string;
  updatedByUid: string;
  updatedAt?: Timestamp | null;
}

export interface AttendanceRecord {
  id: string;
  employeeKey?: string;
  employeeUid: string;
  employeeName: string;
  employeeEmail: string;
  branchId: string;
  branchName: string;
  date: string;
  month: string;
  checkInTime: string;
  checkOutTime: string;
  durationMinutes: number;
  status: AttendanceStatus;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BranchEmployee {
  id: string;
  name: string;
  branchId: string;
  branchName: string;
  roleLabel: string;
  isActive: boolean;
  createdByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface EmployeeOption {
  key: string;
  name: string;
  roleLabel: string;
}

export const ORDER_STATUS_LIST: {
  key: OrderStatus;
  label: string;
  shortLabel: string;
  description: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
}[] = [
  {
    key: 'diterima',
    label: 'Diterima',
    shortLabel: 'Diterima',
    description: 'Cucian masuk & sudah dicatat',
    textColor: 'text-slate-700',
    bgColor: 'bg-slate-100',
    borderColor: 'border-slate-300',
  },
  {
    key: 'dicuci',
    label: 'Dicuci',
    shortLabel: 'Dicuci',
    description: 'Sedang dalam proses pencucian',
    textColor: 'text-teal-700',
    bgColor: 'bg-teal-50',
    borderColor: 'border-teal-200',
  },
  {
    key: 'dikeringkan',
    label: 'Dikeringkan',
    shortLabel: 'Pengeringan',
    description: 'Tahap pengeringan mesin/angin',
    textColor: 'text-cyan-700',
    bgColor: 'bg-cyan-50',
    borderColor: 'border-cyan-200',
  },
  {
    key: 'disetrika',
    label: 'Disetrika',
    shortLabel: 'Setrika',
    description: 'Disetrika & dikemas rapi',
    textColor: 'text-amber-700',
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
  },
  {
    key: 'selesai',
    label: 'Selesai',
    shortLabel: 'Siap Diambil',
    description: 'Siap diambil & notif WA siap kirim',
    textColor: 'text-emerald-700',
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200',
  },
  {
    key: 'diambil',
    label: 'Diambil',
    shortLabel: 'Diambil',
    description: 'Telah diambil oleh pelanggan',
    textColor: 'text-zinc-600',
    bgColor: 'bg-zinc-100',
    borderColor: 'border-zinc-200',
  },
];

export const ORDER_STATUS_MAP = Object.fromEntries(
  ORDER_STATUS_LIST.map((s) => [s.key, s])
) as Record<OrderStatus, (typeof ORDER_STATUS_LIST)[number]>;

export function getNextStatus(current: OrderStatus): OrderStatus | null {
  const idx = ORDER_STATUS_LIST.findIndex((s) => s.key === current);
  if (idx === -1 || idx >= ORDER_STATUS_LIST.length - 1) return null;
  return ORDER_STATUS_LIST[idx + 1].key;
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  belum_bayar: 'Belum Bayar',
  dp: 'DP / Sebagian',
  lunas: 'Lunas',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  tunai: 'Tunai',
  qris: 'QRIS',
  transfer: 'Transfer Bank',
};

export const BRAND_LOGO_PATH = '/assets/aistudio/Winking_Laundry_Hanger_Mascot_94726584.png';
export const BRAND_TAGLINE = 'more than just clean';
export const RECEIPT_POWERED_BY = 'ALaundry powered by. bit.ly/benzapp';

export const DEFAULT_WA_TEMPLATES = {
  businessName: 'A Laundry',
  autoPromptWa: true,
  waTemplateReady:
    'Halo Kak *{nama}*,\n\nCucian Anda di *{bisnis}* (_{tagline}_) — *{cabang}* dengan kode nota *{kode}* telah *SELESAI* dan siap diambil.\n\nRingkasan: {ringkasan}\nTotal: *{total}*\nStatus bayar: {status_bayar}{sisa_info}\nJam operasional: {jam_buka}\n\nTerima kasih telah mempercayakan cucian Anda kepada kami!',
  waTemplateReceipt:
    '*{bisnis}*\n_{tagline}_\nCabang: {cabang}\nNota Pesanan: *{kode}*\nTanggal: {tanggal}\nEstimasi Selesai: {estimasi}\nKasir: {kasir}\n\nPelanggan: {nama}\nRincian:\n{rincian}\nTotal: *{total}*\nDibayar: {dibayar} ({metode})\nStatus Bayar: *{status_bayar}*{sisa_info}\nStatus Pengerjaan: {status}\n\nTerima kasih!',
};

export const DEFAULT_SERVICE_PRESETS: {
  name: string;
  unit: ServiceUnit;
  price: number;
  durationHours: number;
}[] = [
  { name: 'Cuci Komplit Reguler', unit: 'kg', price: 8000, durationHours: 48 },
  { name: 'Cuci Komplit Express', unit: 'kg', price: 14000, durationHours: 6 },
  { name: 'Cuci Kering Lipat', unit: 'kg', price: 6000, durationHours: 24 },
  { name: 'Setrika Saja', unit: 'kg', price: 5000, durationHours: 24 },
  { name: 'Bedcover / Selimut', unit: 'pcs', price: 25000, durationHours: 72 },
  { name: 'Jas / Blazer Dry Clean', unit: 'pcs', price: 35000, durationHours: 72 },
  { name: 'Cuci Sepatu', unit: 'pasang', price: 30000, durationHours: 72 },
];

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(value || 0));
}

export function formatDateIndo(dateStr: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatMonthIndo(monthStr: string): string {
  if (!monthStr || monthStr.length !== 7) return monthStr;
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthStr(): string {
  return getTodayDateStr().slice(0, 7);
}

export function getCurrentTimeStr(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function calculateDurationMinutes(checkInTime: string, checkOutTime: string): number {
  const [inH, inM] = checkInTime.split(':').map(Number);
  const [outH, outM] = checkOutTime.split(':').map(Number);
  if ([inH, inM, outH, outM].some((n) => Number.isNaN(n))) return 0;
  const start = inH * 60 + inM;
  const end = outH * 60 + outM;
  if (end >= start) return Math.min(1440, end - start);
  return Math.min(1440, 24 * 60 - start + end);
}

export function formatDurationLabel(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes || 0));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} mnt`;
  if (m === 0) return `${h} jam`;
  return `${h}j ${m}m`;
}

export function buildAttendanceId(employeeKey: string, dateStr: string): string {
  const safeKey = employeeKey.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 96) || 'emp';
  return `${safeKey}_${dateStr}`;
}

export function generateOrderCode(branchCode = 'AL'): string {
  const cleanCode = branchCode.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4) || 'AL';
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `${cleanCode}-${yy}${mm}${dd}-${rand}`;
}

export function normalizeWaPhone(raw: string): string {
  let digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith('8')) {
    digits = `62${digits}`;
  }
  return digits;
}

export function emailToInviteKey(email: string): string {
  const cleaned = email
    .trim()
    .toLowerCase()
    .replace(/@/g, '_at_')
    .replace(/\./g, '_dot_')
    .replace(/[^a-z0-9_\-]/g, '_');
  return cleaned.slice(0, 120);
}

export function summarizeItemsQty(items: OrderItem[]): {
  totalQtyLabel: string;
  totalWeightKg: number;
} {
  let kg = 0;
  let pcs = 0;
  for (const item of items) {
    if (item.unit === 'kg') kg += Number(item.qty) || 0;
    else pcs += Number(item.qty) || 0;
  }
  const parts: string[] = [];
  if (kg > 0) parts.push(`${Number(kg.toFixed(1))} kg`);
  if (pcs > 0) parts.push(`${pcs} item`);
  return {
    totalQtyLabel: (parts.join(', ') || '1 item').slice(0, 60),
    totalWeightKg: Number(kg.toFixed(2)),
  };
}

export function composeReadyWaMessage(
  order: LaundryOrder,
  branch: Branch | undefined,
  settings: Partial<AppSetting> | null
): string {
  const template = settings?.waTemplateReady || DEFAULT_WA_TEMPLATES.waTemplateReady;
  const businessName = settings?.businessName || DEFAULT_WA_TEMPLATES.businessName;
  const remaining = Math.max(0, order.totalAmount - order.paidAmount);
  const sisaInfo = remaining > 0 ? `\nSisa tagihan: *${formatRupiah(remaining)}*` : '';

  const rendered = template
    .replaceAll('{nama}', order.customerName)
    .replaceAll('{bisnis}', businessName)
    .replaceAll('{tagline}', BRAND_TAGLINE)
    .replaceAll('{cabang}', order.branchName)
    .replaceAll('{kode}', order.orderCode)
    .replaceAll('{ringkasan}', order.totalQtyLabel)
    .replaceAll('{total}', formatRupiah(order.totalAmount))
    .replaceAll('{status_bayar}', PAYMENT_STATUS_LABELS[order.paymentStatus])
    .replaceAll('{sisa_info}', sisaInfo)
    .replaceAll('{jam_buka}', branch?.openHours || '08:00 - 21:00');

  let output = rendered;
  if (!output.toLowerCase().includes(BRAND_TAGLINE)) {
    output = `${output}\n\n_${businessName} — ${BRAND_TAGLINE}_`;
  }
  if (!output.toLowerCase().includes(RECEIPT_POWERED_BY.toLowerCase())) {
    output = `${output}\n\n${RECEIPT_POWERED_BY}`;
  }
  return output;
}

export function composeReceiptWaMessage(
  order: LaundryOrder,
  settings: Partial<AppSetting> | null
): string {
  const template = settings?.waTemplateReceipt || DEFAULT_WA_TEMPLATES.waTemplateReceipt;
  const businessName = settings?.businessName || DEFAULT_WA_TEMPLATES.businessName;
  const remaining = Math.max(0, order.totalAmount - order.paidAmount);
  const sisaInfo = remaining > 0 ? `\nSisa Bayar: *${formatRupiah(remaining)}*` : '';
  const itemsText = order.items
    .map(
      (item) =>
        `- ${item.name} (${item.qty} ${item.unit} x ${formatRupiah(item.price)}) = ${formatRupiah(
          item.subtotal
        )}`
    )
    .join('\n');

  const cashierName = order.createdByName || 'Kasir';
  let rendered = template
    .replaceAll('{bisnis}', businessName)
    .replaceAll('{tagline}', BRAND_TAGLINE)
    .replaceAll('{cabang}', order.branchName)
    .replaceAll('{kode}', order.orderCode)
    .replaceAll('{tanggal}', formatDateIndo(order.orderDate))
    .replaceAll('{estimasi}', order.estimatedFinish)
    .replaceAll('{kasir}', cashierName)
    .replaceAll('{nama}', order.customerName)
    .replaceAll('{rincian}', itemsText)
    .replaceAll('{total}', formatRupiah(order.totalAmount))
    .replaceAll('{dibayar}', formatRupiah(order.paidAmount))
    .replaceAll('{metode}', PAYMENT_METHOD_LABELS[order.paymentMethod])
    .replaceAll('{status_bayar}', PAYMENT_STATUS_LABELS[order.paymentStatus])
    .replaceAll('{sisa_info}', sisaInfo)
    .replaceAll('{status}', ORDER_STATUS_MAP[order.status].label);

  if (!template.includes('{kasir}')) {
    rendered = `${rendered}\n\nDicatat oleh: ${cashierName}`;
  }
  if (!rendered.toLowerCase().includes(BRAND_TAGLINE)) {
    rendered = `${rendered}\n_${businessName} — ${BRAND_TAGLINE}_`;
  }
  if (!rendered.toLowerCase().includes(RECEIPT_POWERED_BY.toLowerCase())) {
    rendered = `${rendered}\n\n${RECEIPT_POWERED_BY}`;
  }
  return rendered;
}

export function buildWaUrl(phone: string, message: string): string {
  const normalized = normalizeWaPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
