'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildOrderReceiptBytes,
  buildTestReceiptBytes,
  EscPosBuilder,
  loadImageToCanvas,
} from '@/utils/escposBuilder';

const STORAGE_KEY = 'alaundry_thermal_printer_prefs_v1';

/**
 * Daftar Service UUID printer thermal Bluetooth (BLE) yang paling umum:
 * mencakup Xantri BT-58D, Zjiang, Panda, Blueprint, VSC, Gprinter, MPT-II, Epson, dll.
 */
export const BLE_PRINTER_SERVICE_UUIDS = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Standar ESC/POS Printer BLE
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Thermal Printer Service (umum di OEM/Star)
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // ISSC Transparent UART (Xantri/Zjiang/Panda)
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 / BLE Serial UART
  '0000ff00-0000-1000-8000-00805f9b34fb', // Generic BLE Thermal Printer
  '0000fee7-0000-1000-8000-00805f9b34fb', // Generic Printer / POS Service
  '0000ae30-0000-1000-8000-00805f9b34fb', // Mini Thermal Printer variant
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART Service
  'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f', // POS-58/80 BLE variant
  '00001101-0000-1000-8000-00805f9b34fb', // Serial Port Profile UUID
];

export const BLE_WRITE_CHARACTERISTIC_UUIDS = [
  '00002af1-0000-1000-8000-00805f9b34fb',
  'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
  '49535343-8841-43f4-a8d4-ecbe34729bb3',
  '0000ffe1-0000-1000-8000-00805f9b34fb',
  '0000ff02-0000-1000-8000-00805f9b34fb',
  '0000ae01-0000-1000-8000-00805f9b34fb',
  '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
];

export const DEFAULT_PRINTER_PREFS = {
  paperSize: '58mm',
  chunkSize: 64, // Aman untuk Xantri BT-58D & printer 58mm ekonomis (range 20-512)
  chunkDelayMs: 45, // Jeda antar potongan byte (ms)
  baudRate: 9600,
  autoCut: false,
  openDrawer: false,
  printLogo: true,
  lastConnectionType: null,
  lastPrinterName: '',
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

function clampChunkSize(value) {
  const n = Math.round(Number(value) || 64);
  return Math.max(20, Math.min(512, n));
}

function clampDelayMs(value) {
  const n = Math.round(Number(value) || 0);
  return Math.max(0, Math.min(250, n));
}

function readStoredPrefs() {
  if (typeof window === 'undefined') return DEFAULT_PRINTER_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PRINTER_PREFS;
    const parsed = JSON.parse(raw);
    return {
      paperSize: parsed.paperSize === '80mm' ? '80mm' : '58mm',
      chunkSize: clampChunkSize(parsed.chunkSize ?? DEFAULT_PRINTER_PREFS.chunkSize),
      chunkDelayMs: clampDelayMs(parsed.chunkDelayMs ?? DEFAULT_PRINTER_PREFS.chunkDelayMs),
      baudRate: Number(parsed.baudRate) || 9600,
      autoCut: Boolean(parsed.autoCut),
      openDrawer: Boolean(parsed.openDrawer),
      printLogo: parsed.printLogo !== false,
      lastConnectionType: parsed.lastConnectionType || null,
      lastPrinterName: typeof parsed.lastPrinterName === 'string' ? parsed.lastPrinterName : '',
    };
  } catch {
    return DEFAULT_PRINTER_PREFS;
  }
}

function saveStoredPrefs(prefs) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Abaikan jika quota storage penuh atau mode privat
  }
}

function formatConnectionError(err, fallbackMsg) {
  const msg = String(err?.message || '');
  if (err?.name === 'NotFoundError') {
    return 'Pemilihan perangkat dibatalkan.';
  }
  if (err?.name === 'SecurityError') {
    return 'Akses perangkat diblokir browser. Pastikan memakai HTTPS atau localhost.';
  }
  if (err?.name === 'NetworkError') {
    return 'Koneksi ke printer terputus atau printer sedang sibuk.';
  }
  return msg || fallbackMsg;
}

/**
 * Custom React Hook untuk mengelola koneksi & pencetakan printer thermal universal
 * (Web Bluetooth + Web Serial + WebUSB) secara aman dari error SSR Next.js.
 */
export function useThermalPrinter() {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [printerName, setPrinterName] = useState('');
  const [connectionType, setConnectionType] = useState(null); // 'bluetooth' | 'serial' | 'usb' | null
  const [paperSize, setPaperSizeState] = useState(DEFAULT_PRINTER_PREFS.paperSize);
  const [chunkSize, setChunkSizeState] = useState(DEFAULT_PRINTER_PREFS.chunkSize);
  const [chunkDelayMs, setChunkDelayMsState] = useState(DEFAULT_PRINTER_PREFS.chunkDelayMs);
  const [baudRate, setBaudRateState] = useState(DEFAULT_PRINTER_PREFS.baudRate);
  const [autoCut, setAutoCutState] = useState(DEFAULT_PRINTER_PREFS.autoCut);
  const [openDrawer, setOpenDrawerState] = useState(DEFAULT_PRINTER_PREFS.openDrawer);
  const [printLogo, setPrintLogoState] = useState(DEFAULT_PRINTER_PREFS.printLogo);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printProgress, setPrintProgress] = useState(0);
  const [error, setError] = useState('');
  const [support, setSupport] = useState({
    isClient: false,
    isSecureContext: false,
    bluetooth: false,
    serial: false,
    usb: false,
  });

  // Simpan referensi objek koneksi perangkat (tidak memicu re-render)
  const btDeviceRef = useRef(null);
  const btCharacteristicRef = useRef(null);
  const serialPortRef = useRef(null);
  const usbDeviceRef = useRef(null);
  const usbEndpointRef = useRef(null);
  const usbInterfaceRef = useRef(null);
  const prefsLoadedRef = useRef(false);

  // Deteksi kemampuan browser & muat preferensi localStorage hanya di client (hindari hydration mismatch)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const timer = window.setTimeout(() => {
      const stored = readStoredPrefs();
      setPaperSizeState(stored.paperSize);
      setChunkSizeState(stored.chunkSize);
      setChunkDelayMsState(stored.chunkDelayMs);
      setBaudRateState(stored.baudRate);
      setAutoCutState(stored.autoCut);
      setOpenDrawerState(stored.openDrawer);
      setPrintLogoState(stored.printLogo);
      prefsLoadedRef.current = true;

      const nav = window.navigator;
      setSupport({
        isClient: true,
        isSecureContext: Boolean(window.isSecureContext),
        bluetooth: Boolean(nav && 'bluetooth' in nav && typeof nav.bluetooth?.requestDevice === 'function'),
        serial: Boolean(nav && 'serial' in nav && typeof nav.serial?.requestPort === 'function'),
        usb: Boolean(nav && 'usb' in nav && typeof nav.usb?.requestDevice === 'function'),
      });
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // Auto-save preferensi ke localStorage saat berubah
  useEffect(() => {
    if (!prefsLoadedRef.current || typeof window === 'undefined') return;
    saveStoredPrefs({
      paperSize,
      chunkSize,
      chunkDelayMs,
      baudRate,
      autoCut,
      openDrawer,
      printLogo,
      lastConnectionType: connectionType,
      lastPrinterName: printerName,
    });
  }, [paperSize, chunkSize, chunkDelayMs, baudRate, autoCut, openDrawer, printLogo, connectionType, printerName]);

  const setPaperSize = useCallback((size) => {
    setPaperSizeState(size === '80mm' ? '80mm' : '58mm');
  }, []);

  const setChunkSize = useCallback((value) => {
    setChunkSizeState(clampChunkSize(value));
  }, []);

  const setChunkDelayMs = useCallback((value) => {
    setChunkDelayMsState(clampDelayMs(value));
  }, []);

  const setBaudRate = useCallback((value) => {
    setBaudRateState(Number(value) || 9600);
  }, []);

  const setAutoCut = useCallback((val) => {
    setAutoCutState(Boolean(val));
  }, []);

  const setOpenDrawer = useCallback((val) => {
    setOpenDrawerState(Boolean(val));
  }, []);

  const setPrintLogo = useCallback((val) => {
    setPrintLogoState(Boolean(val));
  }, []);

  const clearError = useCallback(() => setError(''), []);

  const resetConnectionState = useCallback(() => {
    btDeviceRef.current = null;
    btCharacteristicRef.current = null;
    serialPortRef.current = null;
    usbDeviceRef.current = null;
    usbEndpointRef.current = null;
    usbInterfaceRef.current = null;
    setIsConnected(false);
    setConnectionType(null);
    setPrinterName('');
  }, []);

  const disconnect = useCallback(async () => {
    setError('');
    try {
      if (btDeviceRef.current?.gatt?.connected) {
        btDeviceRef.current.gatt.disconnect();
      }
    } catch {
      // Abaikan error disconnect GATT
    }
    try {
      if (serialPortRef.current) {
        await serialPortRef.current.close();
      }
    } catch {
      // Abaikan error close port
    }
    try {
      if (usbDeviceRef.current?.opened) {
        if (usbInterfaceRef.current !== null) {
          await usbDeviceRef.current.releaseInterface(usbInterfaceRef.current).catch(() => {});
        }
        await usbDeviceRef.current.close();
      }
    } catch {
      // Abaikan error close USB
    }
    resetConnectionState();
  }, [resetConnectionState]);

  // Bersihkan koneksi saat komponen unmount
  useEffect(() => {
    return () => {
      try {
        if (btDeviceRef.current?.gatt?.connected) {
          btDeviceRef.current.gatt.disconnect();
        }
      } catch {
        // noop
      }
    };
  }, []);

  /**
   * Cari characteristic yang mendukung write / writeWithoutResponse pada GATT server.
   */
  const findWritableCharacteristic = async (server) => {
    const services = await server.getPrimaryServices();
    if (!services || services.length === 0) {
      throw new Error('Tidak ditemukan layanan cetak (GATT service) pada printer ini.');
    }

    // Prioritaskan service & characteristic yang dikenal
    const prioritizedServices = [...services].sort((a, b) => {
      const aKnown = BLE_PRINTER_SERVICE_UUIDS.includes(a.uuid.toLowerCase()) ? 0 : 1;
      const bKnown = BLE_PRINTER_SERVICE_UUIDS.includes(b.uuid.toLowerCase()) ? 0 : 1;
      return aKnown - bKnown;
    });

    let fallbackChar = null;
    for (const service of prioritizedServices) {
      let characteristics = [];
      try {
        characteristics = await service.getCharacteristics();
      } catch {
        continue;
      }

      for (const ch of characteristics) {
        const props = ch.properties || {};
        if (!props.write && !props.writeWithoutResponse) continue;
        if (BLE_WRITE_CHARACTERISTIC_UUIDS.includes(ch.uuid.toLowerCase())) {
          return ch;
        }
        if (!fallbackChar || (props.writeWithoutResponse && !fallbackChar.properties?.writeWithoutResponse)) {
          fallbackChar = ch;
        }
      }
    }

    if (fallbackChar) return fallbackChar;
    throw new Error('Characteristic tulis (write) tidak ditemukan pada printer Bluetooth ini.');
  };

  /**
   * Koneksi nirkabel via Web Bluetooth API (Android Chrome/Edge & Desktop Chrome/Edge).
   */
  const connectBluetooth = useCallback(async () => {
    if (typeof window === 'undefined' || !window.navigator?.bluetooth) {
      setError('Browser ini tidak mendukung Web Bluetooth. Gunakan Chrome/Edge di Android atau Desktop.');
      return false;
    }

    setError('');
    setIsConnecting(true);
    try {
      await disconnect();

      const device = await window.navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: BLE_PRINTER_SERVICE_UUIDS,
      });

      device.addEventListener('gattserverdisconnected', () => {
        resetConnectionState();
      });

      const server = await device.gatt.connect();
      const characteristic = await findWritableCharacteristic(server);

      btDeviceRef.current = device;
      btCharacteristicRef.current = characteristic;
      setConnectionType('bluetooth');
      setPrinterName(device.name || 'Printer Thermal BLE');
      setIsConnected(true);
      return true;
    } catch (err) {
      const message = formatConnectionError(err, 'Gagal terhubung ke printer Bluetooth.');
      if (err?.name !== 'NotFoundError') setError(message);
      resetConnectionState();
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, [disconnect, resetConnectionState]);

  /**
   * Koneksi kabel USB / COM port via Web Serial API (Desktop Chrome/Edge).
   */
  const connectSerial = useCallback(async () => {
    if (typeof window === 'undefined' || !window.navigator?.serial) {
      setError('Browser ini tidak mendukung Web Serial. Gunakan Chrome atau Edge di Desktop.');
      return false;
    }

    setError('');
    setIsConnecting(true);
    try {
      await disconnect();
      const port = await window.navigator.serial.requestPort();
      await port.open({
        baudRate: Number(baudRate) || 9600,
        dataBits: 8,
        stopBits: 1,
        parity: 'none',
        flowControl: 'none',
      });

      port.addEventListener('disconnect', () => {
        resetConnectionState();
      });

      const info = typeof port.getInfo === 'function' ? port.getInfo() : {};
      const label = info.usbProductId
        ? `USB Serial (${info.usbProductId.toString(16).toUpperCase()})`
        : 'Printer Thermal USB Serial';

      serialPortRef.current = port;
      setConnectionType('serial');
      setPrinterName(label);
      setIsConnected(true);
      return true;
    } catch (err) {
      const message = formatConnectionError(err, 'Gagal membuka port USB Serial.');
      if (err?.name !== 'NotFoundError') setError(message);
      resetConnectionState();
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, [baudRate, disconnect, resetConnectionState]);

  /**
   * Koneksi kabel USB langsung via WebUSB API (Desktop Chrome/Edge fallback).
   */
  const connectUSB = useCallback(async () => {
    if (typeof window === 'undefined' || !window.navigator?.usb) {
      setError('Browser ini tidak mendukung WebUSB. Gunakan Chrome atau Edge di Desktop.');
      return false;
    }

    setError('');
    setIsConnecting(true);
    try {
      await disconnect();
      const device = await window.navigator.usb.requestDevice({ filters: [] });
      await device.open();

      if (device.configuration === null) {
        await device.selectConfiguration(1);
      }

      const interfaces = device.configuration?.interfaces || [];
      let chosenInterface = null;
      let chosenEndpoint = null;

      // Cari interface printer (class 7) terlebih dahulu, lalu endpoint 'out' mana saja
      for (const iface of interfaces) {
        const alt = iface.alternates?.[0];
        if (!alt) continue;
        const outEndpoint = alt.endpoints?.find((ep) => ep.direction === 'out');
        if (!outEndpoint) continue;
        if (alt.interfaceClass === 7) {
          chosenInterface = iface.interfaceNumber;
          chosenEndpoint = outEndpoint.endpointNumber;
          break;
        }
        if (chosenEndpoint === null) {
          chosenInterface = iface.interfaceNumber;
          chosenEndpoint = outEndpoint.endpointNumber;
        }
      }

      if (chosenInterface === null || chosenEndpoint === null) {
        await device.close();
        throw new Error('Tidak ditemukan endpoint output USB pada perangkat ini.');
      }

      await device.claimInterface(chosenInterface);

      usbDeviceRef.current = device;
      usbInterfaceRef.current = chosenInterface;
      usbEndpointRef.current = chosenEndpoint;
      setConnectionType('usb');
      setPrinterName(device.productName || device.manufacturerName || 'Printer Thermal WebUSB');
      setIsConnected(true);
      return true;
    } catch (err) {
      const message = formatConnectionError(err, 'Gagal terhubung ke printer WebUSB.');
      if (err?.name !== 'NotFoundError') setError(message);
      resetConnectionState();
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, [disconnect, resetConnectionState]);

  /**
   * Kirim buffer Uint8Array ke printer menggunakan chunking (20–512 bytes) + jeda delay
   * agar buffer Bluetooth printer thermal ekonomis seperti Xantri BT-58D tidak overload.
   */
  const sendRaw = useCallback(
    async (data, overrides = {}) => {
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data || []);
      if (bytes.length === 0) return false;

      if (!isConnected || !connectionType) {
        setError('Belum ada printer yang terhubung.');
        return false;
      }

      const activeChunkSize = clampChunkSize(overrides.chunkSize ?? chunkSize);
      const activeDelayMs = clampDelayMs(overrides.chunkDelayMs ?? chunkDelayMs);

      setError('');
      setIsPrinting(true);
      setPrintProgress(0);

      try {
        const total = bytes.length;

        if (connectionType === 'bluetooth') {
          const ch = btCharacteristicRef.current;
          if (!ch || !btDeviceRef.current?.gatt?.connected) {
            resetConnectionState();
            throw new Error('Koneksi Bluetooth terputus. Silakan hubungkan kembali.');
          }

          for (let offset = 0; offset < total; offset += activeChunkSize) {
            const chunk = bytes.slice(offset, offset + activeChunkSize);
            if (ch.properties?.writeWithoutResponse && typeof ch.writeValueWithoutResponse === 'function') {
              await ch.writeValueWithoutResponse(chunk);
            } else {
              await ch.writeValue(chunk);
            }
            const progress = Math.min(100, Math.round(((offset + chunk.length) / total) * 100));
            setPrintProgress(progress);
            if (offset + activeChunkSize < total && activeDelayMs > 0) {
              await delay(activeDelayMs);
            }
          }
        } else if (connectionType === 'serial') {
          const port = serialPortRef.current;
          if (!port || !port.writable) {
            resetConnectionState();
            throw new Error('Port USB Serial tidak tersedia. Silakan hubungkan kembali.');
          }
          const writer = port.writable.getWriter();
          try {
            for (let offset = 0; offset < total; offset += activeChunkSize) {
              const chunk = bytes.slice(offset, offset + activeChunkSize);
              await writer.write(chunk);
              setPrintProgress(Math.min(100, Math.round(((offset + chunk.length) / total) * 100)));
              if (offset + activeChunkSize < total && activeDelayMs > 0) {
                await delay(Math.min(activeDelayMs, 25));
              }
            }
          } finally {
            writer.releaseLock();
          }
        } else if (connectionType === 'usb') {
          const device = usbDeviceRef.current;
          const endpoint = usbEndpointRef.current;
          if (!device || !device.opened || endpoint === null) {
            resetConnectionState();
            throw new Error('Koneksi WebUSB terputus. Silakan hubungkan kembali.');
          }

          for (let offset = 0; offset < total; offset += activeChunkSize) {
            const chunk = bytes.slice(offset, offset + activeChunkSize);
            await device.transferOut(endpoint, chunk);
            setPrintProgress(Math.min(100, Math.round(((offset + chunk.length) / total) * 100)));
            if (offset + activeChunkSize < total && activeDelayMs > 0) {
              await delay(Math.min(activeDelayMs, 25));
            }
          }
        }

        setPrintProgress(100);
        return true;
      } catch (err) {
        setError(formatConnectionError(err, 'Gagal mengirim data ke printer.'));
        return false;
      } finally {
        setIsPrinting(false);
        setTimeout(() => setPrintProgress(0), 600);
      }
    },
    [chunkDelayMs, chunkSize, connectionType, isConnected, resetConnectionState]
  );

  /**
   * Cetak halaman uji coba (Test Print) untuk memverifikasi lebar kertas & perataan kolom.
   */
  const testPrint = useCallback(async () => {
    const bytes = buildTestReceiptBytes({
      paperSize,
      printerName: printerName || 'Thermal Printer',
      connectionType: connectionType || 'bluetooth',
      autoCut,
      openDrawer,
    });
    return sendRaw(bytes);
  }, [autoCut, connectionType, openDrawer, paperSize, printerName, sendRaw]);

  /**
   * Cetak struk / nota lengkap beserta opsi raster logo toko & QR code/QRIS.
   * @param {object} receiptData
   * @param {{ logoUrl?: string, qrisUrl?: string, qrisCanvas?: HTMLCanvasElement, qrText?: string, openDrawer?: boolean, autoCut?: boolean }} [opts]
   */
  const printReceipt = useCallback(
    async (receiptData, opts = {}) => {
      let logoCanvas = null;
      let qrisCanvas = opts.qrisCanvas || null;

      if (printLogo && opts.logoUrl) {
        logoCanvas = await loadImageToCanvas(opts.logoUrl, {
          maxWidth: paperSize === '80mm' ? 240 : 180,
        });
      }
      if (!qrisCanvas && opts.qrisUrl) {
        qrisCanvas = await loadImageToCanvas(opts.qrisUrl, {
          maxWidth: paperSize === '80mm' ? 280 : 220,
        });
      }

      const bytes = buildOrderReceiptBytes(receiptData, {
        paperSize,
        logoCanvas,
        qrisCanvas,
        qrText: opts.qrText,
        autoCut: opts.autoCut ?? autoCut,
        openDrawer: opts.openDrawer ?? openDrawer,
      });

      return sendRaw(bytes);
    },
    [autoCut, openDrawer, paperSize, printLogo, sendRaw]
  );

  /**
   * Kirim pulsa buka laci kasir (Cash Drawer Kick ESC p).
   */
  const openCashDrawer = useCallback(async () => {
    const bytes = new EscPosBuilder(paperSize).init().openCashDrawer(0).build();
    return sendRaw(bytes);
  }, [paperSize, sendRaw]);

  return {
    // State utama
    isConnected,
    isConnecting,
    printerName,
    connectionType,
    paperSize,
    isPrinting,
    printProgress,
    error,
    // Preferensi tersimpan di localStorage
    chunkSize,
    chunkDelayMs,
    baudRate,
    autoCut,
    openDrawer,
    printLogo,
    support,
    // Setter preferensi
    setPaperSize,
    setChunkSize,
    setChunkDelayMs,
    setBaudRate,
    setAutoCut,
    setOpenDrawer,
    setPrintLogo,
    clearError,
    // Aksi perangkat & cetak
    connectBluetooth,
    connectSerial,
    connectUSB,
    disconnect,
    sendRaw,
    testPrint,
    printReceipt,
    openCashDrawer,
  };
}
