'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  increment,
  orderBy,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import {
  buildAttendanceId,
  calculateDurationMinutes,
  DEFAULT_SERVICE_PRESETS,
  DEFAULT_WA_TEMPLATES,
  emailToInviteKey,
  generateOrderCode,
  getCurrentMonthStr,
  getCurrentTimeStr,
  getTodayDateStr,
  summarizeItemsQty,
  type AppSetting,
  type AttendanceRecord,
  type Branch,
  type BranchEmployee,
  type Customer,
  type EmployeeOption,
  type LaundryOrder,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type ServicePrice,
  type ServiceUnit,
  type TeamInvite,
  type TeamMember,
} from '@/lib/types';
import { useAuth } from './AuthContext';

export interface CreateOrderInput {
  branchId: string;
  customerId: string;
  items: OrderItem[];
  paidAmount: number;
  paymentMethod: PaymentMethod;
  estimatedFinish: string;
  notes: string;
}

export interface BranchFormInput {
  name: string;
  code: string;
  address: string;
  phone: string;
  managerName: string;
  openHours: string;
  isActive: boolean;
}

export interface CustomerFormInput {
  name: string;
  phone: string;
  address: string;
  branchId: string;
  notes: string;
}

interface DashboardDataValue {
  branches: Branch[];
  customers: Customer[];
  orders: LaundryOrder[];
  teamMembers: TeamMember[];
  teamInvites: TeamInvite[];
  servicePrices: ServicePrice[];
  attendanceRecords: AttendanceRecord[];
  branchEmployees: BranchEmployee[];
  branchEmployeeOptions: EmployeeOption[];
  selectedEmployee: EmployeeOption | null;
  setSelectedEmployeeKey: (key: string) => void;
  settings: AppSetting | null;
  loadingData: boolean;
  selectedBranchId: string;
  isBranchLocked: boolean;
  assignedBranch: Branch | null;
  needsBranchAssignment: boolean;
  setSelectedBranchId: (id: string) => void;
  createBranch: (input: BranchFormInput) => Promise<string>;
  updateBranch: (id: string, input: BranchFormInput) => Promise<void>;
  deleteBranch: (id: string) => Promise<void>;
  createCustomer: (input: CustomerFormInput) => Promise<string>;
  updateCustomer: (id: string, input: CustomerFormInput) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  createOrder: (input: CreateOrderInput) => Promise<LaundryOrder>;
  updateOrderStatus: (order: LaundryOrder, nextStatus: OrderStatus) => Promise<LaundryOrder>;
  updateOrderPayment: (
    order: LaundryOrder,
    paidAmount: number,
    paymentMethod: PaymentMethod
  ) => Promise<void>;
  updateOrderDetails: (
    order: LaundryOrder,
    input: {
      customerName: string;
      customerPhone: string;
      customerAddress: string;
      createdByName: string;
      orderDate: string;
      estimatedFinish: string;
      status: OrderStatus;
      items: OrderItem[];
      paidAmount: number;
      paymentMethod: PaymentMethod;
      notes: string;
    }
  ) => Promise<void>;
  markOrderWaNotified: (orderId: string) => Promise<void>;
  deleteOrder: (order: LaundryOrder) => Promise<void>;
  inviteTeamMember: (email: string, displayName: string, branchId: string) => Promise<void>;
  updateTeamMember: (
    memberId: string,
    patch: { status?: 'active' | 'pending'; branchId?: string; displayName?: string }
  ) => Promise<void>;
  updateTeamInvite: (
    inviteId: string,
    patch: { displayName: string; branchId: string }
  ) => Promise<void>;
  removeTeamMember: (memberId: string) => Promise<void>;
  removeTeamInvite: (inviteId: string) => Promise<void>;
  saveServicePrice: (
    id: string | null,
    input: { name: string; unit: ServiceUnit; price: number; durationHours: number; isActive: boolean }
  ) => Promise<void>;
  deleteServicePrice: (id: string) => Promise<void>;
  seedDefaultServices: () => Promise<number>;
  saveSettings: (input: {
    businessName: string;
    autoPromptWa: boolean;
    waTemplateReady: string;
    waTemplateReceipt: string;
  }) => Promise<void>;
  checkInAttendance: (notes?: string, employeeOverride?: EmployeeOption) => Promise<void>;
  checkOutAttendance: (record: AttendanceRecord, notes?: string) => Promise<void>;
  ownerCloseAttendance: (
    record: AttendanceRecord,
    checkOutTime: string,
    notes?: string
  ) => Promise<void>;
  ownerUpdateAttendance: (
    record: AttendanceRecord,
    input: {
      checkInTime: string;
      checkOutTime: string;
      status: 'hadir' | 'selesai';
      notes: string;
    }
  ) => Promise<void>;
  deleteAttendanceRecord: (recordId: string) => Promise<void>;
  createBranchEmployee: (input: {
    name: string;
    branchId: string;
    roleLabel: string;
  }) => Promise<string>;
  updateBranchEmployee: (
    id: string,
    input: { name: string; branchId: string; roleLabel: string; isActive: boolean }
  ) => Promise<void>;
  deleteBranchEmployee: (id: string) => Promise<void>;
  seedInitialData: () => Promise<void>;
}

const DashboardDataContext = createContext<DashboardDataValue | null>(null);

export function DashboardDataProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, authReady, isAuthorized, isOwner } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<LaundryOrder[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [teamInvites, setTeamInvites] = useState<TeamInvite[]>([]);
  const [servicePrices, setServicePrices] = useState<ServicePrice[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [branchEmployees, setBranchEmployees] = useState<BranchEmployee[]>([]);
  const [selectedEmployeeKeyState, setSelectedEmployeeKeyState] = useState<string>('');
  const [settings, setSettings] = useState<AppSetting | null>(null);
  const [loadedUid, setLoadedUid] = useState<string>('');
  const [selectedBranchState, setSelectedBranchState] = useState<string>('all');

  const uid = user?.uid || '';
  const loadingData = Boolean(authReady && isAuthorized && uid && loadedUid !== uid);

  const assignedBranchId = !isOwner ? profile?.branchId || '' : '';
  const assignedBranch =
    assignedBranchId ? branches.find((b) => b.id === assignedBranchId) || null : null;
  const isBranchLocked = Boolean(!isOwner && assignedBranchId);
  const needsBranchAssignment = Boolean(!isOwner && !assignedBranchId);
  const selectedBranchId = isBranchLocked ? assignedBranchId : selectedBranchState;

  const branchEmployeeOptions: EmployeeOption[] = React.useMemo(() => {
    if (isOwner || !assignedBranchId) return [];
    const roster = branchEmployees
      .filter((e) => e.branchId === assignedBranchId && e.isActive)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((e) => ({
        key: e.id,
        name: e.name,
        roleLabel: e.roleLabel || 'Karyawan',
      }));
    if (roster.length > 0) return roster;
    const fallbackName = (profile?.displayName || user?.displayName || 'Karyawan').slice(0, 100);
    return [{ key: uid || 'staff', name: fallbackName, roleLabel: 'Karyawan' }];
  }, [isOwner, assignedBranchId, branchEmployees, profile?.displayName, user?.displayName, uid]);

  const selectedEmployee: EmployeeOption | null =
    branchEmployeeOptions.find((opt) => opt.key === selectedEmployeeKeyState) ||
    branchEmployeeOptions[0] ||
    null;

  const setSelectedEmployeeKey = useCallback((key: string) => {
    setSelectedEmployeeKeyState(key);
  }, []);

  const setSelectedBranchId = useCallback(
    (id: string) => {
      if (isBranchLocked || needsBranchAssignment) return;
      setSelectedBranchState(id);
    },
    [isBranchLocked, needsBranchAssignment]
  );

  useEffect(() => {
    if (!authReady || !isAuthorized || !uid) {
      return;
    }

    const toMillis = (ts: unknown): number => {
      if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
        return (ts as { toMillis: () => number }).toMillis();
      }
      return 0;
    };

    const requiredReadyCount = !isOwner && !assignedBranchId ? 1 : 3;
    let readyFlags = 0;
    const markReady = () => {
      readyFlags += 1;
      if (readyFlags >= requiredReadyCount) setLoadedUid(uid);
    };

    const unsubBranches = onSnapshot(
      query(collection(db, 'branches'), orderBy('createdAt', 'asc'), limit(50)),
      (snap) => {
        setBranches(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Branch, 'id'>) })));
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'branches')
    );

    let unsubCustomers = () => {};
    let unsubOrders = () => {};

    if (isOwner) {
      unsubCustomers = onSnapshot(
        query(collection(db, 'customers'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => {
          setCustomers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) })));
          markReady();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
      );

      unsubOrders = onSnapshot(
        query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(250)),
        (snap) => {
          setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LaundryOrder, 'id'>) })));
          markReady();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
      );
    } else if (assignedBranchId) {
      // Strictly query only the staff member's assigned branch (matches Firestore rules)
      unsubCustomers = onSnapshot(
        query(
          collection(db, 'customers'),
          where('branchId', '==', assignedBranchId),
          limit(200)
        ),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) }))
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
          setCustomers(list);
          markReady();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
      );

      unsubOrders = onSnapshot(
        query(
          collection(db, 'orders'),
          where('branchId', '==', assignedBranchId),
          limit(250)
        ),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<LaundryOrder, 'id'>) }))
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
          setOrders(list);
          markReady();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
      );
    }

    const unsubTeam = onSnapshot(
      query(collection(db, 'teamMembers'), limit(50)),
      (snap) => {
        setTeamMembers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeamMember, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'teamMembers')
    );

    const unsubServices = onSnapshot(
      query(collection(db, 'servicePrices'), limit(50)),
      (snap) => {
        setServicePrices(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServicePrice, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'servicePrices')
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'wa_config'),
      (snap) => {
        if (snap.exists()) {
          setSettings(snap.data() as AppSetting);
        } else {
          setSettings({
            ...DEFAULT_WA_TEMPLATES,
            updatedByUid: uid,
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/wa_config')
    );

    let unsubInvites = () => {};
    let unsubAttendance = () => {};
    let unsubBranchEmployees = () => {};
    if (isOwner) {
      unsubInvites = onSnapshot(
        query(collection(db, 'teamInvites'), limit(50)),
        (snap) => {
          setTeamInvites(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeamInvite, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'teamInvites')
      );

      unsubAttendance = onSnapshot(
        query(collection(db, 'attendance'), orderBy('date', 'desc'), limit(500)),
        (snap) => {
          setAttendanceRecords(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
      );

      unsubBranchEmployees = onSnapshot(
        query(collection(db, 'branchEmployees'), limit(200)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<BranchEmployee, 'id'>) }))
            .sort((a, b) => a.branchName.localeCompare(b.branchName) || a.name.localeCompare(b.name));
          setBranchEmployees(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'branchEmployees')
      );
    } else if (assignedBranchId) {
      unsubAttendance = onSnapshot(
        query(collection(db, 'attendance'), where('branchId', '==', assignedBranchId), limit(300)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))
            .sort((a, b) => b.date.localeCompare(a.date));
          setAttendanceRecords(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
      );

      unsubBranchEmployees = onSnapshot(
        query(
          collection(db, 'branchEmployees'),
          where('branchId', '==', assignedBranchId),
          limit(100)
        ),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<BranchEmployee, 'id'>) }))
            .sort((a, b) => a.name.localeCompare(b.name));
          setBranchEmployees(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'branchEmployees')
      );
    }

    return () => {
      unsubBranches();
      unsubCustomers();
      unsubOrders();
      unsubTeam();
      unsubServices();
      unsubSettings();
      unsubInvites();
      unsubAttendance();
      unsubBranchEmployees();
    };
  }, [authReady, isAuthorized, isOwner, uid, assignedBranchId]);

  const createBranch = useCallback(
    async (input: BranchFormInput): Promise<string> => {
      const ref = doc(collection(db, 'branches'));
      try {
        await setDoc(ref, {
          name: input.name.trim().slice(0, 100),
          code: input.code.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '').slice(0, 10),
          address: input.address.trim().slice(0, 300),
          phone: input.phone.trim().slice(0, 25),
          managerName: input.managerName.trim().slice(0, 100),
          openHours: input.openHours.trim().slice(0, 60),
          isActive: input.isActive,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `branches/${ref.id}`);
      }
    },
    [uid]
  );

  const updateBranch = useCallback(async (id: string, input: BranchFormInput) => {
    try {
      await updateDoc(doc(db, 'branches', id), {
        name: input.name.trim().slice(0, 100),
        code: input.code.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '').slice(0, 10),
        address: input.address.trim().slice(0, 300),
        phone: input.phone.trim().slice(0, 25),
        managerName: input.managerName.trim().slice(0, 100),
        openHours: input.openHours.trim().slice(0, 60),
        isActive: input.isActive,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `branches/${id}`);
    }
  }, []);

  const deleteBranch = useCallback(async (id: string) => {
    try {
      await deleteDoc(doc(db, 'branches', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `branches/${id}`);
    }
  }, []);

  const createCustomer = useCallback(
    async (input: CustomerFormInput): Promise<string> => {
      const ref = doc(collection(db, 'customers'));
      try {
        await setDoc(ref, {
          name: input.name.trim().slice(0, 120),
          phone: input.phone.trim().slice(0, 25),
          address: input.address.trim().slice(0, 300),
          branchId: input.branchId,
          notes: input.notes.trim().slice(0, 300),
          totalOrders: 0,
          totalSpent: 0,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `customers/${ref.id}`);
      }
    },
    [uid]
  );

  const updateCustomer = useCallback(async (id: string, input: CustomerFormInput) => {
    try {
      const payload: Record<string, unknown> = {
        name: input.name.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 25),
        address: input.address.trim().slice(0, 300),
        notes: input.notes.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      };
      if (isOwner) {
        payload.branchId = input.branchId;
      }
      await updateDoc(doc(db, 'customers', id), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `customers/${id}`);
    }
  }, [isOwner]);

  const deleteCustomer = useCallback(async (id: string) => {
    try {
      await deleteDoc(doc(db, 'customers', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `customers/${id}`);
    }
  }, []);

  const createOrder = useCallback(
    async (input: CreateOrderInput): Promise<LaundryOrder> => {
      const branch = branches.find((b) => b.id === input.branchId);
      const customer = customers.find((c) => c.id === input.customerId);
      if (!branch || !customer) {
        throw new Error('Cabang atau pelanggan tidak ditemukan.');
      }

      const sanitizedItems: OrderItem[] = input.items.slice(0, 15).map((item) => {
        const qty = Number(item.qty) || 0;
        const price = Math.max(0, Number(item.price) || 0);
        return {
          name: item.name.trim().slice(0, 100),
          unit: item.unit,
          qty,
          price,
          subtotal: Math.round(qty * price),
        };
      });

      const totalAmount = sanitizedItems.reduce((sum, i) => sum + i.subtotal, 0);
      const paidAmount = Math.min(totalAmount, Math.max(0, Math.round(input.paidAmount)));
      const paymentStatus: PaymentStatus =
        paidAmount >= totalAmount && totalAmount > 0
          ? 'lunas'
          : paidAmount > 0
            ? 'dp'
            : 'belum_bayar';
      const { totalQtyLabel, totalWeightKg } = summarizeItemsQty(sanitizedItems);
      const orderCode = generateOrderCode(branch.code);
      const orderDate = getTodayDateStr();
      const orderMonth = getCurrentMonthStr();
      const createdByName = (
        (!isOwner && selectedEmployee?.name) ||
        profile?.displayName ||
        user?.displayName ||
        'Kasir'
      ).slice(0, 100);

      const orderRef = doc(collection(db, 'orders'));
      const trackingRef = doc(db, 'orderTracking', orderCode);
      const customerRef = doc(db, 'customers', customer.id);

      const batch = writeBatch(db);
      const orderData = {
        orderCode,
        branchId: branch.id,
        branchName: branch.name,
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        customerAddress: customer.address || '',
        items: sanitizedItems,
        totalQtyLabel,
        totalWeightKg,
        totalAmount,
        paidAmount,
        paymentStatus,
        paymentMethod: input.paymentMethod,
        status: 'diterima' as OrderStatus,
        estimatedFinish: input.estimatedFinish.trim().slice(0, 40),
        orderDate,
        orderMonth,
        notes: input.notes.trim().slice(0, 300),
        waNotified: false,
        createdByUid: uid,
        createdByName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      batch.set(orderRef, orderData);
      batch.set(trackingRef, {
        orderCode,
        branchId: branch.id,
        branchName: branch.name,
        status: 'diterima',
        totalQtyLabel,
        estimatedFinish: orderData.estimatedFinish,
        createdByUid: uid,
        updatedAt: serverTimestamp(),
      });
      batch.update(customerRef, {
        totalOrders: increment(1),
        totalSpent: increment(totalAmount),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        return {
          id: orderRef.id,
          ...orderData,
          createdAt: null,
          updatedAt: null,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `orders/${orderRef.id}`);
      }
    },
    [branches, customers, isOwner, selectedEmployee, profile?.displayName, uid, user?.displayName]
  );

  const updateOrderStatus = useCallback(
    async (order: LaundryOrder, nextStatus: OrderStatus): Promise<LaundryOrder> => {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orderTracking', order.orderCode), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
        return { ...order, status: nextStatus };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      }
    },
    []
  );

  const updateOrderPayment = useCallback(
    async (order: LaundryOrder, paidAmount: number, paymentMethod: PaymentMethod) => {
      const clamped = Math.min(order.totalAmount, Math.max(0, Math.round(paidAmount)));
      const paymentStatus: PaymentStatus =
        clamped >= order.totalAmount && order.totalAmount > 0
          ? 'lunas'
          : clamped > 0
            ? 'dp'
            : 'belum_bayar';
      try {
        await updateDoc(doc(db, 'orders', order.id), {
          paidAmount: clamped,
          paymentStatus,
          paymentMethod,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      }
    },
    []
  );

  const updateOrderDetails = useCallback(
    async (
      order: LaundryOrder,
      input: {
        customerName: string;
        customerPhone: string;
        customerAddress: string;
        createdByName: string;
        orderDate: string;
        estimatedFinish: string;
        status: OrderStatus;
        items: OrderItem[];
        paidAmount: number;
        paymentMethod: PaymentMethod;
        notes: string;
      }
    ) => {
      if (!isOwner) {
        throw new Error('Hanya pemilik yang dapat mengedit rincian pesanan.');
      }
      const totalAmount = input.items.reduce(
        (sum, item) => sum + Math.round((Number(item.qty) || 0) * (Number(item.price) || 0)),
        0
      );
      const clampedPaid = Math.min(totalAmount, Math.max(0, Math.round(input.paidAmount)));
      const paymentStatus: PaymentStatus =
        clampedPaid >= totalAmount && totalAmount > 0
          ? 'lunas'
          : clampedPaid > 0
            ? 'dp'
            : 'belum_bayar';
      const { totalQtyLabel, totalWeightKg } = summarizeItemsQty(input.items);
      const orderMonth = input.orderDate.slice(0, 7);

      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        customerName: input.customerName.trim().slice(0, 120),
        customerPhone: input.customerPhone.trim().slice(0, 25),
        customerAddress: input.customerAddress.trim().slice(0, 300),
        createdByName: input.createdByName.trim().slice(0, 100) || order.createdByName,
        orderDate: input.orderDate,
        orderMonth,
        estimatedFinish: input.estimatedFinish.trim().slice(0, 40),
        status: input.status,
        items: input.items,
        totalQtyLabel,
        totalWeightKg,
        totalAmount,
        paidAmount: clampedPaid,
        paymentStatus,
        paymentMethod: input.paymentMethod,
        notes: input.notes.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orderTracking', order.orderCode), {
        status: input.status,
        totalQtyLabel,
        estimatedFinish: input.estimatedFinish.trim().slice(0, 40),
        updatedAt: serverTimestamp(),
      });

      const delta = totalAmount - (order.totalAmount || 0);
      if (delta !== 0) {
        const customer = customers.find((c) => c.id === order.customerId);
        if (customer) {
          batch.update(doc(db, 'customers', customer.id), {
            totalSpent: Math.max(0, (customer.totalSpent || 0) + delta),
            updatedAt: serverTimestamp(),
          });
        }
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      }
    },
    [customers, isOwner]
  );

  const markOrderWaNotified = useCallback(async (orderId: string) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        waNotified: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  }, []);

  const deleteOrder = useCallback(
    async (order: LaundryOrder) => {
      if (!isOwner) {
        throw new Error('Hanya pemilik yang dapat menghapus pesanan.');
      }
      const batch = writeBatch(db);
      batch.delete(doc(db, 'orders', order.id));
      batch.delete(doc(db, 'orderTracking', order.orderCode));

      const customer = customers.find((c) => c.id === order.customerId);
      if (customer) {
        batch.update(doc(db, 'customers', customer.id), {
          totalOrders: Math.max(0, (customer.totalOrders || 0) - 1),
          totalSpent: Math.max(0, (customer.totalSpent || 0) - (order.totalAmount || 0)),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `orders/${order.id}`);
      }
    },
    [customers, isOwner]
  );

  const inviteTeamMember = useCallback(
    async (email: string, displayName: string, branchId: string) => {
      const normalized = email.trim().toLowerCase();
      const inviteKey = emailToInviteKey(normalized);
      try {
        await setDoc(doc(db, 'teamInvites', inviteKey), {
          email: normalized,
          displayName: displayName.trim().slice(0, 100),
          branchId: branchId || '',
          status: 'invited',
          invitedByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `teamInvites/${inviteKey}`);
      }
    },
    [uid]
  );

  const updateTeamMember = useCallback(
    async (
      memberId: string,
      patch: { status?: 'active' | 'pending'; branchId?: string; displayName?: string }
    ) => {
      try {
        await updateDoc(doc(db, 'teamMembers', memberId), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `teamMembers/${memberId}`);
      }
    },
    []
  );

  const updateTeamInvite = useCallback(
    async (inviteId: string, patch: { displayName: string; branchId: string }) => {
      if (!isOwner) {
        throw new Error('Hanya pemilik yang dapat mengubah undangan.');
      }
      try {
        await updateDoc(doc(db, 'teamInvites', inviteId), {
          displayName: patch.displayName.trim().slice(0, 100),
          branchId: patch.branchId || '',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `teamInvites/${inviteId}`);
      }
    },
    [isOwner]
  );

  const removeTeamMember = useCallback(async (memberId: string) => {
    try {
      await deleteDoc(doc(db, 'teamMembers', memberId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `teamMembers/${memberId}`);
    }
  }, []);

  const removeTeamInvite = useCallback(async (inviteId: string) => {
    try {
      await deleteDoc(doc(db, 'teamInvites', inviteId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `teamInvites/${inviteId}`);
    }
  }, []);

  const saveServicePrice = useCallback(
    async (
      id: string | null,
      input: {
        name: string;
        unit: ServiceUnit;
        price: number;
        durationHours: number;
        isActive: boolean;
      }
    ) => {
      const targetRef = id ? doc(db, 'servicePrices', id) : doc(collection(db, 'servicePrices'));
      try {
        if (id) {
          await updateDoc(targetRef, {
            name: input.name.trim().slice(0, 100),
            unit: input.unit,
            price: Math.max(0, Math.round(input.price)),
            durationHours: Math.max(1, Math.min(720, Math.round(input.durationHours))),
            isActive: input.isActive,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(targetRef, {
            name: input.name.trim().slice(0, 100),
            unit: input.unit,
            price: Math.max(0, Math.round(input.price)),
            durationHours: Math.max(1, Math.min(720, Math.round(input.durationHours))),
            isActive: input.isActive,
            createdByUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(
          err,
          id ? OperationType.UPDATE : OperationType.CREATE,
          `servicePrices/${targetRef.id}`
        );
      }
    },
    [uid]
  );

  const deleteServicePrice = useCallback(async (id: string) => {
    try {
      await deleteDoc(doc(db, 'servicePrices', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `servicePrices/${id}`);
    }
  }, []);

  const seedDefaultServices = useCallback(async (): Promise<number> => {
    if (!isOwner) {
      throw new Error('Hanya pemilik yang dapat mengisi template layanan.');
    }
    if (servicePrices.length > 0) return 0;
    const batch = writeBatch(db);
    DEFAULT_SERVICE_PRESETS.forEach((preset) => {
      const ref = doc(collection(db, 'servicePrices'));
      batch.set(ref, {
        name: preset.name.slice(0, 100),
        unit: preset.unit,
        price: Math.max(0, Math.round(preset.price)),
        durationHours: Math.max(1, Math.min(720, Math.round(preset.durationHours))),
        isActive: true,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await batch.commit();
      return DEFAULT_SERVICE_PRESETS.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'servicePrices');
      return 0;
    }
  }, [isOwner, servicePrices.length, uid]);

  const saveSettings = useCallback(
    async (input: {
      businessName: string;
      autoPromptWa: boolean;
      waTemplateReady: string;
      waTemplateReceipt: string;
    }) => {
      try {
        await setDoc(doc(db, 'settings', 'wa_config'), {
          businessName: input.businessName.trim().slice(0, 80),
          autoPromptWa: input.autoPromptWa,
          waTemplateReady: input.waTemplateReady.trim().slice(0, 1000),
          waTemplateReceipt: input.waTemplateReceipt.trim().slice(0, 1000),
          updatedByUid: uid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'settings/wa_config');
      }
    },
    [uid]
  );

  const checkInAttendance = useCallback(
    async (notes = '', employeeOverride?: EmployeeOption) => {
      const targetBranch = assignedBranch;
      if (!targetBranch) {
        throw new Error('Cabang tugas belum ditentukan oleh pemilik.');
      }
      const targetEmployee = employeeOverride || selectedEmployee;
      const dateStr = getTodayDateStr();
      const monthStr = getCurrentMonthStr();
      const checkInTime = getCurrentTimeStr();
      const employeeKey = (targetEmployee?.key || uid).replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 96);
      const attendanceId = buildAttendanceId(employeeKey, dateStr);
      const email = (profile?.email || user?.email || '').trim().toLowerCase();
      const employeeName = (
        targetEmployee?.name ||
        profile?.displayName ||
        user?.displayName ||
        'Karyawan'
      ).slice(0, 100);

      try {
        await setDoc(doc(db, 'attendance', attendanceId), {
          employeeKey,
          employeeUid: uid,
          employeeName,
          employeeEmail: email,
          branchId: targetBranch.id,
          branchName: targetBranch.name,
          date: dateStr,
          month: monthStr,
          checkInTime,
          checkOutTime: '',
          durationMinutes: 0,
          status: 'hadir',
          notes: notes.trim().slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `attendance/${attendanceId}`);
      }
    },
    [
      assignedBranch,
      selectedEmployee,
      profile?.displayName,
      profile?.email,
      uid,
      user?.displayName,
      user?.email,
    ]
  );

  const checkOutAttendance = useCallback(async (record: AttendanceRecord, notes?: string) => {
    const checkOutTime = getCurrentTimeStr();
    const durationMinutes = calculateDurationMinutes(record.checkInTime, checkOutTime);
    const nextNotes = (notes !== undefined ? notes : record.notes).trim().slice(0, 200);
    try {
      await updateDoc(doc(db, 'attendance', record.id), {
        checkOutTime,
        durationMinutes,
        status: 'selesai',
        notes: nextNotes,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `attendance/${record.id}`);
    }
  }, []);

  const ownerCloseAttendance = useCallback(
    async (record: AttendanceRecord, checkOutTime: string, notes?: string) => {
      if (!isOwner) {
        throw new Error('Hanya pemilik yang dapat mengoreksi presensi.');
      }
      const cleanTime = checkOutTime.trim();
      if (!/^[0-9]{2}:[0-9]{2}$/.test(cleanTime)) {
        throw new Error('Format jam pulang harus JJ:MM.');
      }
      const durationMinutes = calculateDurationMinutes(record.checkInTime, cleanTime);
      const nextNotes = (notes !== undefined ? notes : record.notes).trim().slice(0, 200);
      try {
        await updateDoc(doc(db, 'attendance', record.id), {
          checkOutTime: cleanTime,
          durationMinutes,
          status: 'selesai',
          notes: nextNotes,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `attendance/${record.id}`);
      }
    },
    [isOwner]
  );

  const ownerUpdateAttendance = useCallback(
    async (
      record: AttendanceRecord,
      input: {
        checkInTime: string;
        checkOutTime: string;
        status: 'hadir' | 'selesai';
        notes: string;
      }
    ) => {
      if (!isOwner) {
        throw new Error('Hanya pemilik yang dapat mengedit presensi.');
      }
      const cleanIn = input.checkInTime.trim();
      const cleanOut = input.status === 'selesai' ? input.checkOutTime.trim() : '';
      if (!/^[0-9]{2}:[0-9]{2}$/.test(cleanIn)) {
        throw new Error('Format jam masuk harus JJ:MM.');
      }
      if (input.status === 'selesai' && !/^[0-9]{2}:[0-9]{2}$/.test(cleanOut)) {
        throw new Error('Format jam pulang harus JJ:MM.');
      }
      const durationMinutes =
        input.status === 'selesai' ? calculateDurationMinutes(cleanIn, cleanOut) : 0;
      try {
        await updateDoc(doc(db, 'attendance', record.id), {
          checkInTime: cleanIn,
          checkOutTime: cleanOut,
          durationMinutes,
          status: input.status,
          notes: input.notes.trim().slice(0, 200),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `attendance/${record.id}`);
      }
    },
    [isOwner]
  );

  const deleteAttendanceRecord = useCallback(
    async (recordId: string) => {
      if (!isOwner) {
        throw new Error('Hanya pemilik yang dapat menghapus presensi.');
      }
      try {
        await deleteDoc(doc(db, 'attendance', recordId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `attendance/${recordId}`);
      }
    },
    [isOwner]
  );

  const createBranchEmployee = useCallback(
    async (input: { name: string; branchId: string; roleLabel: string }): Promise<string> => {
      if (!isOwner) {
        throw new Error('Hanya pemilik yang dapat menambah karyawan cabang.');
      }
      const branch = branches.find((b) => b.id === input.branchId);
      if (!branch) {
        throw new Error('Cabang tidak ditemukan.');
      }
      const ref = doc(collection(db, 'branchEmployees'));
      try {
        await setDoc(ref, {
          name: input.name.trim().slice(0, 100),
          branchId: branch.id,
          branchName: branch.name,
          roleLabel: input.roleLabel.trim().slice(0, 60),
          isActive: true,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `branchEmployees/${ref.id}`);
      }
    },
    [branches, isOwner, uid]
  );

  const updateBranchEmployee = useCallback(
    async (
      id: string,
      input: { name: string; branchId: string; roleLabel: string; isActive: boolean }
    ) => {
      if (!isOwner) {
        throw new Error('Hanya pemilik yang dapat mengubah karyawan cabang.');
      }
      const branch = branches.find((b) => b.id === input.branchId);
      if (!branch) {
        throw new Error('Cabang tidak ditemukan.');
      }
      try {
        await updateDoc(doc(db, 'branchEmployees', id), {
          name: input.name.trim().slice(0, 100),
          branchId: branch.id,
          branchName: branch.name,
          roleLabel: input.roleLabel.trim().slice(0, 60),
          isActive: input.isActive,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `branchEmployees/${id}`);
      }
    },
    [branches, isOwner]
  );

  const deleteBranchEmployee = useCallback(
    async (id: string) => {
      if (!isOwner) {
        throw new Error('Hanya pemilik yang dapat menghapus karyawan cabang.');
      }
      try {
        await deleteDoc(doc(db, 'branchEmployees', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `branchEmployees/${id}`);
      }
    },
    [isOwner]
  );

  // Explicit user-triggered starter setup (<= 10 docs strictly to respect quota rules)
  const seedInitialData = useCallback(async () => {
    if (branches.length > 0) return;

    const b1Ref = doc(collection(db, 'branches'));
    const b2Ref = doc(collection(db, 'branches'));
    const batch1 = writeBatch(db);

    batch1.set(b1Ref, {
      name: 'A Laundry Pusat — Kemang',
      code: 'KMG',
      address: 'Jl. Kemang Raya No. 28, Jakarta Selatan',
      phone: '081234567890',
      managerName: profile?.displayName || 'Pemilik',
      openHours: '07:30 - 21:00',
      isActive: true,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1.set(b2Ref, {
      name: 'A Laundry Cabang — Bintaro',
      code: 'BNT',
      address: 'Jl. Bintaro Utama 3A No. 14, Tangerang Selatan',
      phone: '081298765432',
      managerName: 'Raka Pratama',
      openHours: '08:00 - 21:00',
      isActive: true,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const preset of DEFAULT_SERVICE_PRESETS.slice(0, 5)) {
      const sRef = doc(collection(db, 'servicePrices'));
      batch1.set(sRef, {
        ...preset,
        isActive: true,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch1.set(doc(db, 'settings', 'wa_config'), {
      ...DEFAULT_WA_TEMPLATES,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch1.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'branches');
    }

    // Small second batch (3 docs) after branches exist so rules `exists()` passes
    const c1Ref = doc(collection(db, 'customers'));
    const c2Ref = doc(collection(db, 'customers'));
    const batch2 = writeBatch(db);
    batch2.set(c1Ref, {
      name: 'Nadia Kusuma',
      phone: '081311223344',
      address: 'Jl. Bangka II No. 11, Jakarta Selatan',
      branchId: b1Ref.id,
      notes: 'Gunakan pewangi lembut',
      totalOrders: 1,
      totalSpent: 48000,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch2.set(c2Ref, {
      name: 'Budi Santoso',
      phone: '081577889900',
      address: 'Perum Bintaro Jaya Sektor 5',
      branchId: b2Ref.id,
      notes: 'Kemeja kerja digantung',
      totalOrders: 1,
      totalSpent: 56000,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const today = getTodayDateStr();
    const month = getCurrentMonthStr();
    const o1Ref = doc(collection(db, 'orders'));
    const code1 = generateOrderCode('KMG');
    batch2.set(o1Ref, {
      orderCode: code1,
      branchId: b1Ref.id,
      branchName: 'A Laundry Pusat — Kemang',
      customerId: c1Ref.id,
      customerName: 'Nadia Kusuma',
      customerPhone: '081311223344',
      customerAddress: 'Jl. Bangka II No. 11, Jakarta Selatan',
      items: [{ name: 'Cuci Komplit Reguler', unit: 'kg', qty: 6, price: 8000, subtotal: 48000 }],
      totalQtyLabel: '6 kg',
      totalWeightKg: 6,
      totalAmount: 48000,
      paidAmount: 48000,
      paymentStatus: 'lunas',
      paymentMethod: 'qris',
      status: 'selesai',
      estimatedFinish: 'Besok 17:00',
      orderDate: today,
      orderMonth: month,
      notes: 'Pewangi ocean breeze',
      waNotified: false,
      createdByUid: uid,
      createdByName: profile?.displayName || 'Pemilik',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch2.set(doc(db, 'orderTracking', code1), {
      orderCode: code1,
      branchId: b1Ref.id,
      branchName: 'A Laundry Pusat — Kemang',
      status: 'selesai',
      totalQtyLabel: '6 kg',
      estimatedFinish: 'Besok 17:00',
      createdByUid: uid,
      updatedAt: serverTimestamp(),
    });

    const o2Ref = doc(collection(db, 'orders'));
    const code2 = generateOrderCode('BNT');
    batch2.set(o2Ref, {
      orderCode: code2,
      branchId: b2Ref.id,
      branchName: 'A Laundry Cabang — Bintaro',
      customerId: c2Ref.id,
      customerName: 'Budi Santoso',
      customerPhone: '081577889900',
      customerAddress: 'Perum Bintaro Jaya Sektor 5',
      items: [
        { name: 'Cuci Komplit Express', unit: 'kg', qty: 4, price: 14000, subtotal: 56000 },
      ],
      totalQtyLabel: '4 kg',
      totalWeightKg: 4,
      totalAmount: 56000,
      paidAmount: 25000,
      paymentStatus: 'dp',
      paymentMethod: 'transfer',
      status: 'dicuci',
      estimatedFinish: 'Hari ini 20:00',
      orderDate: today,
      orderMonth: month,
      notes: 'Kemeja putih dipisah',
      waNotified: false,
      createdByUid: uid,
      createdByName: profile?.displayName || 'Pemilik',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch2.set(doc(db, 'orderTracking', code2), {
      orderCode: code2,
      branchId: b2Ref.id,
      branchName: 'A Laundry Cabang — Bintaro',
      status: 'dicuci',
      totalQtyLabel: '4 kg',
      estimatedFinish: 'Hari ini 20:00',
      createdByUid: uid,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch2.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'orders');
    }
  }, [branches.length, profile?.displayName, uid]);

  return (
    <DashboardDataContext.Provider
      value={{
        branches,
        customers: needsBranchAssignment ? [] : customers,
        orders: needsBranchAssignment ? [] : orders,
        teamMembers,
        teamInvites,
        servicePrices,
        attendanceRecords: needsBranchAssignment ? [] : attendanceRecords,
        branchEmployees: needsBranchAssignment ? [] : branchEmployees,
        branchEmployeeOptions,
        selectedEmployee,
        setSelectedEmployeeKey,
        settings,
        loadingData,
        selectedBranchId,
        isBranchLocked,
        assignedBranch,
        needsBranchAssignment,
        setSelectedBranchId,
        createBranch,
        updateBranch,
        deleteBranch,
        createCustomer,
        updateCustomer,
        deleteCustomer,
        createOrder,
        updateOrderStatus,
        updateOrderPayment,
        updateOrderDetails,
        markOrderWaNotified,
        deleteOrder,
        inviteTeamMember,
        updateTeamMember,
        updateTeamInvite,
        removeTeamMember,
        removeTeamInvite,
        saveServicePrice,
        deleteServicePrice,
        seedDefaultServices,
        saveSettings,
        checkInAttendance,
        checkOutAttendance,
        ownerCloseAttendance,
        ownerUpdateAttendance,
        deleteAttendanceRecord,
        createBranchEmployee,
        updateBranchEmployee,
        deleteBranchEmployee,
        seedInitialData,
      }}
    >
      {children}
    </DashboardDataContext.Provider>
  );
}

export function useDashboardData() {
  const ctx = useContext(DashboardDataContext);
  if (!ctx) throw new Error('useDashboardData must be used within DashboardDataProvider');
  return ctx;
}
