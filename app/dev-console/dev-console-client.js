'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase-client';

const PIN_STORAGE_KEY = 'acadpk_dev_console_pin';

const PLAN_OPTIONS = [
  {
    id: 'starter',
    name: 'Starter',
    monthly: 499,
    annual: 4990,
    maxStudents: 40,
    desc: 'Up to 40 students · 2 staff · 2 payment channels',
  },
  {
    id: 'growth',
    name: 'Growth',
    monthly: 799,
    annual: 7990,
    maxStudents: 150,
    desc: 'Up to 150 students · 5 staff · Stamp & VCF',
  },
  {
    id: 'institute',
    name: 'Institute',
    monthly: 1799,
    annual: 17990,
    maxStudents: 500,
    desc: 'Up to 500 students · Unlimited staff · Quran & IELTS',
  },
];

function getStatusMeta(status) {
  switch (status) {
    case 'active':
      return {
        label: 'Active',
        canWrite: true,
        cls: 'bg-emerald-50 text-[#005c45] border-emerald-200',
        dotCls: 'bg-emerald-500',
      };
    case 'trialing':
      return {
        label: 'Trialing',
        canWrite: true,
        cls: 'bg-sky-50 text-sky-800 border-sky-200',
        dotCls: 'bg-sky-500',
      };
    case 'trial_expired':
      return {
        label: 'Trial Expired',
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
        label: 'Expired',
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
  return d.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function copyText(text, onCopied) {
  if (!text || typeof navigator === 'undefined' || !navigator.clipboard) return;
  navigator.clipboard.writeText(text).then(() => {
    if (onCopied) onCopied(text);
  });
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
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'expiring' | 'over_capacity' | 'payments'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'trialing' | 'locked'
  const [searchQuery, setSearchQuery] = useState('');

  // Inspector drawer state
  const [inspectedInstituteId, setInspectedInstituteId] = useState(null);

  // Modal state for activating/verifying a plan
  const [activateModal, setActivateModal] = useState(null);
  const [modalPlanId, setModalPlanId] = useState('growth');
  const [modalCycle, setModalCycle] = useState('monthly');
  const [modalDurationDays, setModalDurationDays] = useState(30);
  const [modalMethod, setModalMethod] = useState('jazzcash_easypaisa');
  const [modalRef, setModalRef] = useState('');
  const [modalAmount, setModalAmount] = useState(799);
  const [modalQuranIeltsAddon, setModalQuranIeltsAddon] = useState(false);

  const loadConsoleWithPin = useCallback(async (pinToUse, { silent = false } = {}) => {
    if (!pinToUse) return false;
    if (!silent) setLoading(true);
    setError('');
    const supabase = createClient();

    const [instRes, payRes] = await Promise.all([
      supabase.rpc('get_developer_institutes_by_pin', { p_pin: pinToUse }),
      supabase.rpc('get_developer_payments_by_pin', { p_pin: pinToUse }),
    ]);

    if (!silent) setLoading(false);

    if (instRes.error || payRes.error) {
      const msg = instRes.error?.message || payRes.error?.message || 'Unable to unlock console.';
      setError(msg);
      return false;
    }

    setInstitutes(instRes.data || []);
    setPayments(payRes.data || []);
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
    const supabase = createClient();
    const { data: isValid, error: pinErr } = await supabase.rpc('dev_verify_pin', {
      p_pin: cleaned,
    });

    if (pinErr || !isValid) {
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
    setInspectedInstituteId(null);
    setAutoRefresh(false);
    setNotice('');
    setError('');
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(PIN_STORAGE_KEY);
    }
  }

  const enrichedInstitutes = useMemo(() => {
    return institutes.map((row) => {
      const planFallback = PLAN_OPTIONS.find((p) => p.id === row.plan_id);
      const maxStudents =
        typeof row.max_students === 'number'
          ? row.max_students
          : planFallback?.maxStudents ?? null;
      const studentCount = Number(row.student_count ?? 0);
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
        row.days_remaining <= 3;

      return {
        ...row,
        maxStudentsResolved: maxStudents,
        studentCountResolved: studentCount,
        isOverCapacity,
        isAtCapacity,
        usagePct,
        meta,
        isExpiredOrLocked,
        isEndingSoon,
      };
    });
  }, [institutes]);

  const stats = useMemo(() => {
    const total = enrichedInstitutes.length;
    const trialCount = enrichedInstitutes.filter((r) => r.effective_status === 'trialing').length;
    const activeCount = enrichedInstitutes.filter((r) => r.effective_status === 'active').length;
    const expiringOrExpired = enrichedInstitutes.filter(
      (r) => r.isExpiredOrLocked || r.isEndingSoon
    ).length;
    const overCapacityCount = enrichedInstitutes.filter((r) => r.isOverCapacity).length;
    const pendingPayments = payments.filter(
      (p) => p.notes && p.notes.toLowerCase().includes('awaiting')
    ).length;
    const totalPaymentVolumePkr = payments.reduce(
      (sum, p) => sum + (Number(p.amount_pkr) || 0),
      0
    );

    return {
      total,
      trialCount,
      activeCount,
      expiringOrExpired,
      overCapacityCount,
      pendingPayments,
      totalPaymentVolumePkr,
    };
  }, [enrichedInstitutes, payments]);

  const filteredInstitutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedInstitutes.filter((row) => {
      if (activeTab === 'expiring' && !row.isExpiredOrLocked && !row.isEndingSoon) {
        return false;
      }
      if (activeTab === 'over_capacity' && !row.isOverCapacity) {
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
  }, [enrichedInstitutes, activeTab, statusFilter, searchQuery]);

  const inspectedRow = useMemo(
    () =>
      enrichedInstitutes.find((r) => r.institute_id === inspectedInstituteId) || null,
    [enrichedInstitutes, inspectedInstituteId]
  );

  function openActivateModal(instRow, linkedPayment = null) {
    const planId =
      linkedPayment?.plan_id && PLAN_OPTIONS.some((p) => p.id === linkedPayment.plan_id)
        ? linkedPayment.plan_id
        : instRow?.plan_id && PLAN_OPTIONS.some((p) => p.id === instRow.plan_id)
          ? instRow.plan_id
          : 'growth';
    const cycle = linkedPayment?.billing_cycle === 'annual' ? 'annual' : 'monthly';
    const planObj = PLAN_OPTIONS.find((p) => p.id === planId) || PLAN_OPTIONS[1];
    const defaultPrice = cycle === 'annual' ? planObj.annual : planObj.monthly;

    setActivateModal({
      institute_id: instRow.institute_id,
      institute_name: instRow.institute_name,
      student_count: instRow.studentCountResolved ?? instRow.student_count ?? 0,
      payment_id: linkedPayment?.payment_id || null,
    });
    setModalPlanId(planId);
    setModalCycle(cycle);
    setModalDurationDays(cycle === 'annual' ? 365 : 30);
    setModalMethod(linkedPayment?.method || 'jazzcash_easypaisa');
    setModalRef(linkedPayment?.reference_no || '');
    setModalAmount(linkedPayment?.amount_pkr || defaultPrice);
    setModalQuranIeltsAddon(Boolean(linkedPayment?.quran_ielts_addon));
  }

  function handlePlanOrCycleChange(nextPlanId, nextCycle) {
    setModalPlanId(nextPlanId);
    setModalCycle(nextCycle);
    setModalDurationDays(nextCycle === 'annual' ? 365 : 30);
    const planObj = PLAN_OPTIONS.find((p) => p.id === nextPlanId) || PLAN_OPTIONS[1];
    setModalAmount(nextCycle === 'annual' ? planObj.annual : planObj.monthly);
  }

  async function handleExtend(instituteId, days) {
    setBusyId(instituteId);
    setNotice('');
    setError('');
    const supabase = createClient();

    const { error: rpcErr } = await supabase.rpc('admin_extend_subscription_pin', {
      p_pin: devPin,
      p_institute_id: instituteId,
      p_days: days,
      p_reason: `Extended +${days} days via Developer PIN`,
    });

    setBusyId('');
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    setNotice(`Extended access by +${days} days.`);
    await loadConsoleWithPin(devPin);
  }

  async function handleSetStatus(instituteId, status) {
    setBusyId(instituteId);
    setNotice('');
    setError('');
    const supabase = createClient();

    const { error: rpcErr } = await supabase.rpc('admin_set_subscription_status_pin', {
      p_pin: devPin,
      p_institute_id: instituteId,
      p_status: status,
      p_reason: `Set status to ${status} via Developer PIN`,
    });

    setBusyId('');
    if (rpcErr) {
      setError(rpcErr.message);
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

    const supabase = createClient();
    const { error: rpcErr } = await supabase.rpc('admin_verify_and_activate_plan_pin', {
      p_pin: devPin,
      p_institute_id: activateModal.institute_id,
      p_plan_id: modalPlanId,
      p_billing_cycle: modalCycle,
      p_amount_pkr: Number(modalAmount) || null,
      p_method: modalMethod,
      p_reference_no: modalRef.trim() || null,
      p_payment_id: activateModal.payment_id,
    });

    setBusyId('');
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }

    setActivateModal(null);
    setNotice(
      `Verified payment & activated ${modalPlanId.toUpperCase()} (${modalCycle}, ${modalDurationDays}d).`
    );
    await loadConsoleWithPin(devPin);
  }

  if (checkingPin) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500 text-center shadow-2xs">
          Checking developer console session…
        </div>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-xs">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-extrabold uppercase tracking-wider text-[#005c45]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            Admin &amp; Developer Console
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 mt-2.5">
            Enter Developer PIN
          </h1>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Inspect live institute subscriptions, student plan capacity, payment proofs, extensions, and read-only lock controls.
          </p>

          <form onSubmit={handleUnlockSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Developer PIN
              </label>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••••"
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold tracking-widest focus:outline-none focus:border-[#005c45] focus:ring-2 focus:ring-[#005c45]/15"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={checkingPin || loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#005c45] hover:bg-[#004d3d] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              {checkingPin || loading ? 'Unlocking…' : 'Unlock Developer Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const selectedModalPlan =
    PLAN_OPTIONS.find((p) => p.id === modalPlanId) || PLAN_OPTIONS[1];
  const modalWillExceedCapacity =
    activateModal && activateModal.student_count > selectedModalPlan.maxStudents;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Top Admin Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-[#005c45] border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
              PIN Unlocked · Strict Period Mode
            </span>
            {lastSyncedAt && (
              <span className="text-[11px] font-medium text-slate-400">
                Synced {lastSyncedAt.toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1.5">
            Admin &amp; Developer Subscription Console
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Direct subscription control, student cap telemetry, and manual payment verification across all institutes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
              autoRefresh
                ? 'bg-emerald-50 border-emerald-200 text-[#005c45]'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {autoRefresh ? 'Auto-Sync: 30s ON' : 'Auto-Sync: OFF'}
          </button>
          <button
            type="button"
            onClick={() => loadConsoleWithPin(devPin)}
            disabled={loading}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Refreshing…' : 'Refresh Data'}
          </button>
          <button
            type="button"
            onClick={handleLockConsole}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Lock PIN
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm font-semibold text-rose-700 flex items-start justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            className="text-rose-500 hover:text-rose-800 font-bold text-xs cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm font-semibold text-[#005c45] flex items-start justify-between gap-3">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-[#005c45]/70 hover:text-[#005c45] font-bold text-xs cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 5-Card Admin KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => {
            setActiveTab('all');
            setStatusFilter('all');
          }}
          className="text-left bg-white rounded-2xl border border-slate-200 hover:border-slate-300 p-4 transition-all cursor-pointer shadow-2xs"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Enrolled Institutes
          </p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</p>
          <p className="text-[11px] text-slate-500 mt-1">Total tenant workspaces</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('all');
            setStatusFilter((s) => (s === 'trialing' ? 'all' : 'trialing'));
          }}
          className={`text-left bg-white rounded-2xl border p-4 transition-all cursor-pointer shadow-2xs ${
            statusFilter === 'trialing'
              ? 'border-sky-400 ring-2 ring-sky-100'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
            On 14-Day Trial
          </p>
          <p className="text-2xl font-extrabold text-sky-700 mt-1">{stats.trialCount}</p>
          <p className="text-[11px] text-slate-500 mt-1">Active trial periods</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('all');
            setStatusFilter((s) => (s === 'active' ? 'all' : 'active'));
          }}
          className={`text-left bg-white rounded-2xl border p-4 transition-all cursor-pointer shadow-2xs ${
            statusFilter === 'active'
              ? 'border-emerald-500 ring-2 ring-emerald-100'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#005c45]">
            Active Paid Plans
          </p>
          <p className="text-2xl font-extrabold text-[#005c45] mt-1">{stats.activeCount}</p>
          <p className="text-[11px] text-slate-500 mt-1">Write-enabled plans</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab((t) => (t === 'expiring' ? 'all' : 'expiring'));
            setStatusFilter('all');
          }}
          className={`text-left bg-white rounded-2xl border p-4 transition-all cursor-pointer shadow-2xs ${
            activeTab === 'expiring'
              ? 'border-rose-400 ring-2 ring-rose-100'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
            Ending Soon / Expired
          </p>
          <p className="text-2xl font-extrabold text-rose-600 mt-1">
            {stats.expiringOrExpired}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">≤ 3d left or locked</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('payments')}
          className={`text-left bg-white rounded-2xl border p-4 transition-all cursor-pointer shadow-2xs col-span-2 lg:col-span-1 ${
            activeTab === 'payments'
              ? 'border-amber-400 ring-2 ring-amber-100'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Pending Payment Proofs
          </p>
          <p className="text-2xl font-extrabold text-amber-700 mt-1">
            {stats.pendingPayments}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            PKR {stats.totalPaymentVolumePkr.toLocaleString()} logged
          </p>
        </button>
      </div>

      {/* Navigation Tabs + Search + Quick Status Chips */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                activeTab === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
              }`}
            >
              All Institutes ({institutes.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('expiring')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                activeTab === 'expiring'
                  ? 'bg-white text-rose-700 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              Expiring / Expired ({stats.expiringOrExpired})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('over_capacity')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                activeTab === 'over_capacity'
                  ? 'bg-white text-amber-800 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              Over Cap ({stats.overCapacityCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('payments')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                activeTab === 'payments'
                  ? 'bg-white text-[#005c45] shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              Payments Sent ({payments.length})
            </button>
          </div>

          {activeTab !== 'payments' && (
            <div className="inline-flex items-center gap-1 text-[11px] font-bold">
              {[
                { id: 'all', label: 'Any Status' },
                { id: 'active', label: 'Active' },
                { id: 'trialing', label: 'Trialing' },
                { id: 'locked', label: 'Expired/Locked' },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setStatusFilter(chip.id)}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
                    statusFilter === chip.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {activeTab !== 'payments' && (
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search institute, email, city, phone, plan, ID…"
            className="w-full lg:w-80 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-[#005c45]"
          />
        )}
      </div>

      {/* INSTITUTES TABLE */}
      {activeTab !== 'payments' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Institute, Email &amp; Contact</th>
                  <th className="py-3 px-4">Plan &amp; Cycle</th>
                  <th className="py-3 px-4">Access &amp; Period</th>
                  <th className="py-3 px-4">Student Cap</th>
                  <th className="py-3 px-4 text-right">Admin Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredInstitutes.map((row) => {
                  const isBusy = busyId === row.institute_id;

                  return (
                    <tr key={row.institute_id} className="hover:bg-slate-50/60 align-top">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <p className="font-extrabold text-slate-900">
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
                            className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-mono text-slate-500 cursor-pointer"
                          >
                            ID
                          </button>
                        </div>
                        <p className="text-xs font-medium text-slate-700 mt-0.5">
                          {row.owner_email || row.institute_email || 'No email on file'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {[row.city, row.phone].filter(Boolean).join(' · ') || 'No city or phone'}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Joined {formatDateShort(row.enrolled_at)}
                        </p>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-800 capitalize">{row.plan_name || row.plan_id || '—'}</p>
                        <p className="text-xs text-slate-500 capitalize">
                          {row.billing_cycle || 'monthly'}
                        </p>
                        {row.isOverCapacity && (
                          <span className="inline-flex mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            Over Plan Limit
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${row.meta.cls}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${row.meta.dotCls}`} />
                            {row.meta.label}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-700 mt-1">
                          {row.days_remaining !== null && row.days_remaining !== undefined
                            ? `${row.days_remaining} ${row.days_remaining === 1 ? 'day' : 'days'} left`
                            : '—'}
                        </p>
                        {row.current_period_end && (
                          <p className="text-[11px] text-slate-400">
                            Ends {formatDateShort(row.current_period_end)}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 min-w-[130px]">
                        <p className="font-extrabold text-slate-800">
                          {row.studentCountResolved}
                          {row.maxStudentsResolved !== null && row.maxStudentsResolved >= 0
                            ? ` / ${row.maxStudentsResolved}`
                            : ' / ∞'}
                        </p>
                        {row.maxStudentsResolved !== null && row.maxStudentsResolved > 0 && (
                          <div className="w-28 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5">
                            <div
                              className={`h-full rounded-full ${
                                row.isOverCapacity
                                  ? 'bg-rose-500'
                                  : row.isAtCapacity
                                    ? 'bg-amber-500'
                                    : 'bg-[#005c45]'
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
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                          >
                            Inspect
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleExtend(row.institute_id, 7)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer disabled:opacity-50"
                          >
                            +7d
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleExtend(row.institute_id, 14)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer disabled:opacity-50"
                          >
                            +14d
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openActivateModal(row)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#005c45] hover:bg-[#004d3d] text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                          >
                            Activate Plan
                          </button>
                          {row.isExpiredOrLocked ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSetStatus(row.institute_id, 'active')}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-bold text-[#005c45] cursor-pointer disabled:opacity-50"
                            >
                              Unblock
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSetStatus(row.institute_id, 'expired')}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[11px] font-bold text-rose-700 cursor-pointer disabled:opacity-50"
                            >
                              Pause / Lock
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filteredInstitutes.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                      No matching institutes found for this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PAYMENTS SENT BY INSTITUTES */}
      {activeTab === 'payments' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Institute</th>
                  <th className="py-3 px-4">Plan &amp; Amount</th>
                  <th className="py-3 px-4">Method &amp; Ref #</th>
                  <th className="py-3 px-4">Status / Notes</th>
                  <th className="py-3 px-4 text-right">Verify &amp; Grant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {payments.map((pay) => {
                  const isPending =
                    pay.notes && pay.notes.toLowerCase().includes('awaiting');
                  const matchedInst = enrichedInstitutes.find(
                    (i) => i.institute_id === pay.institute_id
                  ) || {
                    institute_id: pay.institute_id,
                    institute_name: pay.institute_name || 'Institute',
                    plan_id: pay.plan_id,
                    studentCountResolved: 0,
                  };

                  return (
                    <tr key={pay.payment_id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-4">
                        <p className="font-extrabold text-slate-900">
                          {pay.institute_name || 'Institute'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {[pay.institute_city, pay.institute_phone].filter(Boolean).join(' · ') ||
                            '—'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-800 capitalize">
                          {pay.plan_id} ({pay.billing_cycle})
                        </p>
                        <p className="text-xs font-extrabold text-[#005c45]">
                          PKR {Number(pay.amount_pkr || 0).toLocaleString()}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-700 uppercase">
                          {(pay.method || '').replace('_', ' / ')}
                        </p>
                        <p className="text-xs font-mono text-slate-500">
                          {pay.reference_no ? `#${pay.reference_no}` : 'No ref ID'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        {isPending ? (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            Awaiting Verification
                          </span>
                        ) : (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-[#005c45] border border-emerald-200">
                            Recorded
                          </span>
                        )}
                        <p className="text-[11px] text-slate-400 mt-1">
                          {formatDateShort(pay.paid_at)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openActivateModal(matchedInst, pay)}
                          className="px-3 py-1.5 rounded-lg bg-[#005c45] hover:bg-[#004d3d] text-xs font-bold text-white cursor-pointer"
                        >
                          Verify &amp; Activate
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {payments.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                      No payments recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INSTITUTE INSPECTOR DRAWER */}
      {inspectedRow && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          onClick={() => setInspectedInstituteId(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 p-6 overflow-y-auto flex flex-col justify-between space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#005c45]">
                    Institute Inspector
                  </p>
                  <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                    {inspectedRow.institute_name || 'Unnamed Institute'}
                  </h2>
                  <p className="text-[11px] font-mono text-slate-400 mt-0.5 break-all">
                    {inspectedRow.institute_id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedInstituteId(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Write Access</p>
                  <p className="font-extrabold text-slate-900 mt-1">
                    {inspectedRow.meta.canWrite ? 'Enabled (Writable)' : 'Locked (Read-Only)'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Student Load</p>
                  <p className="font-extrabold text-slate-900 mt-1">
                    {inspectedRow.studentCountResolved}
                    {inspectedRow.maxStudentsResolved !== null &&
                    inspectedRow.maxStudentsResolved >= 0
                      ? ` / ${inspectedRow.maxStudentsResolved}`
                      : ' / ∞'}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 text-xs">
                <div className="p-3 flex justify-between">
                  <span className="text-slate-500">Owner / Contact Email</span>
                  <span className="font-semibold text-slate-800">
                    {inspectedRow.owner_email || inspectedRow.institute_email || '—'}
                  </span>
                </div>
                <div className="p-3 flex justify-between">
                  <span className="text-slate-500">Phone &amp; City</span>
                  <span className="font-semibold text-slate-800">
                    {[inspectedRow.phone, inspectedRow.city].filter(Boolean).join(' · ') || '—'}
                  </span>
                </div>
                <div className="p-3 flex justify-between">
                  <span className="text-slate-500">Current Plan</span>
                  <span className="font-bold text-slate-900 capitalize">
                    {inspectedRow.plan_name || inspectedRow.plan_id || '—'} ({inspectedRow.billing_cycle || 'monthly'})
                  </span>
                </div>
                <div className="p-3 flex justify-between">
                  <span className="text-slate-500">Period End</span>
                  <span className="font-semibold text-slate-800">
                    {formatDateShort(inspectedRow.current_period_end)}
                  </span>
                </div>
                <div className="p-3 flex justify-between">
                  <span className="text-slate-500">Days Remaining</span>
                  <span className="font-bold text-slate-900">
                    {inspectedRow.days_remaining ?? '—'}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Quick Admin Actions
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[7, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={busyId === inspectedRow.institute_id}
                      onClick={() => handleExtend(inspectedRow.institute_id, d)}
                      className="py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-50"
                    >
                      +{d} Days
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openActivateModal(inspectedRow)}
                    className="py-2.5 rounded-xl bg-[#005c45] hover:bg-[#004d3d] text-xs font-bold text-white cursor-pointer"
                  >
                    Activate / Switch Plan
                  </button>
                  {inspectedRow.isExpiredOrLocked ? (
                    <button
                      type="button"
                      disabled={busyId === inspectedRow.institute_id}
                      onClick={() => handleSetStatus(inspectedRow.institute_id, 'active')}
                      className="py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#005c45] cursor-pointer"
                    >
                      Set Active
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === inspectedRow.institute_id}
                      onClick={() => handleSetStatus(inspectedRow.institute_id, 'expired')}
                      className="py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
                    >
                      Lock (Read-Only)
                    </button>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setInspectedInstituteId(null)}
              className="w-full py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Close Inspector
            </button>
          </div>
        </div>
      )}

      {/* ACTIVATE / VERIFY PLAN MODAL */}
      {activateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setActivateModal(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#005c45]">
                  Grant &amp; Activate Plan
                </p>
                <h3 className="text-base font-extrabold text-slate-900">
                  {activateModal.institute_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivateModal(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmActivation} className="p-5 space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Plan Tier</label>
                <select
                  value={modalPlanId}
                  onChange={(e) => handlePlanOrCycleChange(e.target.value, modalCycle)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {PLAN_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.maxStudents} max students (PKR {p.monthly}/mo · PKR {p.annual}/yr)
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">{selectedModalPlan.desc}</p>
              </div>

              {modalWillExceedCapacity && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900">
                  This institute currently has {activateModal.student_count} students, which exceeds {selectedModalPlan.name}&apos;s {selectedModalPlan.maxStudents}-student cap. New student additions will be blocked until upgraded or reduced.
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cycle
                  </label>
                  <select
                    value={modalCycle}
                    onChange={(e) => handlePlanOrCycleChange(modalPlanId, e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Duration (d)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={modalDurationDays}
                    onChange={(e) => setModalDurationDays(Number(e.target.value) || 30)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    PKR
                  </label>
                  <input
                    type="number"
                    value={modalAmount}
                    onChange={(e) => setModalAmount(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Channel</label>
                  <select
                    value={modalMethod}
                    onChange={(e) => setModalMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="jazzcash_easypaisa">JazzCash / EasyPaisa</option>
                    <option value="sadapay_nayapay">SadaPay / NayaPay</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Reference / TID
                  </label>
                  <input
                    type="text"
                    value={modalRef}
                    onChange={(e) => setModalRef(e.target.value)}
                    placeholder="Optional ref #"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={modalQuranIeltsAddon}
                  onChange={(e) => setModalQuranIeltsAddon(e.target.checked)}
                  className="rounded border-slate-300 text-[#005c45] focus:ring-[#005c45]"
                />
                Include Quran / IELTS add-on flag for this grant
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActivateModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === activateModal.institute_id}
                  className="px-4 py-2 rounded-xl bg-[#005c45] hover:bg-[#004d3d] text-xs font-bold text-white cursor-pointer disabled:opacity-50"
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
