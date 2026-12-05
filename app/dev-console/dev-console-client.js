'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

const PIN_STORAGE_KEY = 'acadpk_dev_console_pin';

const PLAN_OPTIONS = [
  {
    id: 'starter',
    name: 'Starter',
    monthly: 999,
    annual: 9990,
    maxStudents: 50,
    maxStaff: 5,
    desc: 'Up to 50 students · 5 staff accounts · All core modules',
  },
  {
    id: 'growth',
    name: 'Growth',
    monthly: 1999,
    annual: 19990,
    maxStudents: 200,
    maxStaff: 20,
    desc: 'Up to 200 students · 20 staff accounts · Most popular',
  },
  {
    id: 'institute',
    name: 'Institute',
    monthly: 2999,
    annual: 29990,
    maxStudents: 500,
    maxStaff: 999,
    desc: '201–500 students · Unlimited staff · Priority support',
  },
];

function fmtRs(amount) {
  return `Rs ${Math.round(Number(amount || 0)).toLocaleString('en-US')}`;
}

function getStatusMeta(status) {
  switch (status) {
    case 'active':
      return {
        label: 'Active',
        canWrite: true,
        cls: 'bg-[#e3f6ee] text-[#00613f] border-[#bfe8d6]',
        dotCls: 'bg-[#00724a]',
      };
    case 'trialing':
      return {
        label: '30-Day Trial',
        canWrite: true,
        cls: 'bg-sky-50 text-sky-800 border-sky-200',
        dotCls: 'bg-sky-500',
      };
    case 'trial_expired':
      return {
        label: 'Trial Expired (Read-Only)',
        canWrite: false,
        cls: 'bg-rose-50 text-rose-700 border-rose-200',
        dotCls: 'bg-rose-500',
      };
    case 'readonly':
      return {
        label: 'Paused (Read-Only)',
        canWrite: false,
        cls: 'bg-rose-50 text-rose-700 border-rose-200',
        dotCls: 'bg-rose-500',
      };
    default:
      return {
        label: 'Expired (Read-Only)',
        canWrite: false,
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
        dotCls: 'bg-amber-500',
      };
  }
}

function formatDateShort(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getMonthKey(value) {
  if (!value) return 'unknown';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatMonthLabel(monthKey) {
  if (!monthKey || monthKey === 'unknown') return 'Unknown Date';
  const [y, m] = monthKey.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  if (Number.isNaN(d.getTime())) return monthKey;
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function normalizeWhatsAppPhone(phone) {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('03') && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  if (digits.startsWith('92')) return digits;
  return digits;
}

function copyText(text, onCopied) {
  if (!text || typeof navigator === 'undefined' || !navigator.clipboard) return;
  navigator.clipboard.writeText(String(text)).then(() => {
    if (onCopied) onCopied(text);
  });
}

function downloadCsv(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function callDevApi(pin, action, payload = {}) {
  const res = await fetch('/api/devconsole', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin, action, payload }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { data: null, error: data.error || 'Request failed.' };
  }
  return { data, error: null };
}

export default function DevConsoleClient() {
  const [devPin, setDevPin] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [checkingPin, setCheckingPin] = useState(true);

  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState('');

  const [institutes, setInstitutes] = useState([]);
  const [payments, setPayments] = useState([]);

  // Navigation: 'overview' | 'institutes' | 'payments' | 'revenue'
  const [activeTab, setActiveTab] = useState('overview');
  const [institutePreset, setInstitutePreset] = useState('all'); // 'all' | 'expiring' | 'over_capacity'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'trialing' | 'locked'
  const [searchQuery, setSearchQuery] = useState('');

  // Payments tab state
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all'); // 'all' | 'pending' | 'verified'
  const [paymentMonthFilter, setPaymentMonthFilter] = useState('all');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [selectedPaymentIds, setSelectedPaymentIds] = useState([]);
  const [deletingPayments, setDeletingPayments] = useState(false);

  // Inspector drawer state
  const [inspectedInstituteId, setInspectedInstituteId] = useState(null);

  // Modal state for activating/verifying a plan
  const [activateModal, setActivateModal] = useState(null);
  const [modalPlanId, setModalPlanId] = useState('growth');
  const [modalCycle, setModalCycle] = useState('monthly');
  const [modalDurationDays, setModalDurationDays] = useState(30);
  const [modalMethod, setModalMethod] = useState('jazzcash');
  const [modalRef, setModalRef] = useState('');
  const [modalAmount, setModalAmount] = useState(1999);
  const [allowCapacityOverride, setAllowCapacityOverride] = useState(false);

  const loadConsoleWithPin = useCallback(async (pinToUse, { silent = false } = {}) => {
    if (!pinToUse) return false;
    if (!silent) setLoading(true);
    setError('');

    const { data, error: apiErr } = await callDevApi(pinToUse, 'load');

    if (!silent) setLoading(false);

    if (apiErr) {
      setError(apiErr || 'Unable to unlock console.');
      return false;
    }

    setInstitutes(data?.institutes || []);
    setPayments(data?.payments || []);
    setLastSyncedAt(new Date());
    return true;
  }, []);

  useEffect(() => {
    const saved =
      typeof window !== 'undefined' ? window.sessionStorage.getItem(PIN_STORAGE_KEY) : '';
    if (saved) {
      setDevPin(saved);
      loadConsoleWithPin(saved).then((ok) => {
        if (ok) {
          setUnlocked(true);
        } else {
          window.sessionStorage.removeItem(PIN_STORAGE_KEY);
          setDevPin('');
        }
        setCheckingPin(false);
      });
    } else {
      setCheckingPin(false);
    }
  }, [loadConsoleWithPin]);

  useEffect(() => {
    if (!unlocked || !devPin || !autoRefresh) return;
    const timer = setInterval(() => {
      loadConsoleWithPin(devPin, { silent: true });
    }, 30000);
    return () => clearInterval(timer);
  }, [unlocked, devPin, autoRefresh, loadConsoleWithPin]);

  async function handleUnlockSubmit(e) {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (!cleaned) {
      setError('Please enter your Developer PIN.');
      return;
    }

    setCheckingPin(true);
    setError('');
    const { error: pinErr } = await callDevApi(cleaned, 'verify');

    if (pinErr) {
      setCheckingPin(false);
      setError('Invalid Developer PIN.');
      return;
    }

    setDevPin(cleaned);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(PIN_STORAGE_KEY, cleaned);
    }
    const ok = await loadConsoleWithPin(cleaned);
    setCheckingPin(false);
    if (ok) {
      setUnlocked(true);
      setPinInput('');
    }
  }

  function handleLockConsole() {
    setUnlocked(false);
    setDevPin('');
    setInstitutes([]);
    setPayments([]);
    setSelectedPaymentIds([]);
    setInspectedInstituteId(null);
    setAutoRefresh(false);
    setNotice('');
    setError('');
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(PIN_STORAGE_KEY);
    }
  }

  const normalizedPayments = useMemo(() => {
    return payments.map((p) => {
      const id = p.payment_id || p.id;
      const isPending = Boolean(p.notes && p.notes.toLowerCase().includes('awaiting'));
      const monthKey = getMonthKey(p.paid_at);
      return {
        ...p,
        resolvedId: id,
        isPending,
        monthKey,
        monthLabel: formatMonthLabel(monthKey),
        amountNum: Number(p.amount_pkr || 0),
      };
    });
  }, [payments]);

  const paymentsByInstitute = useMemo(() => {
    const map = new Map();
    for (const pay of normalizedPayments) {
      if (!pay.institute_id) continue;
      const existing = map.get(pay.institute_id) || {
        verifiedTotal: 0,
        pendingTotal: 0,
        count: 0,
        lastPaidAt: null,
        items: [],
      };
      existing.count += 1;
      existing.items.push(pay);
      if (pay.isPending) {
        existing.pendingTotal += pay.amountNum;
      } else {
        existing.verifiedTotal += pay.amountNum;
      }
      if (pay.paid_at && (!existing.lastPaidAt || new Date(pay.paid_at) > new Date(existing.lastPaidAt))) {
        existing.lastPaidAt = pay.paid_at;
      }
      map.set(pay.institute_id, existing);
    }
    return map;
  }, [normalizedPayments]);

  const enrichedInstitutes = useMemo(() => {
    return institutes.map((row) => {
      const isTrial =
        row.effective_status === 'trialing' || row.effective_status === 'trial_expired';
      const planFallback = PLAN_OPTIONS.find((p) => p.id === row.plan_id);
      const maxStudents = isTrial
        ? 100
        : typeof row.max_students === 'number'
          ? row.max_students
          : planFallback?.maxStudents ?? null;

      const studentCount = Number(row.student_count ?? 0);
      const staffCount = Number(row.staff_count ?? 0);
      const isOverCapacity =
        typeof maxStudents === 'number' && maxStudents >= 0 && studentCount > maxStudents;
      const isAtCapacity =
        typeof maxStudents === 'number' && maxStudents >= 0 && studentCount >= maxStudents;
      const usagePct =
        typeof maxStudents === 'number' && maxStudents > 0
          ? Math.min(100, Math.round((studentCount / maxStudents) * 100))
          : 0;

      const meta = getStatusMeta(row.effective_status);
      const isExpiredOrLocked = !meta.canWrite;
      const isEndingSoon =
        !isExpiredOrLocked &&
        row.days_remaining !== null &&
        row.days_remaining !== undefined &&
        row.days_remaining <= 5;

      const paySummary = paymentsByInstitute.get(row.institute_id) || {
        verifiedTotal: 0,
        pendingTotal: 0,
        count: 0,
        lastPaidAt: null,
        items: [],
      };

      const recommendedTier =
        studentCount > 200
          ? PLAN_OPTIONS[2]
          : studentCount > 50
            ? PLAN_OPTIONS[1]
            : PLAN_OPTIONS[0];
      const activePlanObj = planFallback || recommendedTier;
      const expectedRenewalAmount =
        row.billing_cycle === 'annual' ? activePlanObj.annual : activePlanObj.monthly;

      return {
        ...row,
        isTrial,
        maxStudentsResolved: maxStudents,
        studentCountResolved: studentCount,
        staffCountResolved: staffCount,
        isOverCapacity,
        isAtCapacity,
        usagePct,
        meta,
        isExpiredOrLocked,
        isEndingSoon,
        paySummary,
        recommendedTier,
        expectedRenewalAmount,
      };
    });
  }, [institutes, paymentsByInstitute]);

  const monthlyBreakdown = useMemo(() => {
    const map = new Map();
    const currentMonthKey = getMonthKey(new Date().toISOString());
    map.set(currentMonthKey, {
      monthKey: currentMonthKey,
      monthLabel: formatMonthLabel(currentMonthKey),
      verifiedTotal: 0,
      pendingTotal: 0,
      verifiedCount: 0,
      pendingCount: 0,
    });

    for (const pay of normalizedPayments) {
      const entry = map.get(pay.monthKey) || {
        monthKey: pay.monthKey,
        monthLabel: pay.monthLabel,
        verifiedTotal: 0,
        pendingTotal: 0,
        verifiedCount: 0,
        pendingCount: 0,
      };
      if (pay.isPending) {
        entry.pendingTotal += pay.amountNum;
        entry.pendingCount += 1;
      } else {
        entry.verifiedTotal += pay.amountNum;
        entry.verifiedCount += 1;
      }
      map.set(pay.monthKey, entry);
    }

    return Array.from(map.values()).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [normalizedPayments]);

  const stats = useMemo(() => {
    const total = enrichedInstitutes.length;
    const trialCount = enrichedInstitutes.filter((r) => r.effective_status === 'trialing').length;
    const activeCount = enrichedInstitutes.filter((r) => r.effective_status === 'active').length;
    const lockedCount = enrichedInstitutes.filter((r) => r.isExpiredOrLocked).length;
    const expiringSoonCount = enrichedInstitutes.filter((r) => r.isEndingSoon).length;
    const expiringOrExpired = enrichedInstitutes.filter(
      (r) => r.isExpiredOrLocked || r.isEndingSoon
    ).length;
    const overCapacityCount = enrichedInstitutes.filter((r) => r.isOverCapacity).length;

    const totalStudentsAcrossPlatform = enrichedInstitutes.reduce(
      (sum, r) => sum + r.studentCountResolved,
      0
    );

    const verifiedPayments = normalizedPayments.filter((p) => !p.isPending);
    const pendingPayments = normalizedPayments.filter((p) => p.isPending);

    const totalVerifiedRevenue = verifiedPayments.reduce((sum, p) => sum + p.amountNum, 0);
    const totalPendingAmount = pendingPayments.reduce((sum, p) => sum + p.amountNum, 0);

    const currentMonthKey = getMonthKey(new Date().toISOString());
    const currentMonthRow = monthlyBreakdown.find((m) => m.monthKey === currentMonthKey);
    const thisMonthRevenue = currentMonthRow?.verifiedTotal || 0;

    const activeMrr = enrichedInstitutes
      .filter((r) => r.effective_status === 'active')
      .reduce((sum, r) => {
        const planObj = PLAN_OPTIONS.find((p) => p.id === r.plan_id) || PLAN_OPTIONS[1];
        const monthlyEq =
          r.billing_cycle === 'annual' ? Math.round(planObj.annual / 12) : planObj.monthly;
        return sum + monthlyEq;
      }, 0);

    const dueInstitutes = enrichedInstitutes.filter(
      (r) =>
        (r.effective_status === 'active' &&
          r.days_remaining !== null &&
          r.days_remaining <= 30) ||
        r.effective_status === 'expired' ||
        r.effective_status === 'readonly'
    );
    const dueRenewalsTotal = dueInstitutes.reduce(
      (sum, r) => sum + r.expectedRenewalAmount,
      0
    );

    return {
      total,
      trialCount,
      activeCount,
      lockedCount,
      expiringSoonCount,
      expiringOrExpired,
      overCapacityCount,
      totalStudentsAcrossPlatform,
      pendingPaymentsCount: pendingPayments.length,
      totalVerifiedRevenue,
      totalPendingAmount,
      thisMonthRevenue,
      activeMrr,
      dueRenewalsTotal,
      dueInstitutesCount: dueInstitutes.length,
    };
  }, [enrichedInstitutes, normalizedPayments, monthlyBreakdown]);

  const filteredInstitutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedInstitutes.filter((row) => {
      if (institutePreset === 'expiring' && !row.isExpiredOrLocked && !row.isEndingSoon) {
        return false;
      }
      if (institutePreset === 'over_capacity' && !row.isOverCapacity) {
        return false;
      }

      if (statusFilter === 'active' && row.effective_status !== 'active') return false;
      if (statusFilter === 'trialing' && row.effective_status !== 'trialing') return false;
      if (statusFilter === 'locked' && !row.isExpiredOrLocked) return false;

      if (!q) return true;
      return (
        (row.institute_name || '').toLowerCase().includes(q) ||
        (row.owner_email || '').toLowerCase().includes(q) ||
        (row.institute_email || '').toLowerCase().includes(q) ||
        (row.city || '').toLowerCase().includes(q) ||
        (row.phone || '').toLowerCase().includes(q) ||
        (row.plan_id || '').toLowerCase().includes(q) ||
        (row.institute_id || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedInstitutes, institutePreset, statusFilter, searchQuery]);

  const filteredPayments = useMemo(() => {
    const q = paymentSearch.trim().toLowerCase();
    return normalizedPayments.filter((pay) => {
      if (paymentStatusFilter === 'pending' && !pay.isPending) return false;
      if (paymentStatusFilter === 'verified' && pay.isPending) return false;
      if (paymentMonthFilter !== 'all' && pay.monthKey !== paymentMonthFilter) return false;

      if (!q) return true;
      return (
        (pay.institute_name || '').toLowerCase().includes(q) ||
        (pay.plan_id || '').toLowerCase().includes(q) ||
        (pay.method || '').toLowerCase().includes(q) ||
        (pay.reference_no || '').toLowerCase().includes(q) ||
        (pay.notes || '').toLowerCase().includes(q)
      );
    });
  }, [normalizedPayments, paymentStatusFilter, paymentMonthFilter, paymentSearch]);

  const filteredPaymentsTotal = useMemo(
    () => filteredPayments.reduce((sum, p) => sum + p.amountNum, 0),
    [filteredPayments]
  );

  const inspectedRow = useMemo(
    () =>
      enrichedInstitutes.find((r) => r.institute_id === inspectedInstituteId) || null,
    [enrichedInstitutes, inspectedInstituteId]
  );

  function openActivateModal(instRow, linkedPayment = null) {
    const studentCount = instRow?.studentCountResolved ?? instRow?.student_count ?? 0;
    const minFittingPlan =
      studentCount > 200
        ? PLAN_OPTIONS[2]
        : studentCount > 50
          ? PLAN_OPTIONS[1]
          : PLAN_OPTIONS[0];

    const requestedPlanId =
      linkedPayment?.plan_id && PLAN_OPTIONS.some((p) => p.id === linkedPayment.plan_id)
        ? linkedPayment.plan_id
        : instRow?.plan_id && PLAN_OPTIONS.some((p) => p.id === instRow.plan_id)
          ? instRow.plan_id
          : minFittingPlan.id;

    const cycle = linkedPayment?.billing_cycle === 'annual' ? 'annual' : 'monthly';
    const planObj = PLAN_OPTIONS.find((p) => p.id === requestedPlanId) || minFittingPlan;
    const defaultPrice = cycle === 'annual' ? planObj.annual : planObj.monthly;

    setActivateModal({
      institute_id: instRow.institute_id,
      institute_name: instRow.institute_name,
      student_count: studentCount,
      payment_id: linkedPayment?.resolvedId || linkedPayment?.payment_id || null,
    });
    setModalPlanId(requestedPlanId);
    setModalCycle(cycle);
    setModalDurationDays(cycle === 'annual' ? 365 : 30);
    setModalMethod(linkedPayment?.method || 'jazzcash');
    setModalRef(linkedPayment?.reference_no || '');
    setModalAmount(linkedPayment?.amount_pkr || defaultPrice);
    setAllowCapacityOverride(false);
  }

  function handlePlanOrCycleChange(nextPlanId, nextCycle) {
    setModalPlanId(nextPlanId);
    setModalCycle(nextCycle);
    setModalDurationDays(nextCycle === 'annual' ? 365 : 30);
    const planObj = PLAN_OPTIONS.find((p) => p.id === nextPlanId) || PLAN_OPTIONS[1];
    setModalAmount(nextCycle === 'annual' ? planObj.annual : planObj.monthly);
    setAllowCapacityOverride(false);
  }

  async function handleExtend(instituteId, days) {
    setBusyId(instituteId);
    setNotice('');
    setError('');

    const { error: apiErr } = await callDevApi(devPin, 'extend', {
      instituteId,
      days,
      reason: `Extended +${days} days via Developer PIN`,
    });

    setBusyId('');
    if (apiErr) {
      setError(apiErr);
      return;
    }
    setNotice(`Extended access by +${days} days.`);
    await loadConsoleWithPin(devPin);
  }

  async function handleSetStatus(instituteId, status) {
    setBusyId(instituteId);
    setNotice('');
    setError('');

    const { error: apiErr } = await callDevApi(devPin, 'set_status', {
      instituteId,
      status,
      reason: `Set status to ${status} via Developer PIN`,
    });

    setBusyId('');
    if (apiErr) {
      setError(apiErr);
      return;
    }
    setNotice(`Subscription status updated to "${status}".`);
    await loadConsoleWithPin(devPin);
  }

  async function handleConfirmActivation(e) {
    e.preventDefault();
    if (!activateModal) return;
    setBusyId(activateModal.institute_id);
    setNotice('');
    setError('');

    const { error: apiErr } = await callDevApi(devPin, 'activate_plan', {
      instituteId: activateModal.institute_id,
      planId: modalPlanId,
      billingCycle: modalCycle,
      amountPkr: Number(modalAmount) || null,
      method: modalMethod,
      referenceNo: modalRef.trim() || null,
      paymentId: activateModal.payment_id,
    });

    setBusyId('');
    if (apiErr) {
      setError(apiErr);
      return;
    }

    setActivateModal(null);
    setNotice(
      `Verified payment & activated ${modalPlanId.toUpperCase()} (${modalCycle}, ${modalDurationDays}d).`
    );
    await loadConsoleWithPin(devPin);
  }

  function togglePaymentSelection(paymentId) {
    if (!paymentId) return;
    setSelectedPaymentIds((prev) =>
      prev.includes(paymentId) ? prev.filter((id) => id !== paymentId) : [...prev, paymentId]
    );
  }

  function toggleSelectAllVisiblePayments() {
    const visibleIds = filteredPayments.map((p) => p.resolvedId).filter(Boolean);
    if (visibleIds.length === 0) return;
    const allSelected = visibleIds.every((id) => selectedPaymentIds.includes(id));
    if (allSelected) {
      setSelectedPaymentIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedPaymentIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  }

  async function handleDeleteSelectedPayments() {
    if (selectedPaymentIds.length === 0) return;
    const count = selectedPaymentIds.length;
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `Delete ${count} selected payment ${count === 1 ? 'record' : 'records'} permanently? This cannot be undone.`
      )
    ) {
      return;
    }

    setDeletingPayments(true);
    setError('');
    setNotice('');

    const { error: apiErr } = await callDevApi(devPin, 'delete_payments', {
      paymentIds: selectedPaymentIds,
    });

    setDeletingPayments(false);
    if (apiErr) {
      setError(apiErr);
      return;
    }

    setSelectedPaymentIds([]);
    setNotice(`Deleted ${count} payment ${count === 1 ? 'record' : 'records'}.`);
    await loadConsoleWithPin(devPin);
  }

  function handleExportInstitutesCsv() {
    downloadCsv(
      `acadpk-institutes-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Institute ID',
        'Institute Name',
        'Owner Email',
        'Phone',
        'City',
        'Status',
        'Plan',
        'Cycle',
        'Students',
        'Max Students',
        'Days Left',
        'Period End',
        'Total Verified Paid (PKR)',
      ],
      filteredInstitutes.map((r) => [
        r.institute_id,
        r.institute_name || '',
        r.owner_email || r.institute_email || '',
        r.phone || '',
        r.city || '',
        r.effective_status || '',
        r.plan_id || '',
        r.billing_cycle || '',
        r.studentCountResolved,
        r.maxStudentsResolved ?? 'Unlimited',
        r.days_remaining ?? '',
        r.current_period_end || '',
        r.paySummary.verifiedTotal,
      ])
    );
  }

  function handleExportPaymentsCsv() {
    downloadCsv(
      `acadpk-payments-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Payment ID',
        'Date',
        'Month',
        'Institute',
        'Plan',
        'Cycle',
        'Amount (PKR)',
        'Method',
        'Reference / TID',
        'Status',
        'Notes',
      ],
      filteredPayments.map((p) => [
        p.resolvedId || '',
        p.paid_at || '',
        p.monthLabel,
        p.institute_name || '',
        p.plan_id || '',
        p.billing_cycle || '',
        p.amountNum,
        p.method || '',
        p.reference_no || '',
        p.isPending ? 'Pending' : 'Verified',
        p.notes || '',
      ])
    );
  }

  if (checkingPin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white rounded-[20px] border border-[#e5e9ee] p-6 text-sm text-[#64748b] text-center">
          Checking developer console session…
        </div>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
        <div className="bg-white rounded-[24px] border border-[#e5e9ee] p-6 sm:p-8 shadow-xs">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e3f6ee] text-[11px] font-extrabold uppercase tracking-wider text-[#00613f]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00724a]" />
            AcadPK Founder &amp; Admin Console
          </div>
          <h1 className="text-2xl font-extrabold text-[#0f172a] mt-3">
            Enter Developer PIN
          </h1>
          <p className="text-xs text-[#64748b] mt-1 leading-relaxed">
            Manage all enrolled academies, verify JazzCash/Easypaisa/Bank payments, track monthly revenue &amp; due renewals, and enforce plan limits.
          </p>

          <form onSubmit={handleUnlockSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1.5">
                Developer PIN
              </label>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••••"
                autoFocus
                className="w-full px-3.5 py-3 rounded-[13px] border-[1.5px] border-[#e5e9ee] text-sm font-semibold tracking-widest focus:outline-none focus:border-[#00613f]"
              />
            </div>

            {error && (
              <div className="p-3 rounded-[13px] bg-[#fff1f3] border border-[#fecdd6] text-xs font-semibold text-[#9f1239]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={checkingPin || loading}
              className="w-full py-3 px-4 rounded-[14px] bg-[#004d33] hover:bg-[#003d29] text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              {checkingPin || loading ? 'Unlocking…' : 'Unlock Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const selectedModalPlan =
    PLAN_OPTIONS.find((p) => p.id === modalPlanId) || PLAN_OPTIONS[1];
  const modalExceedsCapacity =
    activateModal && activateModal.student_count > selectedModalPlan.maxStudents;
  const allVisiblePaymentsSelected =
    filteredPayments.length > 0 &&
    filteredPayments.every((p) => selectedPaymentIds.includes(p.resolvedId));

  return (
    <div className="max-w-[1220px] mx-auto px-4 sm:px-7 py-6 sm:py-7 text-[#0f172a] text-[15px] leading-relaxed space-y-6">
      {/* Page Title & Top Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#e3f6ee] text-[#00724a]">
              <span className="w-[7px] h-[7px] rounded-full bg-current animate-pulse" />
              Founder Control Center · Live
            </span>
            {lastSyncedAt && (
              <span className="text-xs text-[#64748b]">
                Synced{' '}
                {lastSyncedAt.toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            )}
          </div>
          <h1 className="text-[26px] sm:text-[30px] font-extrabold tracking-tight mt-2">
            AcadPK Admin &amp; Revenue Dashboard
          </h1>
          <p className="text-[#64748b] text-sm mt-0.5">
            Track monthly earnings, due renewals, pending TIDs, and tenant capacity across all academies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`px-3.5 py-2 rounded-[12px] border text-xs font-bold cursor-pointer transition-colors ${
              autoRefresh
                ? 'bg-[#e3f6ee] border-[#bfe8d6] text-[#00613f]'
                : 'bg-white border-[#e5e9ee] text-[#475569] hover:bg-[#f7f9fb]'
            }`}
          >
            {autoRefresh ? 'Auto-Sync: 30s ON' : 'Auto-Sync: OFF'}
          </button>
          <button
            type="button"
            onClick={() => loadConsoleWithPin(devPin)}
            disabled={loading}
            className="px-4 py-2 rounded-[12px] border border-[#e5e9ee] bg-white hover:bg-[#f7f9fb] text-xs font-bold text-[#0f172a] cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={handleLockConsole}
            className="px-3.5 py-2 rounded-[12px] border border-[#e5e9ee] bg-[#f4f7f9] hover:bg-slate-200 text-xs font-bold text-[#334155] cursor-pointer"
          >
            Lock PIN
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#e5e9ee]">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'institutes', label: `Institutes (${institutes.length})` },
          {
            id: 'payments',
            label: `Payments (${normalizedPayments.length})`,
            badge: stats.pendingPaymentsCount > 0 ? stats.pendingPaymentsCount : null,
          },
          { id: 'revenue', label: 'Monthly Revenue & Dues' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 font-bold text-[15px] border-b-[3px] -mb-px cursor-pointer transition-colors ${
                active
                  ? 'text-[#00613f] border-[#00613f]'
                  : 'text-[#64748b] hover:text-[#0f172a] border-transparent'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#fffbeb] text-[#b45309] border border-[#fde8b3]">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-[#fff1f3] border border-[#fecdd6] text-xs sm:text-sm font-semibold text-[#9f1239] flex items-start justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            className="text-xs font-bold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div className="p-4 rounded-2xl bg-[#e3f6ee] border border-[#bfe8d6] text-xs sm:text-sm font-semibold text-[#00613f] flex items-start justify-between gap-3">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-xs font-bold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ==================== 1. OVERVIEW SCREEN ==================== */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {stats.pendingPaymentsCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3.5 rounded-2xl px-5 py-4 border bg-[#fffbeb] border-[#fde8b3]">
              <div className="text-sm">
                <b>
                  {stats.pendingPaymentsCount}{' '}
                  {stats.pendingPaymentsCount === 1 ? 'payment' : 'payments'} awaiting verification (
                  {fmtRs(stats.totalPendingAmount)}).
                </b>{' '}
                Review the TIDs and activate the academies.
              </div>
              <button
                type="button"
                onClick={() => {
                  setPaymentStatusFilter('pending');
                  setActiveTab('payments');
                }}
                className="px-4 py-2 rounded-[11px] bg-[#004d33] hover:bg-[#003d29] text-white text-xs font-bold cursor-pointer"
              >
                Verify payments
              </button>
            </div>
          )}

          <div
            style={{
              background: 'radial-gradient(circle at 90% 10%, #0a7a52 0%, transparent 45%), #004d33',
            }}
            className="rounded-[26px] p-6 sm:p-8 text-white flex flex-wrap items-center justify-between gap-6"
          >
            <div className="flex-1 min-w-[260px]">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-white/15 text-[#c9f0de]">
                <span className="w-[7px] h-[7px] rounded-full bg-current" />
                Total Verified Revenue
              </span>
              <h2 className="text-[34px] sm:text-[42px] font-extrabold tracking-tight mt-3 mb-1">
                {fmtRs(stats.totalVerifiedRevenue)}
              </h2>
              <p className="text-white/80 text-sm sm:text-[15px]">
                {fmtRs(stats.thisMonthRevenue)} collected this month · {fmtRs(stats.activeMrr)}/mo active MRR across {stats.activeCount} paid {stats.activeCount === 1 ? 'academy' : 'academies'}.
              </p>

              <div className="flex flex-wrap gap-6 sm:gap-8 my-5">
                <div>
                  <small className="block text-white/70 text-xs font-bold uppercase tracking-wider">
                    Due / Renewals (30d)
                  </small>
                  <b className="text-[18px] text-[#ffd27a]">{fmtRs(stats.dueRenewalsTotal)}</b>
                </div>
                <div>
                  <small className="block text-white/70 text-xs font-bold uppercase tracking-wider">
                    Pending Verification
                  </small>
                  <b className="text-[18px]">{fmtRs(stats.totalPendingAmount)}</b>
                </div>
                <div>
                  <small className="block text-white/70 text-xs font-bold uppercase tracking-wider">
                    Total Students Hosted
                  </small>
                  <b className="text-[18px]">{stats.totalStudentsAcrossPlatform.toLocaleString()}</b>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('revenue')}
                  className="px-5 py-3 rounded-[14px] bg-white hover:bg-[#eefaf4] text-[#004d33] font-bold text-sm transition-colors cursor-pointer"
                >
                  View monthly ledger
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('institutes')}
                  className="px-5 py-3 rounded-[14px] border-[1.5px] border-white/35 hover:bg-white/10 text-white font-bold text-sm transition-colors cursor-pointer"
                >
                  Manage institutes
                </button>
              </div>
            </div>

            <div className="bg-white/10 border border-white/15 rounded-[20px] p-5 min-w-[230px] space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#c9f0de]">
                Tenant Breakdown
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/80">Total Academies</span>
                <b>{stats.total}</b>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/80">Active Paid</span>
                <b className="text-[#5eeab0]">{stats.activeCount}</b>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/80">30-Day Trial</span>
                <b>{stats.trialCount}</b>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/80">Expired / Read-Only</span>
                <b className="text-[#ff9db1]">{stats.lockedCount}</b>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold">Monthly Earnings</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('revenue')}
                  className="text-xs font-bold text-[#00613f] hover:underline cursor-pointer"
                >
                  Full report →
                </button>
              </div>
              <p className="text-[13px] text-[#64748b] mt-0.5">
                Recent months verified collections.
              </p>

              <div className="space-y-3.5 mt-4">
                {monthlyBreakdown.slice(0, 4).map((m) => {
                  const maxVal = Math.max(
                    1,
                    ...monthlyBreakdown.map((item) => item.verifiedTotal + item.pendingTotal)
                  );
                  const pct = Math.round((m.verifiedTotal / maxVal) * 100);
                  return (
                    <div key={m.monthKey}>
                      <div className="flex justify-between text-sm font-semibold">
                        <span>{m.monthLabel}</span>
                        <span className="font-extrabold text-[#00613f]">
                          {fmtRs(m.verifiedTotal)}
                        </span>
                      </div>
                      <div className="h-2 bg-[#e8edf0] rounded-full overflow-hidden mt-1.5">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#00724a] to-[#0f9d6a]"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                      {m.pendingTotal > 0 && (
                        <p className="text-[11px] text-[#b45309] mt-0.5">
                          + {fmtRs(m.pendingTotal)} pending ({m.pendingCount})
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold">Expiring &amp; Due</h3>
                <button
                  type="button"
                  onClick={() => {
                    setInstitutePreset('expiring');
                    setActiveTab('institutes');
                  }}
                  className="text-xs font-bold text-[#00613f] hover:underline cursor-pointer"
                >
                  View all →
                </button>
              </div>
              <p className="text-[13px] text-[#64748b] mt-0.5">
                Academies ending within 5 days or currently locked.
              </p>

              {enrichedInstitutes.filter((r) => r.isExpiredOrLocked || r.isEndingSoon).length ===
              0 ? (
                <p className="text-sm text-[#64748b] py-6">
                  All active academies have more than 5 days remaining.
                </p>
              ) : (
                <div className="space-y-3 mt-4">
                  {enrichedInstitutes
                    .filter((r) => r.isExpiredOrLocked || r.isEndingSoon)
                    .slice(0, 4)
                    .map((inst) => (
                      <div
                        key={inst.institute_id}
                        className="p-3 rounded-2xl border border-[#e5e9ee] flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate">
                            {inst.institute_name || 'Unnamed Institute'}
                          </p>
                          <p className="text-xs text-[#64748b]">
                            {inst.isExpiredOrLocked
                              ? 'Read-only locked'
                              : `${inst.days_remaining}d left`}{' '}
                            · Due {fmtRs(inst.expectedRenewalAmount)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openActivateModal(inst)}
                          className="px-3 py-1.5 rounded-[10px] bg-[#004d33] hover:bg-[#003d29] text-white text-xs font-bold shrink-0 cursor-pointer"
                        >
                          Renew
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <h3 className="text-lg font-extrabold">Tier Distribution</h3>
              <p className="text-[13px] text-[#64748b] mt-0.5">
                How academies are distributed across tiers.
              </p>

              <div className="space-y-3 mt-4 text-sm">
                {PLAN_OPTIONS.map((plan) => {
                  const count = enrichedInstitutes.filter(
                    (r) => !r.isTrial && r.plan_id === plan.id
                  ).length;
                  return (
                    <div
                      key={plan.id}
                      className="flex items-center justify-between p-3 rounded-2xl bg-[#f4f7f9]"
                    >
                      <div>
                        <b className="block">{plan.name}</b>
                        <span className="text-xs text-[#64748b]">
                          {fmtRs(plan.monthly)}/mo · ≤ {plan.maxStudents} students
                        </span>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-white border border-[#e5e9ee] font-extrabold text-xs">
                        {count} {count === 1 ? 'academy' : 'academies'}
                      </span>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between p-3 rounded-2xl bg-[#f0f9ff] border border-sky-100">
                  <div>
                    <b className="block text-sky-900">30-Day Free Trial</b>
                    <span className="text-xs text-sky-700">Rs 0 · ≤ 100 students</span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white border border-sky-200 font-extrabold text-xs text-sky-900">
                    {stats.trialCount} {stats.trialCount === 1 ? 'academy' : 'academies'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. INSTITUTES TAB ==================== */}
      {activeTab === 'institutes' && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-[#eaeff2]">
                {[
                  { id: 'all', label: `All (${institutes.length})` },
                  { id: 'expiring', label: `Expiring / Locked (${stats.expiringOrExpired})` },
                  { id: 'over_capacity', label: `Over Cap (${stats.overCapacityCount})` },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setInstitutePreset(preset.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      institutePreset === preset.id
                        ? 'bg-white text-[#004d33] shadow-2xs'
                        : 'text-[#64748b]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 text-xs font-bold">
                {[
                  { id: 'all', label: 'Any Status' },
                  { id: 'active', label: 'Active' },
                  { id: 'trialing', label: 'Trialing' },
                  { id: 'locked', label: 'Read-Only' },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setStatusFilter(chip.id)}
                    className={`px-3 py-1.5 rounded-full border cursor-pointer transition-colors ${
                      statusFilter === chip.id
                        ? 'bg-[#004d33] text-white border-[#004d33]'
                        : 'bg-white text-[#475569] border-[#e5e9ee] hover:bg-[#f7f9fb]'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, email, city, phone, plan…"
                className="w-full sm:w-72 px-3.5 py-2 rounded-[12px] border border-[#e5e9ee] bg-white text-xs sm:text-sm focus:outline-none focus:border-[#00613f]"
              />
              <button
                type="button"
                onClick={handleExportInstitutesCsv}
                className="px-3.5 py-2 rounded-[12px] border border-[#e5e9ee] bg-white hover:bg-[#f7f9fb] text-xs font-bold text-[#334155] cursor-pointer"
              >
                Export CSV
              </button>
            </div>
          </div>

          <div className="bg-white rounded-[20px] border border-[#e5e9ee] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e5e9ee] bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                    <th className="py-3.5 px-4">Academy &amp; Contact</th>
                    <th className="py-3.5 px-4">Plan &amp; LTV</th>
                    <th className="py-3.5 px-4">Access &amp; Due Date</th>
                    <th className="py-3.5 px-4">Students / Cap</th>
                    <th className="py-3.5 px-4 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1f3] text-xs sm:text-sm">
                  {filteredInstitutes.map((row) => {
                    const isBusy = busyId === row.institute_id;
                    return (
                      <tr key={row.institute_id} className="hover:bg-[#f8fafc] align-top">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <p className="font-extrabold text-[#0f172a]">
                              {row.institute_name || 'Unnamed Institute'}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(row.institute_id, () =>
                                  setNotice(`Copied ID for ${row.institute_name || 'institute'}.`)
                                )
                              }
                              title="Copy Institute ID"
                              className="px-1.5 py-0.5 rounded bg-[#f1f4f6] hover:bg-slate-200 text-[10px] font-mono text-[#64748b] cursor-pointer"
                            >
                              ID
                            </button>
                          </div>
                          <p className="text-xs font-medium text-[#334155] mt-0.5">
                            {row.owner_email || row.institute_email || 'No email on file'}
                          </p>
                          <p className="text-xs text-[#64748b]">
                            {[row.city, row.phone].filter(Boolean).join(' · ') || 'No city or phone'}
                          </p>
                          <p className="text-[11px] text-[#94a3b8] mt-0.5">
                            Joined {formatDateShort(row.enrolled_at)}
                          </p>
                        </td>

                        <td className="py-3.5 px-4">
                          <p className="font-bold text-[#0f172a] capitalize">
                            {row.isTrial ? '30-Day Trial' : row.plan_name || row.plan_id || '—'}
                          </p>
                          <p className="text-xs text-[#64748b] capitalize">
                            {row.isTrial
                              ? `Suggested: ${row.recommendedTier.name} (${fmtRs(row.recommendedTier.monthly)}/mo)`
                              : `${row.billing_cycle || 'monthly'} · Due ${fmtRs(row.expectedRenewalAmount)}`}
                          </p>
                          <p className="text-xs font-bold text-[#00613f] mt-1">
                            Paid: {fmtRs(row.paySummary.verifiedTotal)}
                            {row.paySummary.count > 0 && ` (${row.paySummary.count})`}
                          </p>
                          {row.isOverCapacity && (
                            <span className="inline-flex mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              Over Plan Limit
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${row.meta.cls}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${row.meta.dotCls}`} />
                            {row.meta.label}
                          </span>
                          <p className="text-xs font-semibold text-[#334155] mt-1">
                            {row.days_remaining !== null && row.days_remaining !== undefined
                              ? `${row.days_remaining} ${row.days_remaining === 1 ? 'day' : 'days'} left`
                              : '—'}
                          </p>
                          {row.current_period_end && (
                            <p className="text-[11px] text-[#94a3b8]">
                              Ends {formatDateShort(row.current_period_end)}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 min-w-[130px]">
                          <p className="font-extrabold text-[#0f172a]">
                            {row.studentCountResolved}
                            {row.maxStudentsResolved !== null && row.maxStudentsResolved >= 0
                              ? ` / ${row.maxStudentsResolved}`
                              : ' / ∞'}
                          </p>
                          {row.maxStudentsResolved !== null && row.maxStudentsResolved > 0 && (
                            <div className="w-28 h-1.5 bg-[#e8edf0] rounded-full overflow-hidden mt-1.5">
                              <div
                                className={`h-full rounded-full ${
                                  row.isOverCapacity
                                    ? 'bg-rose-500'
                                    : row.isAtCapacity
                                      ? 'bg-amber-500'
                                      : 'bg-[#00724a]'
                                }`}
                                style={{ width: `${row.usagePct}%` }}
                              />
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectedInstituteId(row.institute_id)}
                              className="px-2.5 py-1.5 rounded-[9px] border border-[#e5e9ee] hover:bg-[#f1f4f6] text-[11px] font-bold text-[#334155] cursor-pointer"
                            >
                              Details
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleExtend(row.institute_id, 7)}
                              className="px-2.5 py-1.5 rounded-[9px] border border-[#e5e9ee] hover:bg-[#f1f4f6] text-[11px] font-bold text-[#334155] cursor-pointer disabled:opacity-50"
                            >
                              +7d
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openActivateModal(row)}
                              className="px-2.5 py-1.5 rounded-[9px] bg-[#004d33] hover:bg-[#003d29] text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                            >
                              Activate Plan
                            </button>
                            {row.isExpiredOrLocked ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSetStatus(row.institute_id, 'active')}
                                className="px-2.5 py-1.5 rounded-[9px] bg-[#e3f6ee] hover:bg-[#d1f0e2] border border-[#bfe8d6] text-[11px] font-bold text-[#00613f] cursor-pointer disabled:opacity-50"
                              >
                                Unblock
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSetStatus(row.institute_id, 'expired')}
                                className="px-2.5 py-1.5 rounded-[9px] bg-[#fff1f3] hover:bg-rose-100 border border-[#fecdd6] text-[11px] font-bold text-[#9f1239] cursor-pointer disabled:opacity-50"
                              >
                                Lock
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredInstitutes.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-xs text-[#64748b]">
                        No matching institutes found for this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. PAYMENTS TAB ==================== */}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#e5e9ee] rounded-[18px] p-4 sm:p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                Filtered Total ({filteredPayments.length})
              </span>
              <b className="block text-[26px] sm:text-[28px] mt-1 tracking-tight">
                {fmtRs(filteredPaymentsTotal)}
              </b>
            </div>
            <div className="bg-white border border-[#e5e9ee] rounded-[18px] p-4 sm:p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#00613f]">
                Verified Collected
              </span>
              <b className="block text-[26px] sm:text-[28px] mt-1 tracking-tight text-[#00613f]">
                {fmtRs(stats.totalVerifiedRevenue)}
              </b>
            </div>
            <div className="bg-white border border-[#e5e9ee] rounded-[18px] p-4 sm:p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#b45309]">
                Awaiting Verification
              </span>
              <b className="block text-[26px] sm:text-[28px] mt-1 tracking-tight text-[#b45309]">
                {fmtRs(stats.totalPendingAmount)}
              </b>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: `All (${normalizedPayments.length})` },
                { id: 'pending', label: `Pending (${stats.pendingPaymentsCount})` },
                {
                  id: 'verified',
                  label: `Verified (${normalizedPayments.length - stats.pendingPaymentsCount})`,
                },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setPaymentStatusFilter(chip.id);
                    setSelectedPaymentIds([]);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                    paymentStatusFilter === chip.id
                      ? 'bg-[#004d33] text-white border-[#004d33]'
                      : 'bg-white text-[#475569] border-[#e5e9ee]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}

              <select
                value={paymentMonthFilter}
                onChange={(e) => {
                  setPaymentMonthFilter(e.target.value);
                  setSelectedPaymentIds([]);
                }}
                className="px-3 py-1.5 rounded-full border border-[#e5e9ee] bg-white text-xs font-bold text-[#334155]"
              >
                <option value="all">All Months</option>
                {monthlyBreakdown.map((m) => (
                  <option key={m.monthKey} value={m.monthKey}>
                    {m.monthLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedPaymentIds.length > 0 && (
                <button
                  type="button"
                  disabled={deletingPayments}
                  onClick={handleDeleteSelectedPayments}
                  className="px-3.5 py-2 rounded-[12px] bg-[#be2a4b] hover:bg-[#9f1239] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {deletingPayments
                    ? 'Deleting…'
                    : `Delete Selected (${selectedPaymentIds.length})`}
                </button>
              )}
              <input
                type="text"
                value={paymentSearch}
                onChange={(e) => setPaymentSearch(e.target.value)}
                placeholder="Search academy, TID, method…"
                className="w-full sm:w-64 px-3.5 py-2 rounded-[12px] border border-[#e5e9ee] bg-white text-xs sm:text-sm focus:outline-none focus:border-[#00613f]"
              />
              <button
                type="button"
                onClick={handleExportPaymentsCsv}
                className="px-3.5 py-2 rounded-[12px] border border-[#e5e9ee] bg-white hover:bg-[#f7f9fb] text-xs font-bold text-[#334155] cursor-pointer"
              >
                Export CSV
              </button>
            </div>
          </div>

          <div className="bg-white rounded-[20px] border border-[#e5e9ee] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e5e9ee] bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                    <th className="py-3.5 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={allVisiblePaymentsSelected}
                        onChange={toggleSelectAllVisiblePayments}
                        aria-label="Select all visible payments"
                        className="rounded border-slate-300 text-[#00613f] focus:ring-[#00613f] cursor-pointer"
                      />
                    </th>
                    <th className="py-3.5 px-4">Date &amp; Month</th>
                    <th className="py-3.5 px-4">Academy</th>
                    <th className="py-3.5 px-4">Plan &amp; Amount</th>
                    <th className="py-3.5 px-4">Method &amp; TID</th>
                    <th className="py-3.5 px-4">Status &amp; Notes</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1f3] text-xs sm:text-sm">
                  {filteredPayments.map((pay) => {
                    const isSelected = selectedPaymentIds.includes(pay.resolvedId);
                    const matchedInst = enrichedInstitutes.find(
                      (i) => i.institute_id === pay.institute_id
                    ) || {
                      institute_id: pay.institute_id,
                      institute_name: pay.institute_name || 'Institute',
                      plan_id: pay.plan_id,
                      studentCountResolved: 0,
                    };

                    return (
                      <tr
                        key={pay.resolvedId}
                        className={isSelected ? 'bg-[#f1faf6]' : 'hover:bg-[#f8fafc]'}
                      >
                        <td className="py-3.5 px-4">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => togglePaymentSelection(pay.resolvedId)}
                            aria-label={`Select payment ${pay.reference_no || pay.resolvedId}`}
                            className="rounded border-slate-300 text-[#00613f] focus:ring-[#00613f] cursor-pointer"
                          />
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#0f172a]">
                            {formatDateShort(pay.paid_at)}
                          </p>
                          <p className="text-[11px] text-[#64748b]">{pay.monthLabel}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-extrabold text-[#0f172a]">
                            {pay.institute_name || 'Institute'}
                          </p>
                          <p className="text-xs text-[#64748b]">
                            {[pay.institute_city, pay.institute_phone].filter(Boolean).join(' · ') ||
                              '—'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-[#334155] capitalize">
                            {pay.plan_id} ({pay.billing_cycle})
                          </p>
                          <p className="text-xs font-extrabold text-[#00613f]">
                            {fmtRs(pay.amountNum)}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#334155] uppercase text-xs">
                            {(pay.method || '').replace('_', ' / ')}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-xs bg-[#f1f4f6] px-2 py-0.5 rounded-[7px] text-[#0f172a]">
                              {pay.reference_no || 'No TID'}
                            </span>
                            {pay.reference_no && (
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(pay.reference_no, () =>
                                    setNotice(`Copied TID ${pay.reference_no}`)
                                  )
                                }
                                className="text-[11px] font-bold text-[#00613f] hover:underline cursor-pointer"
                              >
                                Copy
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 max-w-[240px]">
                          {pay.isPending ? (
                            <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#fffbeb] text-[#b45309] border border-[#fde8b3]">
                              Pending
                            </span>
                          ) : (
                            <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#e3f6ee] text-[#00724a]">
                              Verified
                            </span>
                          )}
                          {pay.notes && (
                            <p className="text-[11px] text-[#64748b] mt-1 line-clamp-2">
                              {pay.notes}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openActivateModal(matchedInst, pay)}
                            className="px-3 py-1.5 rounded-[9px] bg-[#004d33] hover:bg-[#003d29] text-xs font-bold text-white cursor-pointer"
                          >
                            {pay.isPending ? 'Verify & Activate' : 'Re-Verify'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredPayments.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-[#64748b]">
                        No payment records match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. MONTHLY REVENUE & DUES TAB ==================== */}
      {activeTab === 'revenue' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                All-Time Verified
              </span>
              <b className="block text-[28px] mt-2 tracking-tight text-[#00613f]">
                {fmtRs(stats.totalVerifiedRevenue)}
              </b>
              <p className="text-xs text-[#64748b] mt-1">
                {normalizedPayments.filter((p) => !p.isPending).length} verified transactions
              </p>
            </div>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                This Month Collected
              </span>
              <b className="block text-[28px] mt-2 tracking-tight">
                {fmtRs(stats.thisMonthRevenue)}
              </b>
              <p className="text-xs text-[#64748b] mt-1">
                {formatMonthLabel(getMonthKey(new Date().toISOString()))}
              </p>
            </div>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#b45309]">
                Pending Verification
              </span>
              <b className="block text-[28px] mt-2 tracking-tight text-[#b45309]">
                {fmtRs(stats.totalPendingAmount)}
              </b>
              <p className="text-xs text-[#64748b] mt-1">
                {stats.pendingPaymentsCount} unverified submissions
              </p>
            </div>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#9f1239]">
                Renewals Due (30d + Overdue)
              </span>
              <b className="block text-[28px] mt-2 tracking-tight text-[#9f1239]">
                {fmtRs(stats.dueRenewalsTotal)}
              </b>
              <p className="text-xs text-[#64748b] mt-1">
                Across {stats.dueInstitutesCount}{' '}
                {stats.dueInstitutesCount === 1 ? 'academy' : 'academies'}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-lg font-extrabold">Month-by-Month Revenue Ledger</h3>
                <p className="text-[13px] text-[#64748b]">
                  Click any month to inspect its individual payment transactions.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportPaymentsCsv}
                className="px-3.5 py-2 rounded-[11px] border border-[#e5e9ee] hover:bg-[#f7f9fb] text-xs font-bold cursor-pointer"
              >
                Download CSV
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Month
                    </th>
                    <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Verified Payments
                    </th>
                    <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Verified Amount
                    </th>
                    <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Pending Amount
                    </th>
                    <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Gross Logged
                    </th>
                    <th className="text-right text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Drilldown
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyBreakdown.map((m) => (
                    <tr key={m.monthKey} className="border-b border-[#eef1f3] last:border-0">
                      <td className="py-3.5 px-3.5 font-extrabold">{m.monthLabel}</td>
                      <td className="py-3.5 px-3.5 text-[#475569]">
                        {m.verifiedCount} verified
                        {m.pendingCount > 0 ? ` · ${m.pendingCount} pending` : ''}
                      </td>
                      <td className="py-3.5 px-3.5 font-extrabold text-[#00613f]">
                        {fmtRs(m.verifiedTotal)}
                      </td>
                      <td className="py-3.5 px-3.5 font-semibold text-[#b45309]">
                        {m.pendingTotal > 0 ? fmtRs(m.pendingTotal) : '—'}
                      </td>
                      <td className="py-3.5 px-3.5 font-bold">
                        {fmtRs(m.verifiedTotal + m.pendingTotal)}
                      </td>
                      <td className="py-3.5 px-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentMonthFilter(m.monthKey);
                            setPaymentStatusFilter('all');
                            setActiveTab('payments');
                          }}
                          className="px-3 py-1.5 rounded-[9px] border border-[#e5e9ee] hover:bg-[#f7f9fb] text-xs font-bold cursor-pointer"
                        >
                          View Payments
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
            <h3 className="text-lg font-extrabold">Upcoming &amp; Overdue Dues</h3>
            <p className="text-[13px] text-[#64748b] mt-0.5 mb-4">
              Paid academies whose subscription has ended or renews within the next 30 days.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Academy
                    </th>
                    <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Plan &amp; Cycle
                    </th>
                    <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Due Date
                    </th>
                    <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Expected Due
                    </th>
                    <th className="text-right text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {enrichedInstitutes
                    .filter(
                      (r) =>
                        !r.isTrial &&
                        (r.isExpiredOrLocked ||
                          (r.days_remaining !== null && r.days_remaining <= 30))
                    )
                    .sort((a, b) => (a.days_remaining ?? -1) - (b.days_remaining ?? -1))
                    .map((inst) => (
                      <tr key={inst.institute_id} className="border-b border-[#eef1f3] last:border-0">
                        <td className="py-3.5 px-3.5">
                          <b className="block">{inst.institute_name || 'Unnamed Institute'}</b>
                          <span className="text-xs text-[#64748b]">
                            {inst.phone || inst.owner_email || '—'}
                          </span>
                        </td>
                        <td className="py-3.5 px-3.5 capitalize">
                          {inst.plan_id} ({inst.billing_cycle || 'monthly'})
                        </td>
                        <td className="py-3.5 px-3.5">
                          <span
                            className={`font-semibold ${
                              inst.isExpiredOrLocked ? 'text-[#9f1239]' : 'text-[#334155]'
                            }`}
                          >
                            {formatDateShort(inst.current_period_end)}
                          </span>
                          <span className="block text-xs text-[#64748b]">
                            {inst.isExpiredOrLocked
                              ? 'Overdue (Read-Only)'
                              : `${inst.days_remaining}d remaining`}
                          </span>
                        </td>
                        <td className="py-3.5 px-3.5 font-extrabold text-[#00613f]">
                          {fmtRs(inst.expectedRenewalAmount)}
                        </td>
                        <td className="py-3.5 px-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openActivateModal(inst)}
                            className="px-3 py-1.5 rounded-[9px] bg-[#004d33] hover:bg-[#003d29] text-xs font-bold text-white cursor-pointer"
                          >
                            Record Renewal
                          </button>
                        </td>
                      </tr>
                    ))}

                  {enrichedInstitutes.filter(
                    (r) =>
                      !r.isTrial &&
                      (r.isExpiredOrLocked ||
                        (r.days_remaining !== null && r.days_remaining <= 30))
                  ).length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#64748b]">
                        No paid academies are overdue or due within the next 30 days.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== INSTITUTE INSPECTOR DRAWER ==================== */}
      {inspectedRow && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          onClick={() => setInspectedInstituteId(null)}
        >
          <div
            className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-[#e5e9ee] p-6 overflow-y-auto flex flex-col justify-between space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              <div className="flex items-start justify-between border-b border-[#e5e9ee] pb-4">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#00613f]">
                    Academy Details &amp; Controls
                  </p>
                  <h2 className="text-xl font-extrabold text-[#0f172a] mt-0.5">
                    {inspectedRow.institute_name || 'Unnamed Institute'}
                  </h2>
                  <p className="text-[11px] font-mono text-[#94a3b8] mt-0.5 break-all">
                    {inspectedRow.institute_id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedInstituteId(null)}
                  className="p-1.5 rounded-lg text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f4f6] cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-2xl bg-[#f4f7f9]">
                  <p className="text-[10px] font-bold uppercase text-[#64748b]">Write Access</p>
                  <p
                    className={`font-extrabold mt-1 ${
                      inspectedRow.meta.canWrite ? 'text-[#00613f]' : 'text-[#9f1239]'
                    }`}
                  >
                    {inspectedRow.meta.canWrite ? 'Unlocked' : 'Read-Only'}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-[#f4f7f9]">
                  <p className="text-[10px] font-bold uppercase text-[#64748b]">Students</p>
                  <p className="font-extrabold text-[#0f172a] mt-1">
                    {inspectedRow.studentCountResolved}
                    {inspectedRow.maxStudentsResolved !== null
                      ? ` / ${inspectedRow.maxStudentsResolved}`
                      : ' / ∞'}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-[#f4f7f9]">
                  <p className="text-[10px] font-bold uppercase text-[#64748b]">Total Paid</p>
                  <p className="font-extrabold text-[#00613f] mt-1">
                    {fmtRs(inspectedRow.paySummary.verifiedTotal)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#e5e9ee] divide-y divide-[#eef1f3] text-xs">
                <div className="p-3 flex justify-between gap-2">
                  <span className="text-[#64748b]">Owner / Email</span>
                  <span className="font-semibold text-[#0f172a] text-right">
                    {inspectedRow.owner_email || inspectedRow.institute_email || '—'}
                  </span>
                </div>
                <div className="p-3 flex justify-between gap-2">
                  <span className="text-[#64748b]">Phone &amp; City</span>
                  <span className="font-semibold text-[#0f172a] text-right">
                    {[inspectedRow.phone, inspectedRow.city].filter(Boolean).join(' · ') || '—'}
                  </span>
                </div>
                <div className="p-3 flex justify-between gap-2">
                  <span className="text-[#64748b]">Joined On</span>
                  <span className="font-semibold text-[#0f172a]">
                    {formatDateShort(inspectedRow.enrolled_at)}
                  </span>
                </div>
                <div className="p-3 flex justify-between gap-2">
                  <span className="text-[#64748b]">Current Plan</span>
                  <span className="font-bold text-[#0f172a] capitalize">
                    {inspectedRow.isTrial
                      ? '30-Day Free Trial (100 cap)'
                      : `${inspectedRow.plan_name || inspectedRow.plan_id} (${inspectedRow.billing_cycle || 'monthly'})`}
                  </span>
                </div>
                <div className="p-3 flex justify-between gap-2">
                  <span className="text-[#64748b]">Period End &amp; Left</span>
                  <span className="font-semibold text-[#0f172a]">
                    {formatDateShort(inspectedRow.current_period_end)} (
                    {inspectedRow.days_remaining ?? 0}d)
                  </span>
                </div>
                <div className="p-3 flex justify-between gap-2">
                  <span className="text-[#64748b]">Next Expected Due</span>
                  <span className="font-extrabold text-[#00613f]">
                    {fmtRs(inspectedRow.expectedRenewalAmount)}
                  </span>
                </div>
              </div>

              {normalizeWhatsAppPhone(inspectedRow.phone) && (
                <a
                  href={`https://wa.me/${normalizeWhatsAppPhone(inspectedRow.phone)}?text=${encodeURIComponent(
                    `Assalam-o-Alaikum ${inspectedRow.institute_name || ''}, this is AcadPK support regarding your academy subscription.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full py-2.5 rounded-[12px] bg-[#e3f6ee] hover:bg-[#d1f0e2] text-[#00613f] text-xs font-bold transition-colors"
                >
                  Message Owner on WhatsApp ({inspectedRow.phone})
                </a>
              )}

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  Subscription Controls
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[7, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={busyId === inspectedRow.institute_id}
                      onClick={() => handleExtend(inspectedRow.institute_id, d)}
                      className="py-2 rounded-[11px] border border-[#e5e9ee] hover:bg-[#f7f9fb] text-xs font-bold text-[#334155] cursor-pointer disabled:opacity-50"
                    >
                      +{d} Days
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openActivateModal(inspectedRow)}
                    className="py-2.5 rounded-[12px] bg-[#004d33] hover:bg-[#003d29] text-xs font-bold text-white cursor-pointer"
                  >
                    Activate / Switch Plan
                  </button>
                  {inspectedRow.isExpiredOrLocked ? (
                    <button
                      type="button"
                      disabled={busyId === inspectedRow.institute_id}
                      onClick={() => handleSetStatus(inspectedRow.institute_id, 'active')}
                      className="py-2.5 rounded-[12px] bg-[#e3f6ee] border border-[#bfe8d6] text-xs font-bold text-[#00613f] cursor-pointer disabled:opacity-50"
                    >
                      Set Active
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === inspectedRow.institute_id}
                      onClick={() => handleSetStatus(inspectedRow.institute_id, 'expired')}
                      className="py-2.5 rounded-[12px] bg-[#fff1f3] border border-[#fecdd6] text-xs font-bold text-[#9f1239] cursor-pointer disabled:opacity-50"
                    >
                      Lock (Read-Only)
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  Academy Payment History ({inspectedRow.paySummary.count})
                </p>
                {inspectedRow.paySummary.items.length === 0 ? (
                  <p className="text-xs text-[#64748b] p-3 rounded-xl bg-[#f8fafc]">
                    No payments recorded for this academy yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {inspectedRow.paySummary.items.map((p) => (
                      <div
                        key={p.resolvedId}
                        className="p-3 rounded-xl border border-[#e5e9ee] flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <b className="capitalize">
                            {p.plan_id} · {fmtRs(p.amountNum)}
                          </b>
                          <p className="text-[11px] text-[#64748b]">
                            {formatDateShort(p.paid_at)} · TID: {p.reference_no || '—'}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.isPending
                              ? 'bg-[#fffbeb] text-[#b45309]'
                              : 'bg-[#e3f6ee] text-[#00724a]'
                          }`}
                        >
                          {p.isPending ? 'Pending' : 'Verified'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setInspectedInstituteId(null)}
              className="w-full py-2.5 rounded-[12px] border border-[#e5e9ee] text-xs font-bold text-[#334155] hover:bg-[#f7f9fb] cursor-pointer"
            >
              Close Details
            </button>
          </div>
        </div>
      )}

      {/* ==================== ACTIVATE / VERIFY PLAN MODAL ==================== */}
      {activateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setActivateModal(null)}
        >
          <div
            className="bg-white rounded-[22px] border border-[#e5e9ee] shadow-xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#f8fafc] border-b border-[#e5e9ee] flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#00613f]">
                  Verify &amp; Activate Plan
                </p>
                <h3 className="text-base font-extrabold text-[#0f172a]">
                  {activateModal.institute_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivateModal(null)}
                className="text-[#64748b] hover:text-[#0f172a] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmActivation} className="p-5 space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">Plan Tier</label>
                <select
                  value={modalPlanId}
                  onChange={(e) => handlePlanOrCycleChange(e.target.value, modalCycle)}
                  className="w-full px-3 py-2.5 rounded-[12px] border border-[#e5e9ee] bg-white font-semibold"
                >
                  {PLAN_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.maxStudents} max students ({fmtRs(p.monthly)}/mo ·{' '}
                      {fmtRs(p.annual)}/yr)
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#64748b] mt-1">{selectedModalPlan.desc}</p>
              </div>

              {modalExceedsCapacity && (
                <div className="p-3 rounded-[12px] bg-[#fff1f3] border border-[#fecdd6] text-[11px] font-semibold text-[#9f1239] space-y-2">
                  <p>
                    Blocked by capacity guard: this academy has{' '}
                    <b>{activateModal.student_count}</b> students, which exceeds{' '}
                    <b>{selectedModalPlan.name}</b> ({selectedModalPlan.maxStudents} student limit).
                  </p>
                  <label className="flex items-center gap-2 cursor-pointer text-[#0f172a]">
                    <input
                      type="checkbox"
                      checked={allowCapacityOverride}
                      onChange={(e) => setAllowCapacityOverride(e.target.checked)}
                    />
                    Override warning (DB trigger will still block if over limit)
                  </label>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Cycle</label>
                  <select
                    value={modalCycle}
                    onChange={(e) => handlePlanOrCycleChange(modalPlanId, e.target.value)}
                    className="w-full px-2.5 py-2 rounded-[11px] border border-[#e5e9ee] bg-white text-xs font-semibold"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Duration (d)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={modalDurationDays}
                    onChange={(e) => setModalDurationDays(Number(e.target.value) || 30)}
                    className="w-full px-2.5 py-2 rounded-[11px] border border-[#e5e9ee] text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Amount (Rs)</label>
                  <input
                    type="number"
                    value={modalAmount}
                    onChange={(e) => setModalAmount(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-[11px] border border-[#e5e9ee] text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Channel</label>
                  <select
                    value={modalMethod}
                    onChange={(e) => setModalMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-[11px] border border-[#e5e9ee] bg-white font-semibold"
                  >
                    <option value="jazzcash">JazzCash</option>
                    <option value="easypaisa">Easypaisa</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Reference / TID
                  </label>
                  <input
                    type="text"
                    value={modalRef}
                    onChange={(e) => setModalRef(e.target.value)}
                    placeholder="e.g. 41875293021"
                    className="w-full px-3 py-2 rounded-[11px] border border-[#e5e9ee] font-medium"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActivateModal(null)}
                  className="px-4 py-2 rounded-[11px] border border-[#e5e9ee] text-xs font-bold text-[#334155] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    busyId === activateModal.institute_id ||
                    (modalExceedsCapacity && !allowCapacityOverride)
                  }
                  className="px-4 py-2 rounded-[11px] bg-[#004d33] hover:bg-[#003d29] text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  {busyId === activateModal.institute_id
                    ? 'Activating…'
                    : 'Verify & Activate Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}