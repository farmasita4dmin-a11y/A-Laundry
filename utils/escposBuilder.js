/**
 * Universal ESC/POS Command Builder (Pure JavaScript, SSR-Safe)
 * Kompatibel dengan printer thermal 58mm (Xantri BT-58D, Zjiang, Panda, dll.)
 * dan 80mm (Epson, Blueprint, VSC, Star/ESC-POS compatible, dll.).
 */

export const ESC = 0x1b;
export const GS = 0x1d;
export const FS = 0x1c;
export const LF = 0x0a;

export const PAPER_CHARS = {
  '58mm': 32,
  '80mm': 48,
};

export const PAPER_PIXEL_WIDTHS = {
  '58mm': 384,
  '80mm': 576,
};

export const RECEIPT_POWERED_BY_TEXT = 'ALaundry powered by. bit.ly/benzapp';

const CHAR_REPLACEMENTS = {
  '\u00d7': 'x', // ×
  '\u2013': '-', // –
  '\u2014': '-', // —
  '\u2018': "'", // ‘
  '\u2019': "'", // ’
  '\u201c': '"', // “
  '\u201d': '"', // ”
  '\u2022': '*', // •
  '\u2026': '...', // …
  '\u00a0': ' ', // NBSP
};

/**
 * Normalisasi teks ke karakter ASCII aman agar printer thermal ekonomis
 * (seperti Xantri BT-58D) tidak mencetak simbol acak.
 * @param {string} input
 * @returns {number[]}
 */
export function encodeEscPosText(input) {
  const str = String(input ?? '');
  const bytes = [];
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    const mapped = CHAR_REPLACEMENTS[ch] ?? ch;
    for (let j = 0; j < mapped.length; j += 1) {
      const code = mapped.charCodeAt(j);
      if (code === 0x0a || code === 0x0d || (code >= 0x20 && code <= 0x7e)) {
        bytes.push(code);
      } else {
        // Fallback karakter Latin dengan aksen -> ASCII atau spasi
        const normalized = mapped[j].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const normCode = normalized.charCodeAt(0);
        bytes.push(normCode >= 0x20 && normCode <= 0x7e ? normCode : 0x20);
      }
    }
  }
  return bytes;
}

/**
 * Format angka Rupiah dalam ASCII aman untuk printer thermal.
 * @param {number} value
 * @returns {string}
 */
export function formatRupiahPlain(value) {
  const amount = Math.round(Number(value) || 0);
  const abs = Math.abs(amount);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return amount < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

/**
 * Potong & bungkus teks panjang sesuai batas karakter kertas.
 * @param {string} text
 * @param {number} maxWidth
 * @returns {string[]}
 */
export function wrapText(text, maxWidth) {
  const width = Math.max(8, maxWidth);
  const rawLines = String(text ?? '').split(/\r?\n/);
  const result = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      if (!current) {
        if (word.length <= width) {
          current = word;
        } else {
          // Pecah kata yang lebih panjang dari lebar kertas
          for (let i = 0; i < word.length; i += width) {
            const slice = word.slice(i, i + width);
            if (slice.length === width) result.push(slice);
            else current = slice;
          }
        }
      } else if (current.length + 1 + word.length <= width) {
        current = `${current} ${word}`;
      } else {
        result.push(current);
        if (word.length <= width) {
          current = word;
        } else {
          current = '';
          for (let i = 0; i < word.length; i += width) {
            const slice = word.slice(i, i + width);
            if (slice.length === width) result.push(slice);
            else current = slice;
          }
        }
      }
    }
    if (current) result.push(current);
  }
  return result;
}

/**
 * Builder perintah ESC/POS berbasis array byte (Uint8Array).
 */
export class EscPosBuilder {
  /**
   * @param {'58mm' | '80mm'} paperSize
   */
  constructor(paperSize = '58mm') {
    this.paperSize = paperSize === '80mm' ? '80mm' : '58mm';
    this.charsPerLine = PAPER_CHARS[this.paperSize];
    this.bytes = [];
  }

  /**
   * @param {'58mm' | '80mm'} paperSize
   */
  setPaperSize(paperSize) {
    this.paperSize = paperSize === '80mm' ? '80mm' : '58mm';
    this.charsPerLine = PAPER_CHARS[this.paperSize];
    return this;
  }

  /**
   * Tambah byte mentah.
   * @param {number[] | Uint8Array} data
   */
  raw(data) {
    for (let i = 0; i < data.length; i += 1) {
      this.bytes.push(data[i] & 0xff);
    }
    return this;
  }

  /**
   * Inisialisasi printer (ESC @) + reset mode kanji/mandarin (FS .) + PC437.
   */
  init() {
    this.raw([ESC, 0x40]); // ESC @
    this.raw([FS, 0x2e]); // Matikan mode Chinese character (umum di printer OEM)
    this.raw([ESC, 0x74, 0x00]); // Code page PC437 (USA/Standard)
    return this;
  }

  /**
   * Perataan teks: 'left' | 'center' | 'right'.
   * @param {'left' | 'center' | 'right'} mode
   */
  align(mode = 'left') {
    const map = { left: 0, center: 1, right: 2 };
    this.raw([ESC, 0x61, map[mode] ?? 0]);
    return this;
  }

  /**
   * Aktifkan atau matikan cetak tebal (Bold).
   * @param {boolean} enabled
   */
  bold(enabled = true) {
    this.raw([ESC, 0x45, enabled ? 1 : 0]);
    return this;
  }

  /**
   * Aktifkan atau matikan garis bawah (Underline).
   * @param {boolean} enabled
   */
  underline(enabled = true) {
    this.raw([ESC, 0x2d, enabled ? 1 : 0]);
    return this;
  }

  /**
   * Pilih Font A (normal) atau Font B (lebih kecil).
   * @param {'a' | 'b'} mode
   */
  font(mode = 'a') {
    this.raw([ESC, 0x4d, mode === 'b' ? 1 : 0]);
    return this;
  }

  /**
   * Atur ukuran huruf: 'normal' | 'double-width' | 'double-height' | 'double'.
   * @param {'normal' | 'double-width' | 'double-height' | 'double'} mode
   */
  size(mode = 'normal') {
    const map = {
      normal: 0x00,
      'double-height': 0x01,
      'double-width': 0x10,
      double: 0x11,
    };
    this.raw([GS, 0x21, map[mode] ?? 0x00]);
    return this;
  }

  /**
   * Atur spasi antar baris (dalam dots).
   * @param {number} dots
   */
  lineSpacing(dots = 28) {
    this.raw([ESC, 0x33, Math.max(0, Math.min(255, Math.round(dots)))]);
    return this;
  }

  /**
   * Kembalikan spasi baris default.
   */
  resetLineSpacing() {
    this.raw([ESC, 0x32]);
    return this;
  }

  /**
   * Tulis teks tanpa pindah baris.
   * @param {string} value
   */
  text(value) {
    return this.raw(encodeEscPosText(value));
  }

  /**
   * Tulis satu atau beberapa baris teks dengan word-wrap otomatis.
   * @param {string} value
   * @param {{ wrap?: boolean, width?: number }} [options]
   */
  println(value = '', options = {}) {
    const { wrap = true, width = this.charsPerLine } = options;
    if (!value) {
      this.bytes.push(LF);
      return this;
    }
    if (!wrap) {
      this.text(value);
      this.bytes.push(LF);
      return this;
    }
    const lines = wrapText(value, width);
    for (const line of lines) {
      this.text(line);
      this.bytes.push(LF);
    }
    return this;
  }

  /**
   * Baris dua kolom otomatis (label kiri, nilai/harga kanan).
   * @param {string} left
   * @param {string} right
   * @param {{ gap?: number }} [options]
   */
  row(left, right, options = {}) {
    const gap = options.gap ?? 1;
    const width = this.charsPerLine;
    const leftStr = String(left ?? '').trim();
    const rightStr = String(right ?? '').trim();

    if (leftStr.length + gap + rightStr.length <= width) {
      const spaces = ' '.repeat(Math.max(gap, width - leftStr.length - rightStr.length));
      this.println(`${leftStr}${spaces}${rightStr}`, { wrap: false });
      return this;
    }

    // Jika label terlalu panjang, bungkus label di baris sebelumnya
    const maxLeft = Math.max(4, width - rightStr.length - gap);
    const wrappedLeft = wrapText(leftStr, maxLeft);
    for (let i = 0; i < wrappedLeft.length - 1; i += 1) {
      this.println(wrappedLeft[i], { wrap: false });
    }
    const lastLeft = wrappedLeft[wrappedLeft.length - 1] || '';
    const spaces = ' '.repeat(Math.max(1, width - lastLeft.length - rightStr.length));
    if (lastLeft.length + spaces.length + rightStr.length <= width) {
      this.println(`${lastLeft}${spaces}${rightStr}`, { wrap: false });
    } else {
      this.println(lastLeft, { wrap: false });
      this.println(`${' '.repeat(Math.max(0, width - rightStr.length))}${rightStr}`, {
        wrap: false,
      });
    }
    return this;
  }

  /**
   * Cetak garis pemisah penuh sesuai lebar kertas.
   * @param {string} char
   */
  separator(char = '-') {
    const ch = String(char || '-')[0] || '-';
    return this.println(ch.repeat(this.charsPerLine), { wrap: false });
  }

  /**
   * Cetak garis ganda ('=').
   */
  doubleSeparator() {
    return this.separator('=');
  }

  /**
   * Gulung / feed kertas sebanyak n baris.
   * @param {number} lines
   */
  feed(lines = 1) {
    const count = Math.max(1, Math.min(20, Math.round(lines)));
    this.raw([ESC, 0x64, count]);
    return this;
  }

  /**
   * Potong kertas otomatis (GS V) — untuk printer ber-autocutter (umum di 80mm).
   * @param {'partial' | 'full'} mode
   * @param {number} feedBeforeCut
   */
  cut(mode = 'partial', feedBeforeCut = 3) {
    if (feedBeforeCut > 0) this.feed(feedBeforeCut);
    if (mode === 'full') {
      this.raw([GS, 0x56, 0x41, 0x00]); // GS V A 0 (full cut with feed)
    } else {
      this.raw([GS, 0x56, 0x42, 0x00]); // GS V B 0 (partial cut with feed)
    }
    return this;
  }

  /**
   * Buka laci kasir (Cash Drawer Kick) via perintah ESC p.
   * @param {0 | 1} pin Pin 2 (0) atau Pin 5 (1)
   * @param {number} onTime Durasi aktif (x 2ms), default 25 (50ms)
   * @param {number} offTime Durasi jeda (x 2ms), default 250 (500ms)
   */
  openCashDrawer(pin = 0, onTime = 25, offTime = 250) {
    this.raw([
      ESC,
      0x70,
      pin === 1 ? 1 : 0,
      Math.max(1, Math.min(255, Math.round(onTime))),
      Math.max(1, Math.min(255, Math.round(offTime))),
    ]);
    return this;
  }

  /**
   * Cetak QR Code native ESC/POS (GS ( k).
   * Didukung banyak printer modern 58mm/80mm (Epson, Blueprint, Panda, dll.).
   * @param {string} data
   * @param {{ moduleSize?: number, errorLevel?: 'L' | 'M' | 'Q' | 'H' }} [options]
   */
  qrCode(data, options = {}) {
    const content = String(data ?? '');
    if (!content) return this;
    const contentBytes = encodeEscPosText(content);
    const moduleSize = Math.max(2, Math.min(10, Math.round(options.moduleSize ?? 5)));
    const levelMap = { L: 48, M: 49, Q: 50, H: 51 };
    const ecLevel = levelMap[options.errorLevel] ?? 49;

    // 1. Model QR (Model 2)
    this.raw([GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00]);
    // 2. Ukuran modul
    this.raw([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, moduleSize]);
    // 3. Level koreksi error
    this.raw([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, ecLevel]);
    // 4. Simpan data QR
    const storeLen = contentBytes.length + 3;
    const pL = storeLen & 0xff;
    const pH = (storeLen >> 8) & 0xff;
    this.raw([GS, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30]);
    this.raw(contentBytes);
    // 5. Cetak simbol QR
    this.raw([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]);
    this.bytes.push(LF);
    return this;
  }

  /**
   * Konversi ImageData (HTML5 Canvas) menjadi raster bitmap ESC/POS (GS v 0).
   * Menggunakan komposit latar putih untuk PNG transparan dan opsi threshold / dithering.
   * @param {ImageData} imageData
   * @param {{ threshold?: number, dither?: boolean, invert?: boolean }} [options]
   */
  rasterImage(imageData, options = {}) {
    if (!imageData || !imageData.data || !imageData.width || !imageData.height) {
      return this;
    }
    const { width, height, data } = imageData;
    const threshold = Math.max(0, Math.min(255, options.threshold ?? 165));
    const useDither = Boolean(options.dither);
    const invert = Boolean(options.invert);

    // Hitung grayscale buffer dengan komposit latar putih untuk area transparan
    const gray = new Float32Array(width * height);
    for (let i = 0; i < width * height; i += 1) {
      const idx = i * 4;
      const alpha = data[idx + 3] / 255;
      const r = data[idx] * alpha + 255 * (1 - alpha);
      const g = data[idx + 1] * alpha + 255 * (1 - alpha);
      const b = data[idx + 2] * alpha + 255 * (1 - alpha);
      gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    }

    // Optional Floyd-Steinberg dithering untuk logo bergradasi atau foto
    if (useDither) {
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const i = y * width + x;
          const oldPixel = gray[i];
          const newPixel = oldPixel < threshold ? 0 : 255;
          const err = oldPixel - newPixel;
          gray[i] = newPixel;

          if (x + 1 < width) gray[i + 1] += (err * 7) / 16;
          if (y + 1 < height) {
            if (x - 1 >= 0) gray[i + width - 1] += (err * 3) / 16;
            gray[i + width] += (err * 5) / 16;
            if (x + 1 < width) gray[i + width + 1] += (err * 1) / 16;
          }
        }
      }
    }

    const bytesPerRow = Math.ceil(width / 8);
    const xL = bytesPerRow & 0xff;
    const xH = (bytesPerRow >> 8) & 0xff;
    const yL = height & 0xff;
    const yH = (height >> 8) & 0xff;

    // GS v 0 m xL xH yL yH d1...dk
    this.raw([GS, 0x76, 0x30, 0x00, xL, xH, yL, yH]);

    const bitmap = new Uint8Array(bytesPerRow * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const lum = gray[y * width + x];
        let isBlack = lum < threshold;
        if (invert) isBlack = !isBlack;
        if (isBlack) {
          const byteIdx = y * bytesPerRow + (x >> 3);
          const bitIdx = 7 - (x & 7);
          bitmap[byteIdx] |= 1 << bitIdx;
        }
      }
    }

    this.raw(bitmap);
    this.bytes.push(LF);
    return this;
  }

  /**
   * Konversi elemen HTMLCanvasElement ke raster bitmap GS v 0 yang otomatis
   * disesuaikan dengan lebar kertas (58mm=384px, 80mm=576px).
   * @param {HTMLCanvasElement} canvas
   * @param {{ maxWidth?: number, threshold?: number, dither?: boolean, invert?: boolean }} [options]
   */
  imageFromCanvas(canvas, options = {}) {
    if (typeof document === 'undefined' || !canvas) return this;
    const defaultMaxWidth = this.paperSize === '80mm' ? 320 : 220;
    const maxAllowed = PAPER_PIXEL_WIDTHS[this.paperSize];
    const targetMaxWidth = Math.min(maxAllowed, options.maxWidth ?? defaultMaxWidth);

    const scale = canvas.width > targetMaxWidth ? targetMaxWidth / canvas.width : 1;
    // Lebar dibulatkan ke kelipatan 8 agar alignment bitmap stabil di semua firmware
    const targetWidth = Math.max(8, Math.floor((canvas.width * scale) / 8) * 8);
    const targetHeight = Math.max(1, Math.round(canvas.height * (targetWidth / canvas.width)));

    const offscreen = document.createElement('canvas');
    offscreen.width = targetWidth;
    offscreen.height = targetHeight;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return this;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(canvas, 0, 0, targetWidth, targetHeight);

    const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    return this.rasterImage(imageData, options);
  }

  /**
   * Kembalikan array byte final untuk dikirim ke Bluetooth/Serial/USB.
   * @returns {Uint8Array}
   */
  build() {
    return new Uint8Array(this.bytes);
  }
}

/**
 * Helper async untuk memuat gambar URL (logo toko / gambar QRIS) menjadi HTMLCanvasElement.
 * Aman terhadap SSR (melempar null jika dipanggil di server).
 * @param {string} url
 * @param {{ maxWidth?: number }} [options]
 * @returns {Promise<HTMLCanvasElement | null>}
 */
export async function loadImageToCanvas(url, options = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !url) {
    return null;
  }
  const maxWidth = options.maxWidth ?? 200;

  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      try {
        const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
        const w = Math.max(8, Math.floor((img.naturalWidth * scale) / 8) * 8);
        const h = Math.max(1, Math.round(img.naturalHeight * (w / img.naturalWidth)));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas);
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Susun byte ESC/POS untuk Test Print diagnostik.
 * @param {{
 *   paperSize?: '58mm' | '80mm',
 *   printerName?: string,
 *   connectionType?: string,
 *   autoCut?: boolean,
 *   openDrawer?: boolean,
 * }} [options]
 * @returns {Uint8Array}
 */
export function buildTestReceiptBytes(options = {}) {
  const paperSize = options.paperSize === '80mm' ? '80mm' : '58mm';
  const chars = PAPER_CHARS[paperSize];
  const nowStr =
    typeof window !== 'undefined' ? new Date().toLocaleString('id-ID') : '-';

  const builder = new EscPosBuilder(paperSize)
    .init()
    .align('center')
    .bold(true)
    .size('double-height')
    .println('TEST PRINT BERHASIL')
    .size('normal')
    .bold(false)
    .println('A Laundry - more than just clean')
    .doubleSeparator()
    .align('left')
    .row('Printer', options.printerName || 'Thermal Printer')
    .row('Koneksi', (options.connectionType || 'manual').toUpperCase())
    .row('Kertas', `${paperSize} (${chars} char)`)
    .row('Waktu', nowStr)
    .separator()
    .align('left')
    .println('Rata Kiri (Left)')
    .align('center')
    .println('Rata Tengah (Center)')
    .align('right')
    .println('Rata Kanan (Right)')
    .align('left')
    .separator()
    .bold(true)
    .println('Teks Tebal / Bold OK')
    .bold(false)
    .row('Cuci Komplit 3 kg', formatRupiahPlain(24000))
    .row('Bedcover Besar 1 pcs', formatRupiahPlain(25000))
    .separator()
    .println(
      Array.from({ length: chars }, (_, i) => (i + 1) % 10).join(''),
      { wrap: false }
    )
    .doubleSeparator()
    .align('center')
    .println('Koneksi printer stabil!')
    .feed(1)
    .println(RECEIPT_POWERED_BY_TEXT)
    .feed(paperSize === '80mm' ? 3 : 4);

  if (options.openDrawer) {
    builder.openCashDrawer(0);
  }
  if (options.autoCut) {
    builder.cut('partial', 1);
  }

  return builder.build();
}

/**
 * Susun byte ESC/POS lengkap untuk struk/nota kasir & pesanan laundry.
 * Selalu menyertakan footer permanen "ALaundry powered by. bit.ly/benzapp".
 * @param {object} receipt
 * @param {{
 *   paperSize?: '58mm' | '80mm',
 *   logoCanvas?: HTMLCanvasElement | null,
 *   qrisCanvas?: HTMLCanvasElement | null,
 *   qrText?: string,
 *   autoCut?: boolean,
 *   openDrawer?: boolean,
 * }} [options]
 * @returns {Uint8Array}
 */
export function buildOrderReceiptBytes(receipt, options = {}) {
  const paperSize = options.paperSize === '80mm' ? '80mm' : '58mm';
  const businessName = receipt?.businessName || 'A Laundry';
  const tagline = receipt?.tagline || 'more than just clean';
  const items = Array.isArray(receipt?.items) ? receipt.items : [];
  const totalAmount = Number(receipt?.totalAmount) || 0;
  const paidAmount = Number(receipt?.paidAmount) || 0;
  const remaining = Math.max(0, totalAmount - paidAmount);
  const change = Math.max(0, paidAmount - totalAmount);

  const builder = new EscPosBuilder(paperSize).init().align('center');

  if (options.logoCanvas) {
    builder.imageFromCanvas(options.logoCanvas, {
      maxWidth: paperSize === '80mm' ? 240 : 180,
      threshold: 170,
      dither: false,
    });
  }

  builder
    .bold(true)
    .size('double')
    .println(businessName)
    .size('normal')
    .bold(false)
    .println(tagline);

  if (receipt?.branchName) builder.println(receipt.branchName);
  if (receipt?.branchAddress) builder.println(receipt.branchAddress);
  if (receipt?.branchPhone || receipt?.openHours) {
    const contactParts = [];
    if (receipt.branchPhone) contactParts.push(`WA:${receipt.branchPhone}`);
    if (receipt.openHours) contactParts.push(`Buka:${receipt.openHours}`);
    builder.println(contactParts.join(' | '));
  }

  builder.doubleSeparator().align('left');

  if (receipt?.orderCode) builder.row('No. Nota', receipt.orderCode);
  if (receipt?.orderDate) builder.row('Tanggal', receipt.orderDate);
  if (receipt?.customerName) builder.row('Pelanggan', receipt.customerName);
  if (receipt?.customerPhone) builder.row('WhatsApp', receipt.customerPhone);
  if (receipt?.estimatedFinish) builder.row('Estimasi', receipt.estimatedFinish);
  if (receipt?.statusLabel) builder.row('Status', receipt.statusLabel);
  if (receipt?.cashierName) builder.row('Kasir', receipt.cashierName);

  builder.separator();

  for (const item of items) {
    const qty = Number(item?.qty) || 0;
    const price = Number(item?.price) || 0;
    const unit = item?.unit ? ` ${item.unit}` : '';
    const subtotal =
      typeof item?.subtotal === 'number' ? item.subtotal : Math.round(qty * price);

    builder.bold(true).println(item?.name || 'Item').bold(false);
    builder.row(`${qty}${unit} x ${formatRupiahPlain(price)}`, formatRupiahPlain(subtotal));
  }

  builder.doubleSeparator();

  const totalLabel = receipt?.totalQtyLabel ? `TOTAL (${receipt.totalQtyLabel})` : 'TOTAL';
  builder
    .bold(true)
    .row(totalLabel, formatRupiahPlain(totalAmount))
    .bold(false);

  const methodLabel = receipt?.paymentMethodLabel ? ` (${receipt.paymentMethodLabel})` : '';
  builder.row(`Dibayar${methodLabel}`, formatRupiahPlain(paidAmount));

  if (remaining > 0) {
    builder.bold(true).row('Sisa Tagihan', formatRupiahPlain(remaining)).bold(false);
  }
  if (change > 0) {
    builder.row('Kembali', formatRupiahPlain(change));
  }
  if (receipt?.paymentStatusLabel) {
    builder.row('Status Bayar', receipt.paymentStatusLabel);
  }

  if (receipt?.notes) {
    builder.separator().println(`Catatan: ${receipt.notes}`);
  }

  builder.separator().align('center');

  if (options.qrisCanvas) {
    builder.println('Scan QRIS untuk Pembayaran:');
    builder.imageFromCanvas(options.qrisCanvas, {
      maxWidth: paperSize === '80mm' ? 280 : 220,
      threshold: 160,
      dither: false,
    });
  } else if (options.qrText) {
    builder.println('Scan untuk Lacak Pesanan:');
    builder.qrCode(options.qrText, { moduleSize: paperSize === '80mm' ? 5 : 4 });
  }

  builder
    .println(`Terima kasih memilih ${businessName}`)
    .println(tagline)
    .println('Simpan nota ini untuk lacak pesanan.')
    .separator()
    .bold(true)
    .println(RECEIPT_POWERED_BY_TEXT)
    .bold(false)
    .feed(paperSize === '80mm' ? 3 : 4);

  if (options.openDrawer) {
    builder.openCashDrawer(0);
  }
  if (options.autoCut) {
    builder.cut('partial', 1);
  }

  return builder.build();
}
