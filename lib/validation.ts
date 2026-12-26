import { z } from 'zod';

// Synced verbatim with firebase-blueprint.json constraints
export const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
export const CODE_REGEX = /^[A-Z0-9\-]+$/;
export const PHONE_REGEX = /^[0-9+\-\s]+$/;
export const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const MONTH_REGEX = /^[0-9]{4}-[0-9]{2}$/;

export const branchSchema = z.object({
  name: z.string().trim().min(2, 'Nama cabang minimal 2 karakter').max(100),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Kode cabang minimal 2 karakter')
    .max(10, 'Kode cabang maksimal 10 karakter')
    .regex(CODE_REGEX, 'Kode hanya boleh huruf kapital, angka, atau strip'),
  address: z.string().trim().min(5, 'Alamat minimal 5 karakter').max(300),
  phone: z
    .string()
    .trim()
    .min(6, 'Nomor telepon minimal 6 karakter')
    .max(25)
    .regex(PHONE_REGEX, 'Nomor telepon tidak valid'),
  managerName: z.string().trim().min(1, 'Nama penanggung jawab wajib diisi').max(100),
  openHours: z.string().trim().min(3, 'Jam operasional wajib diisi').max(60),
  isActive: z.boolean(),
});

export const customerSchema = z.object({
  name: z.string().trim().min(2, 'Nama pelanggan minimal 2 karakter').max(120),
  phone: z
    .string()
    .trim()
    .min(8, 'Nomor WhatsApp minimal 8 digit')
    .max(25)
    .regex(PHONE_REGEX, 'Format nomor WhatsApp hanya angka, +, -, atau spasi'),
  address: z.string().trim().max(300),
  branchId: z.string().trim().min(1, 'Pilih cabang').max(128).regex(ID_REGEX),
  notes: z.string().trim().max(300),
});

export const orderItemSchema = z.object({
  name: z.string().trim().min(1, 'Nama item wajib diisi').max(100),
  unit: z.enum(['kg', 'pcs', 'pasang', 'set']),
  qty: z.number().positive('Jumlah harus lebih dari 0').max(10000),
  price: z.number().min(0, 'Harga tidak boleh negatif').max(100000000),
  subtotal: z.number().min(0).max(1000000000),
});

export const orderFormSchema = z.object({
  branchId: z.string().trim().min(1, 'Pilih cabang').max(128).regex(ID_REGEX),
  customerId: z.string().trim().min(1, 'Pilih pelanggan').max(128).regex(ID_REGEX),
  items: z.array(orderItemSchema).min(1, 'Tambahkan minimal 1 item cucian').max(15),
  paidAmount: z.number().min(0).max(1000000000),
  paymentMethod: z.enum(['tunai', 'qris', 'transfer']),
  estimatedFinish: z.string().trim().min(4, 'Isi estimasi selesai').max(40),
  notes: z.string().trim().max(300),
});

export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email('Masukkan alamat email Google yang valid').max(160),
  displayName: z.string().trim().min(1, 'Nama karyawan wajib diisi').max(100),
  branchId: z.string().trim().max(128),
});

export const servicePriceSchema = z.object({
  name: z.string().trim().min(2, 'Nama layanan minimal 2 karakter').max(100),
  unit: z.enum(['kg', 'pcs', 'pasang', 'set']),
  price: z.number().min(0).max(100000000),
  durationHours: z.number().min(1).max(720),
  isActive: z.boolean(),
});

export const settingsSchema = z.object({
  businessName: z.string().trim().min(2).max(80),
  autoPromptWa: z.boolean(),
  waTemplateReady: z.string().trim().min(10).max(1000),
  waTemplateReceipt: z.string().trim().min(10).max(1000),
});
