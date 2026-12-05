'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase-client';

const RECEIVING_ACCOUNTS = {
  jazzcash: {
    id: 'jazzcash_easypaisa',
    shortCode: 'JC',
    badgeColor: '#e11d48',
    logo: '/images/jazzcash.png',
    name: 'JazzCash',
    title: 'AcadPK',
    numberLabel: 'JazzCash number',
    numberDisplay: '03XX-XXXXXXX',
    copyValue: '03XXXXXXXXX',
  },
  easypaisa: {
    id: 'jazzcash_easypaisa',
    shortCode: 'EP',
    badgeColor: '#16a34a',
    logo: '/images/easypaisa.png',
    name: 'Easypaisa',
    title: 'AcadPK',
    numberLabel: 'Easypaisa number',
    numberDisplay: '03XX-XXXXXXX',
    copyValue: '03XXXXXXXXX',
  },
  bank: {
    id: 'bank_transfer',
    shortCode: 'BK',
    badgeColor: '#0369a1',
    name: 'Bank transfer',
    title: 'AcadPK',
    bankName: 'Bank Name (e.g. Meezan / HBL)',
    numberLabel: 'IBAN',
    numberDisplay: 'PK00 XXXX 0000 0000 0000 0000',
    copyValue: 'PK00XXXX0000000000000000',
  },
};

const TIERS = {
  starter: {
    id: 'starter',
    rank: 1,
    name: 'Starter',
    tagline: 'For small tuition centers (up to 50 students)',
    monthly: 999,
    annual: 9990,
    maxStudents: 50,
    maxStaff: 5,
    staffLabel: '5 staff accounts',
    cardFeatures: [
      'Up to 50 students & 5 staff accounts',
      'Attendance, fees, vouchers & stamp included',
      'Parent portal, WhatsApp & .vcf export',
      'Quran & IELTS tracking included',
    ],
    included: [
      { text: 'Up to 50 students', ok: true },
      { text: 'Up to 5 staff accounts', ok: true },
      { text: 'Attendance, fee vouchers & stamp branding', ok: true },
      { text: 'Parent portal, WhatsApp & .vcf export', ok: true },
      { text: 'Quran & IELTS tracking included', ok: true },
      { text: '201–500 students & unlimited staff', ok: false, tier: 'Institute' },
    ],
  },
  growth: {
    id: 'growth',
    rank: 2,
    name: 'Growth',
    tagline: 'For growing academies (up to 200 students)',
    monthly: 1999,
    annual: 19990,
    maxStudents: 200,
    maxStaff: 20,
    staffLabel: '20 staff accounts',
    popular: true,
    cardFeatures: [
      'Up to 200 students & 20 staff accounts',
      'Attendance, fees, vouchers & stamp included',
      'Parent portal, WhatsApp & .vcf export',
      'Quran & IELTS tracking included',
    ],
    included: [
      { text: 'Up to 200 students', ok: true },
      { text: 'Up to 20 staff accounts', ok: true },
      { text: 'Attendance, fee vouchers & stamp branding', ok: true },
      { text: 'Parent portal, WhatsApp & .vcf export', ok: true },
      { text: 'Quran & IELTS tracking included', ok: true },
      { text: '201–500 students & unlimited staff', ok: false, tier: 'Institute' },
    ],
  },
  institute: {
    id: 'institute',
    rank: 3,
    name: 'Institute',
    tagline: 'For larger institutes (201–500 students)',
    monthly: 2999,
    annual: 29990,
    maxStudents: 500,
    maxStaff: 999,
    staffLabel: 'Unlimited staff accounts',
    cardFeatures: [
      '201 – 500 students',
      'Unlimited staff accounts',
      'Attendance, fees, vouchers & stamp included',
      'Parent portal, WhatsApp, .vcf & Quran/IELTS included',
    ],
    included: [
      { text: '201 – 500 students', ok: true },
      { text: 'Unlimited staff accounts', ok: true },
      { text: 'Attendance, fee vouchers & stamp branding', ok: true },
      { text: 'Parent portal, WhatsApp & .vcf export', ok: true },
      { text: 'Quran & IELTS tracking included', ok: true },
      { text: '500+ students handled via custom plan', ok: true },
    ],
  },
};

const COMPARE_ROWS = [
  { label: 'Student limit', starter: '50', growth: '200', institute: '500 (500+ Custom)' },
  { label: 'Staff accounts', starter: '5', growth: '20', institute: 'Unlimited' },
  { label: 'Free trial', starter: '30 days (100 students)', growth: '30 days (100 students)', institute: '30 days (100 students)' },
  { label: 'Attendance & fee vouchers', starter: true, growth: true, institute: true },
  { label: 'Voucher stamp & branding', starter: true, growth: true, institute: true },
  { label: 'WhatsApp follow-ups & .vcf export', starter: true, growth: true, institute: true },
  { label: 'Parent portal & expenses', starter: true, growth: true, institute: true },
  { label: 'Quran / IELTS module', starter: true, growth: true, institute: true },
  { label: 'Support', starter: 'Included', growth: 'Included', institute: 'Priority' },
];

const TRIAL_INCLUDED = [
  { text: 'Up to 100 students during trial', ok: true },
  { text: 'Unlimited staff accounts', ok: true },
  { text: 'Attendance, fee vouchers & stamp branding', ok: true },
  { text: 'WhatsApp & .vcf export', ok: true },
  { text: 'Quran & IELTS tracking included', ok: true },
  { text: 'Paid plans required past 100 students or 30 days', ok: true },
];

const FAQS = [
  {
    q: 'What happens to my unused days if I upgrade?',
    a: 'They are credited toward the new plan, so you only pay the difference.',
  },
  {
    q: 'Can I downgrade to a smaller plan?',
    a: 'Only if your current student and staff counts fit within the target plan limits. Downgrades are blocked while you exceed a plan’s student or staff cap.',
  },
  {
    q: 'What if my 30-day trial or plan ends?',
    a: 'When your period ends, your account enters clean read-only mode so you cannot add or edit records until renewed. Your existing data is never deleted.',
  },
];

function fmtRs(amount) {
  return `Rs ${Math.round(Number(amount || 0)).toLocaleString('en-US')}`;
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function addMonthsToDate(baseIso, months) {
  const base =
    baseIso && new Date(baseIso).getTime() > Date.now()
      ? new Date(baseIso)
      : new Date();
  const next = new Date(base);
  next.setMonth(next.getMonth() + months);
  return next.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getDaysRemaining(targetIso) {
  if (!targetIso) return 0;
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function resolveEffectiveState(subscription) {
  const raw = subscription?.status || 'trialing';
  const now = Date.now();
  const periodEnd = subscription?.current_period_end
    ? new Date(subscription.current_period_end).getTime()
    : null;
  const graceEnd = subscription?.grace_ends_at
    ? new Date(subscription.grace_ends_at).getTime()
    : null;

  if (raw === 'trialing') {
    if (periodEnd !== null && periodEnd <= now) return 'trial_expired';
    return 'trialing';
  }
  if (raw === 'active') {
    if (periodEnd !== null && periodEnd <= now) {
      if (graceEnd !== null && graceEnd > now) return 'grace';
      return 'expired';
    }
    const days = getDaysRemaining(subscription?.current_period_end);
    if (days <= 5) return 'soon';
    return 'active';
  }
  if (raw === 'grace') {
    if (graceEnd !== null && graceEnd <= now) return 'expired';
    return 'grace';
  }
  return 'expired';
}

function getCapacityBlockReason(tier, studentCount, staffCount, isTrial) {
  const reasons = [];
  if (
    typeof tier.maxStudents === 'number' &&
    tier.maxStudents >= 0 &&
    studentCount > tier.maxStudents
  ) {
    reasons.push(
      `you currently have ${studentCount} students (${isTrial ? 'trial' : 'plan'} cap is ${tier.maxStudents})`
    );
  }
  if (
    typeof tier.maxStaff === 'number' &&
    tier.maxStaff > 0 &&
    tier.maxStaff < 999 &&
    staffCount > tier.maxStaff
  ) {
    reasons.push(
      `you currently have ${staffCount} staff members (limit is ${tier.maxStaff})`
    );
  }
  if (reasons.length === 0) return '';
  return `Cannot select ${tier.name} because ${reasons.join(' and ')}.`;
}

function CheckBadge({ ok }) {
  if (ok) {
    return (
      <span className="w-[18px] h-[18px] rounded-full bg-[#e3f6ee] text-[#00724a] inline-flex items-center justify-center shrink-0">
        <svg viewBox="0 0 16 16" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4.5 8.3l2.2 2.2 4.8-5" />
        </svg>
      </span>
    );
  }
  return (
    <span className="w-[18px] h-[18px] rounded-full bg-[#eef1f3] text-[#94a3b8] inline-flex items-center justify-center shrink-0">
      <svg viewBox="0 0 16 16" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="4.5" y="7.2" width="7" height="5" rx="1.2" />
        <path d="M6 7V5.8a2 2 0 0 1 4 0V7" />
      </svg>
    </span>
  );
}

export default function PlansClient({ instituteId: propInstituteId = null }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const [instituteInfo, setInstituteInfo] = useState(null);
  const [ownerName, setOwnerName] = useState('Owner');
  const [subscription, setSubscription] = useState(null);
  const [studentCount, setStudentCount] = useState(0);
  const [staffCount, setStaffCount] = useState(0);
  const [payments, setPayments] = useState([]);

  const [screen, setScreen] = useState('overview');

  const [billingCycle, setBillingCycle] = useState('m');
  const [addonEnabled, setAddonEnabled] = useState(false);
  const [historyFilter, setHistoryFilter] = useState('all');

  const [renewMonths, setRenewMonths] = useState(1);

  const [changeTargetId, setChangeTargetId] = useState('growth');

  const [payContext, setPayContext] = useState({
    planId: 'growth',
    planName: 'Growth',
    billingCycle: 'monthly',
    periodLabel: '1 month',
    amount: 1999,
    newEndLabel: '',
  });
  const [payMethodKey, setPayMethodKey] = useState('jazzcash');
  const [submittedMethodLabel, setSubmittedMethodLabel] = useState('JazzCash');
  const [submittedAmount, setSubmittedAmount] = useState('1999');
  const [submittedTid, setSubmittedTid] = useState('');
  const [whatsappContact, setWhatsappContact] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [lastSubmittedRecord, setLastSubmittedRecord] = useState(null);

  function showToast(text) {
    setToastMsg(text);
    setTimeout(() => setToastMsg(''), 2400);
  }

  function copyText(text, label = 'Copied') {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(String(text)).catch(() => {});
    }
    showToast(label);
  }

  function navigateTo(nextScreen) {
    setScreen(nextScreen);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async function loadBillingData(activeFlag = { current: true }) {
    setLoading(true);
    setError('');
    const supabase = createClient();

    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (!activeFlag.current) return;
    if (authErr || !user) {
      setError('Please sign in to manage your subscription and plans.');
      setLoading(false);
      return;
    }

    const metaName =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split('@')[0] ||
      'Owner';
    setOwnerName(metaName);

    let instData = null;
    if (propInstituteId) {
      const { data } = await supabase
        .from('institutes')
        .select('id, name, phone')
        .eq('id', propInstituteId)
        .maybeSingle();
      instData = data;
    } else {
      const { data, error: instErr } = await supabase
        .from('institutes')
        .select('id, name, phone')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle();
      if (!activeFlag.current) return;
      if (instErr) {
        setError(instErr.message);
        setLoading(false);
        return;
      }
      instData = data;
    }

    if (!instData?.id) {
      setError('No institute found for this account yet.');
      setLoading(false);
      return;
    }

    setInstituteInfo(instData);
    if (instData.phone && !whatsappContact) {
      setWhatsappContact(instData.phone);
    }

    const [subRes, studRes, payRes] = await Promise.all([
      supabase
        .from('subscriptions')
        .select(
          'institute_id, plan_id, billing_cycle, status, current_period_start, current_period_end, grace_ends_at, readonly_ends_at'
        )
        .eq('institute_id', instData.id)
        .maybeSingle(),
      supabase
        .from('students')
        .select('id', { count: 'exact', head: true })
        .eq('institute_id', instData.id),
      supabase
        .from('payments')
        .select('id, plan_id, billing_cycle, amount_pkr, method, reference_no, paid_at, notes')
        .eq('institute_id', instData.id)
        .order('paid_at', { ascending: false })
        .limit(25),
    ]);

    if (!activeFlag.current) return;

    if (subRes.error) {
      setError(subRes.error.message);
      setLoading(false);
      return;
    }

    const subRow = subRes.data || null;
    setSubscription(subRow);
    setStudentCount(studRes.count ?? 0);
    setPayments(payRes.data ?? []);

    try {
      const { count, error: staffErr } = await supabase
        .from('staff')
        .select('id', { count: 'exact', head: true })
        .eq('institute_id', instData.id);
      if (!staffErr && typeof count === 'number') {
        setStaffCount(count);
      }
    } catch {
      setStaffCount(0);
    }

    if (subRow?.billing_cycle === 'annual') {
      setBillingCycle('y');
    } else {
      setBillingCycle('m');
    }

    setLoading(false);
  }

  useEffect(() => {
    const activeFlag = { current: true };
    loadBillingData(activeFlag);
    return () => {
      activeFlag.current = false;
    };
  }, [propInstituteId]);

  const effectiveState = resolveEffectiveState(subscription);
  const isTrial = effectiveState === 'trialing' || effectiveState === 'trial_expired';
  const isExpired = effectiveState === 'expired' || effectiveState === 'trial_expired';

  const activeTierId =
    subscription?.plan_id && TIERS[subscription.plan_id]
      ? subscription.plan_id
      : 'growth';
  const currentTier = TIERS[activeTierId];

  const activeDeadline =
    effectiveState === 'grace'
      ? subscription?.grace_ends_at
      : subscription?.current_period_end;
  const daysLeft = getDaysRemaining(activeDeadline);
  const totalPeriodDays =
    isTrial ? 30 : subscription?.billing_cycle === 'annual' ? 365 : 30;
  const ringCircumference = 326.7;
  const ringRatio = isExpired ? 0 : Math.min(1, Math.max(0, daysLeft / totalPeriodDays));
  const ringOffset = ringCircumference * (1 - ringRatio);

  const currentCyclePrice =
    subscription?.billing_cycle === 'annual'
      ? currentTier.annual
      : currentTier.monthly;
  const unusedCredit =
    !isTrial && effectiveState === 'active' && daysLeft > 0
      ? Math.round((currentCyclePrice * daysLeft) / totalPeriodDays)
      : 0;

  const renewTier = isTrial ? TIERS.growth : currentTier;
  const renewOptions = useMemo(() => {
    const m1 = renewTier.monthly;
    const m3 = Math.round(renewTier.monthly * 3 * 0.95);
    const m12 = renewTier.annual;
    return [
      {
        months: 1,
        title: '1 month',
        subtitle: 'Pay monthly',
        badge: null,
        basePrice: m1,
        cycle: 'monthly',
      },
      {
        months: 3,
        title: '3 months',
        subtitle: `${fmtRs(Math.round(m3 / 3))} / month`,
        badge: 'Save 5%',
        basePrice: m3,
        cycle: 'monthly',
      },
      {
        months: 12,
        title: '12 months',
        subtitle: `${fmtRs(Math.round(m12 / 12))} / month`,
        badge: '2 months free',
        basePrice: m12,
        cycle: 'annual',
      },
    ];
  }, [renewTier]);

  const selectedRenewOption =
    renewOptions.find((o) => o.months === renewMonths) || renewOptions[0];
  const renewAddonCost = addonEnabled ? 150 * selectedRenewOption.months : 0;
  const renewTotal = selectedRenewOption.basePrice + renewAddonCost;
  const renewNewEnd = addMonthsToDate(
    subscription?.current_period_end,
    selectedRenewOption.months
  );

  const totalPaidPkr = useMemo(() => {
    return payments
      .filter((p) => !(p.notes && p.notes.toLowerCase().includes('awaiting')))
      .reduce((sum, p) => sum + Number(p.amount_pkr || 0), 0);
  }, [payments]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      const isPending = Boolean(p.notes && p.notes.toLowerCase().includes('awaiting'));
      if (historyFilter === 'verified') return !isPending;
      if (historyFilter === 'pending') return isPending;
      return true;
    });
  }, [payments, historyFilter]);

  function openRenewScreen() {
    setRenewMonths(1);
    navigateTo('renew');
  }

  function handleSelectPlanCard(tierId) {
    if (!isTrial && tierId === currentTier.id) {
      openRenewScreen();
      return;
    }
    const chosenTier = TIERS[tierId];
    const blockMsg = getCapacityBlockReason(
      chosenTier,
      studentCount,
      staffCount,
      isTrial
    );
    if (blockMsg) {
      showToast(blockMsg);
      return;
    }
    setChangeTargetId(tierId);
    navigateTo('change');
  }

  function startPaymentFlow({ planId, planName, cycle, periodLabel, amount, newEndLabel }) {
    setPayContext({
      planId,
      planName,
      billingCycle: cycle,
      periodLabel,
      amount,
      newEndLabel,
    });
    setSubmittedAmount(String(amount));
    setSubmitError('');
    navigateTo('pay');
  }

  async function handleConfirmSubmission(e) {
    e.preventDefault();
    setSubmitError('');

    const tidClean = submittedTid.trim();
    const amtNum = Number(submittedAmount);

    if (!tidClean) {
      setSubmitError('Please enter the Transaction ID (TID) from your payment message.');
      return;
    }
    if (!amtNum || amtNum <= 0) {
      setSubmitError('Please enter the amount you sent in Rs.');
      return;
    }

    setSubmitting(true);
    const supabase = createClient();

    const methodCode =
      submittedMethodLabel === 'Bank transfer'
        ? 'bank_transfer'
        : submittedMethodLabel === 'Easypaisa'
          ? 'easypaisa'
          : 'jazzcash';

    const noteParts = [
      `Submitted via ${submittedMethodLabel}`,
      whatsappContact.trim() ? `WhatsApp: ${whatsappContact.trim()}` : null,
      screenshotName ? `Screenshot: ${screenshotName}` : null,
      'awaiting developer verification',
    ]
      .filter(Boolean)
      .join(' · ');

    const { error: insertErr } = await supabase.from('payments').insert({
      institute_id: instituteInfo.id,
      plan_id: payContext.planId,
      billing_cycle: payContext.billingCycle,
      amount_pkr: amtNum,
      method: methodCode,
      reference_no: tidClean,
      notes: noteParts,
    });

    setSubmitting(false);

    if (insertErr) {
      setSubmitError(insertErr.message);
      return;
    }

    setLastSubmittedRecord({
      planName: payContext.planName,
      periodLabel: payContext.periodLabel,
      amount: amtNum,
      method: submittedMethodLabel,
      tid: tidClean,
      submittedAt: new Date().toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      }),
    });

    await loadBillingData({ current: true });
    navigateTo('pending');
  }

  if (loading) {
    return (
      <div className="max-w-[1180px] mx-auto px-4 sm:px-7 py-7">
        <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-7 text-sm text-[#64748b]">
          Loading your subscription, usage and billing details…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-[1180px] mx-auto px-4 sm:px-7 py-7">
        <div className="bg-white border border-rose-200 rounded-[20px] p-6 text-sm text-rose-700">
          {error}
        </div>
      </div>
    );
  }

  const heroTheme = (() => {
    if (effectiveState === 'trialing') {
      return {
        bgStyle: 'radial-gradient(circle at 90% 10%, #0a7a52 0%, transparent 45%), #004d33',
        ringStroke: '#5eeab0',
        pillLabel: '30-Day Free Trial',
        title: '30-Day Free Trial',
        line: 'Up to 100 students & unlimited staff for 30 days. Choose a plan whenever you are ready.',
        endLabel: 'Ends on',
        ringBottom: 'days left',
        primaryBtn: 'Choose a plan',
        banner: null,
      };
    }
    if (effectiveState === 'soon') {
      return {
        bgStyle: 'radial-gradient(circle at 90% 10%, #c2780a 0%, transparent 45%), #7a4a06',
        ringStroke: '#ffd27a',
        pillLabel: 'Ending soon',
        title: `${currentTier.name} plan`,
        line: `Your plan ends in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}. Renew now so nothing is interrupted.`,
        endLabel: 'Ends on',
        ringBottom: 'days left',
        primaryBtn: 'Renew now',
        banner: {
          tone: 'amber',
          bold: `Your plan ends in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}.`,
          text: 'Renew early. Unused days are never lost.',
          cta: 'Renew now',
        },
      };
    }
    if (effectiveState === 'grace') {
      return {
        bgStyle: 'radial-gradient(circle at 90% 10%, #be2a4b 0%, transparent 45%), #6b1426',
        ringStroke: '#ff9db1',
        pillLabel: 'Read-only mode',
        title: `${currentTier.name} plan`,
        line: 'Your plan has ended. Your account is in read-only mode until renewed.',
        endLabel: 'Ended on',
        ringBottom: 'plan ended',
        primaryBtn: 'Renew now',
        banner: {
          tone: 'rose',
          bold: 'Plan ended.',
          text: 'Your account is in read-only mode. Your existing data stays safe.',
          cta: 'Renew now',
        },
      };
    }
    if (effectiveState === 'trial_expired' || effectiveState === 'expired') {
      return {
        bgStyle: 'radial-gradient(circle at 90% 10%, #be2a4b 0%, transparent 45%), #6b1426',
        ringStroke: '#ff9db1',
        pillLabel: isTrial ? 'Trial expired, read-only' : 'Expired, read-only',
        title: isTrial ? '30-Day Free Trial' : `${currentTier.name} plan`,
        line: 'Your account is read-only. You can view everything but cannot add or edit records.',
        endLabel: 'Ended on',
        ringBottom: 'plan ended',
        primaryBtn: 'Renew and unlock',
        banner: {
          tone: 'rose',
          bold: 'Account is read-only.',
          text: 'Renew to add students, mark attendance and collect fees again.',
          cta: 'Renew and unlock',
        },
      };
    }
    return {
      bgStyle: 'radial-gradient(circle at 90% 10%, #0a7a52 0%, transparent 45%), #004d33',
      ringStroke: '#5eeab0',
      pillLabel: 'Active',
      title: `${currentTier.name} plan`,
      line: `${fmtRs(currentTier.monthly)} / month. Pay before the end date to keep going without a break.`,
      endLabel: 'Ends on',
      ringBottom: 'days left',
      primaryBtn: 'Renew plan',
      banner: null,
    };
  })();

  const displayMaxStudents = isTrial ? 100 : currentTier.maxStudents;
  const displayMaxStaff = isTrial ? 'Unlimited' : currentTier.maxStaff >= 999 ? 'Unlimited' : currentTier.maxStaff;
  const studentPct = Math.min(100, Math.round((studentCount / Math.max(1, displayMaxStudents)) * 100));
  const staffPct =
    displayMaxStaff === 'Unlimited'
      ? 12
      : Math.min(100, Math.round((staffCount / Math.max(1, Number(displayMaxStaff))) * 100));

  const targetTier = TIERS[changeTargetId] || TIERS.growth;
  const targetCycle = billingCycle === 'y' ? 'annual' : 'monthly';
  const targetPrice = billingCycle === 'y' ? targetTier.annual : targetTier.monthly;
  const capacityBlockReason = getCapacityBlockReason(
    targetTier,
    studentCount,
    staffCount,
    isTrial
  );
  const isUpgrade =
    !capacityBlockReason &&
    (isTrial ? targetTier.maxStudents > 100 : targetTier.rank > currentTier.rank);
  const upgradeDueToday = Math.max(targetPrice - unusedCredit, 0);

  const enteredAmtNum = Number(submittedAmount || 0);
  const dueAmtNum = Number(payContext.amount || 0);

  return (
    <div className="max-w-[1180px] mx-auto px-4 sm:px-7 py-6 sm:py-7 text-[#0f172a] text-[15px] leading-relaxed">
      {/* ==================== 1. OVERVIEW SCREEN ==================== */}
      {screen === 'overview' && (
        <div>
          <div>
            <h2 className="text-[26px] sm:text-[28px] font-extrabold tracking-tight">
              Plans &amp; Pricing
            </h2>
            <p className="text-[#64748b] mt-1">
              Manage your subscription, usage and billing in one place.
            </p>
          </div>

          <div className="flex gap-1.5 mt-5 mb-6 border-b border-[#e5e9ee]">
            <button
              type="button"
              onClick={() => navigateTo('overview')}
              className="px-4 py-2.5 font-bold text-[15px] text-[#00613f] border-b-[3px] border-[#00613f] -mb-px cursor-pointer"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => navigateTo('plans')}
              className="px-4 py-2.5 font-bold text-[15px] text-[#64748b] hover:text-[#0f172a] border-b-[3px] border-transparent -mb-px cursor-pointer"
            >
              Plans
            </button>
            <button
              type="button"
              onClick={() => navigateTo('history')}
              className="px-4 py-2.5 font-bold text-[15px] text-[#64748b] hover:text-[#0f172a] border-b-[3px] border-transparent -mb-px cursor-pointer"
            >
              Billing history
            </button>
          </div>

          {heroTheme.banner && (
            <div
              className={`flex flex-wrap items-center justify-between gap-3.5 rounded-2xl px-4 py-3.5 mb-5 border ${
                heroTheme.banner.tone === 'rose'
                  ? 'bg-[#fff1f3] border-[#fecdd6]'
                  : 'bg-[#fffbeb] border-[#fde8b3]'
              }`}
            >
              <div className="text-sm">
                <b>{heroTheme.banner.bold}</b> {heroTheme.banner.text}
              </div>
              <button
                type="button"
                onClick={openRenewScreen}
                className="px-3.5 py-2 rounded-[11px] bg-[#004d33] hover:bg-[#003d29] text-white text-[13px] font-bold transition-colors cursor-pointer"
              >
                {heroTheme.banner.cta}
              </button>
            </div>
          )}

          <div
            style={{ background: heroTheme.bgStyle }}
            className="rounded-[26px] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-7 relative overflow-hidden text-white"
          >
            <div className="flex-1 min-w-[260px]">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-white/15 text-[#c9f0de]">
                <span className="w-[7px] h-[7px] rounded-full bg-current" />
                {heroTheme.pillLabel}
              </span>
              <h2 className="text-[30px] sm:text-[34px] font-extrabold tracking-tight mt-3 mb-1.5">
                {heroTheme.title}
              </h2>
              <p className="text-white/80 text-[15px]">{heroTheme.line}</p>

              <div className="flex flex-wrap gap-6 sm:gap-7 my-5">
                <div>
                  <small className="block text-white/70 text-xs font-bold uppercase tracking-wider">
                    {heroTheme.endLabel}
                  </small>
                  <b className="text-[17px]">{fmtDate(activeDeadline)}</b>
                </div>
                <div>
                  <small className="block text-white/70 text-xs font-bold uppercase tracking-wider">
                    Started
                  </small>
                  <b className="text-[17px]">{fmtDate(subscription?.current_period_start)}</b>
                </div>
                <div>
                  <small className="block text-white/70 text-xs font-bold uppercase tracking-wider">
                    Student limit
                  </small>
                  <b className="text-[17px]">{displayMaxStudents}</b>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={openRenewScreen}
                  className="px-5 py-3 rounded-[14px] bg-white hover:bg-[#eefaf4] text-[#004d33] font-bold text-[15px] transition-colors cursor-pointer"
                >
                  {heroTheme.primaryBtn}
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('plans')}
                  className="px-5 py-3 rounded-[14px] border-[1.5px] border-white/35 hover:bg-white/10 text-white font-bold text-[15px] transition-colors cursor-pointer"
                >
                  Change plan
                </button>
              </div>
            </div>

            <div className="relative w-[180px] h-[180px] sm:w-[190px] sm:h-[190px] shrink-0 mx-auto sm:mx-0">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="12"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke={heroTheme.ringStroke}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  style={{ transition: 'stroke-dashoffset 0.6s ease' }}
                />
              </svg>
              <div className="absolute inset-0 grid place-content-center text-center">
                <b className="text-[48px] sm:text-[52px] leading-none font-extrabold tracking-tight">
                  {daysLeft}
                </b>
                <small className="text-white/75 font-semibold text-[13px] mt-1">
                  {heroTheme.ringBottom}
                </small>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 mt-5">
            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <h3 className="text-lg font-extrabold">Usage</h3>
              <p className="text-[13px] text-[#64748b] mt-0.5">
                What you are using on the {isTrial ? '30-Day Free Trial (100 students)' : `${currentTier.name} plan`}.
              </p>

              <div className="mt-4">
                <div className="flex justify-between text-sm font-semibold">
                  <span>Students</span>
                  <span className="text-[#64748b] font-medium">
                    {studentCount} / {displayMaxStudents}
                  </span>
                </div>
                <div className="h-2.5 bg-[#e8edf0] rounded-full overflow-hidden mt-2">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00724a] to-[#0f9d6a]"
                    style={{ width: `${Math.max(4, studentPct)}%` }}
                  />
                </div>
              </div>

              <div className="mt-4">
                <div className="flex justify-between text-sm font-semibold">
                  <span>Staff accounts</span>
                  <span className="text-[#64748b] font-medium">
                    {staffCount} / {displayMaxStaff}
                  </span>
                </div>
                <div className="h-2.5 bg-[#e8edf0] rounded-full overflow-hidden mt-2">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00724a] to-[#0f9d6a]"
                    style={{ width: `${Math.max(8, staffPct)}%` }}
                  />
                </div>
              </div>

              <p className="text-[13px] text-[#64748b] mt-5">
                {isTrial && studentCount >= 100
                  ? 'You have reached the 100-student trial limit. Pick a paid plan to add more students.'
                  : !isTrial && studentCount >= 500
                    ? 'You have reached the 500-student Institute ceiling. Contact the AcadPK owner for a Custom 500+ plan.'
                    : studentPct >= 85
                      ? 'You are close to your student limit. Consider upgrading so new admissions stay open.'
                      : 'You have plenty of room. Upgrade when you need a higher student cap.'}
              </p>
            </div>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <h3 className="text-lg font-extrabold">What is included</h3>
              <p className="text-[13px] text-[#64748b] mt-0.5">
                Your {isTrial ? '30-Day Free Trial' : `${currentTier.name} plan`} features.
              </p>
              <ul className="grid gap-2.5 mt-4 text-sm">
                {(isTrial ? TRIAL_INCLUDED : currentTier.included).map((item) => (
                  <li
                    key={item.text}
                    className={`flex items-center gap-2.5 ${
                      item.ok ? 'text-[#334155]' : 'text-[#94a3b8]'
                    }`}
                  >
                    <CheckBadge ok={item.ok} />
                    <span>{item.text}</span>
                    {!item.ok && item.tier && (
                      <span className="ml-auto text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#eef1f3] text-[#475569]">
                        {item.tier}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <h3 className="text-lg font-extrabold">Add-ons</h3>
              <p className="text-[13px] text-[#64748b] mt-0.5">
                Extra modules for your academy.
              </p>

              <div className="flex items-center justify-between gap-3.5 mt-4 p-4 border border-[#e5e9ee] rounded-2xl">
                <div>
                  <b className="text-sm">Quran / IELTS module</b>
                  <div className="text-[13px] text-[#64748b]">
                    Lesson logs, progress and test scores
                  </div>
                  <div className="mt-1.5 font-extrabold text-sm">
                    Included{' '}
                    <span className="text-[13px] text-[#00724a] font-semibold">· All plans</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAddonEnabled((v) => !v)}
                  aria-label="Toggle Quran / IELTS add-on"
                  className={`w-[46px] h-[26px] rounded-full relative shrink-0 transition-colors cursor-pointer ${
                    addonEnabled ? 'bg-[#00613f]' : 'bg-[#d5dde2]'
                  }`}
                >
                  <span
                    className={`absolute top-[3px] w-5 h-5 rounded-full bg-white shadow-xs transition-all ${
                      addonEnabled ? 'left-[23px]' : 'left-[3px]'
                    }`}
                  />
                </button>
              </div>

              <p className="text-[13px] text-[#64748b] mt-3.5">
                All core modules—including voucher stamps, WhatsApp tools, and Quran/IELTS tracking—are available across plans at no extra charge.
              </p>
            </div>
          </div>

          {currentTier.id !== 'institute' && (
            <div className="mt-5 bg-[#f1faf6] border border-[#cfeadd] rounded-[20px] p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-extrabold">
                  Growing fast? Institute covers 201–500 students &amp; unlimited staff.
                </h3>
                <p className="text-[13px] text-[#64748b] mt-0.5">
                  Need more than 500 students? We set up a custom plan directly with you. Unused days are credited when you upgrade.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateTo('plans')}
                className="px-5 py-3 rounded-[14px] bg-[#004d33] hover:bg-[#003d29] text-white font-bold text-[15px] transition-colors cursor-pointer"
              >
                Compare plans
              </button>
            </div>
          )}

          <div className="mt-5 bg-white border border-[#e5e9ee] rounded-[20px] p-6">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3 className="text-lg font-extrabold">Recent payments</h3>
              <button
                type="button"
                onClick={() => navigateTo('history')}
                className="px-3.5 py-2 rounded-[11px] bg-white border border-[#e5e9ee] hover:bg-[#f7f9fb] text-[13px] font-bold cursor-pointer"
              >
                View all
              </button>
            </div>

            {payments.length === 0 ? (
              <p className="text-sm text-[#64748b] py-4">
                No payments recorded yet. Click <b>Renew plan</b> or <b>Change plan</b> above whenever you are ready.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                        Date
                      </th>
                      <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                        Description
                      </th>
                      <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                        Method
                      </th>
                      <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                        Amount
                      </th>
                      <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.slice(0, 3).map((pay) => {
                      const isPending = Boolean(
                        pay.notes && pay.notes.toLowerCase().includes('awaiting')
                      );
                      return (
                        <tr key={pay.id} className="border-b border-[#eef1f3] last:border-0">
                          <td className="py-3.5 px-3.5">{fmtDate(pay.paid_at)}</td>
                          <td className="py-3.5 px-3.5 capitalize">
                            {pay.plan_id}, {pay.billing_cycle}
                          </td>
                          <td className="py-3.5 px-3.5 uppercase text-xs font-semibold text-[#475569]">
                            {(pay.method || '').replace('_', ' / ')}
                          </td>
                          <td className="py-3.5 px-3.5">
                            <b>{fmtRs(pay.amount_pkr)}</b>
                          </td>
                          <td className="py-3.5 px-3.5">
                            {isPending ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-[#fffbeb] text-[#b45309]">
                                Pending
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-[#e3f6ee] text-[#00724a]">
                                Verified
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 2. PLANS SCREEN ==================== */}
      {screen === 'plans' && (
        <div>
          <h2 className="text-[26px] sm:text-[28px] font-extrabold tracking-tight">
            Plans &amp; Pricing
          </h2>
          <p className="text-[#64748b] mt-1">
            Plans are separated by student and staff limits. All features are included across plans; 500+ students uses a custom plan.
          </p>

          <div className="flex gap-1.5 mt-5 mb-6 border-b border-[#e5e9ee]">
            <button
              type="button"
              onClick={() => navigateTo('overview')}
              className="px-4 py-2.5 font-bold text-[15px] text-[#64748b] hover:text-[#0f172a] border-b-[3px] border-transparent -mb-px cursor-pointer"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => navigateTo('plans')}
              className="px-4 py-2.5 font-bold text-[15px] text-[#00613f] border-b-[3px] border-[#00613f] -mb-px cursor-pointer"
            >
              Plans
            </button>
            <button
              type="button"
              onClick={() => navigateTo('history')}
              className="px-4 py-2.5 font-bold text-[15px] text-[#64748b] hover:text-[#0f172a] border-b-[3px] border-transparent -mb-px cursor-pointer"
            >
              Billing history
            </button>
          </div>

          <div className="inline-flex bg-[#eaeff2] rounded-full p-1">
            <button
              type="button"
              onClick={() => setBillingCycle('m')}
              className={`px-4 py-2 rounded-full font-bold text-[13px] transition-all cursor-pointer ${
                billingCycle === 'm'
                  ? 'bg-white text-[#004d33] shadow-2xs'
                  : 'text-[#64748b]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('y')}
              className={`px-4 py-2 rounded-full font-bold text-[13px] transition-all cursor-pointer ${
                billingCycle === 'y'
                  ? 'bg-white text-[#004d33] shadow-2xs'
                  : 'text-[#64748b]'
              }`}
            >
              Yearly{' '}
              <span className="ml-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#e3f6ee] text-[#00724a]">
                2 months free
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 mt-6">
            {Object.values(TIERS).map((tier) => {
              const isCurrent = !isTrial && currentTier.id === tier.id;
              const isPop = tier.popular;
              const price = billingCycle === 'y' ? tier.annual : tier.monthly;
              const isHigher = isTrial ? tier.maxStudents > 100 : tier.rank > currentTier.rank;
              const blockMsg = isCurrent
                ? ''
                : getCapacityBlockReason(tier, studentCount, staffCount, isTrial);

              const ctaText = isCurrent
                ? `Renew ${tier.name}`
                : blockMsg
                  ? `Requires ≤ ${tier.maxStudents} students`
                  : isTrial
                    ? `Select ${tier.name}`
                    : isHigher
                      ? `Upgrade to ${tier.name}`
                      : `Switch to ${tier.name}`;

              return (
                <div
                  key={tier.id}
                  className={`relative bg-white rounded-[20px] p-6 flex flex-col gap-3.5 ${
                    isPop
                      ? 'border-2 border-[#00613f] shadow-[0_14px_34px_-18px_rgba(0,77,51,0.45)]'
                      : 'border border-[#e5e9ee]'
                  }`}
                >
                  {(isCurrent || isPop) && (
                    <span className="absolute -top-3 left-5 px-3 py-1 rounded-full text-xs font-bold bg-[#e3f6ee] text-[#00724a]">
                      {isCurrent ? 'Your current plan' : 'Most popular'}
                    </span>
                  )}

                  <div>
                    <h3 className="text-lg font-extrabold">{tier.name}</h3>
                    <p className="text-[13px] text-[#64748b]">{tier.tagline}</p>
                  </div>

                  <div className="text-4xl font-extrabold tracking-tight">
                    {fmtRs(price)}
                    <small className="text-sm text-[#64748b] font-medium tracking-normal">
                      {' '}
                      / {billingCycle === 'y' ? 'year' : 'month'}
                    </small>
                  </div>

                  <ul className="grid gap-2.5 text-sm text-[#334155] my-1">
                    {tier.cardFeatures.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <CheckBadge ok />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  {blockMsg && (
                    <div className="p-3 rounded-[12px] text-xs font-semibold bg-[#fff1f3] text-[#9f1239]">
                      {blockMsg}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={Boolean(blockMsg)}
                    onClick={() => handleSelectPlanCard(tier.id)}
                    className={`mt-auto w-full py-3 px-5 rounded-[14px] font-bold text-[15px] transition-colors ${
                      blockMsg
                        ? 'bg-[#f1f5f9] text-[#94a3b8] border border-[#e2e8f0] cursor-not-allowed'
                        : isCurrent || isPop
                          ? 'bg-[#004d33] hover:bg-[#003d29] text-white cursor-pointer'
                          : 'bg-white border border-[#e5e9ee] hover:bg-[#f7f9fb] text-[#0f172a] cursor-pointer'
                    }`}
                  >
                    {ctaText}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-5 bg-[#f1faf6] border border-[#cfeadd] rounded-[20px] p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold">Need more than 500 students?</h3>
              <p className="text-[13px] text-[#64748b] mt-0.5">
                Standard plans go up to 500 students. For 500+ students, we arrange a custom plan directly with the academy owner.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSelectPlanCard('institute')}
              className="px-4 py-2.5 rounded-[12px] bg-white border border-[#cfeadd] hover:bg-[#e3f6ee] text-[#004d33] text-[13px] font-bold transition-colors cursor-pointer"
            >
              View Institute (up to 500)
            </button>
          </div>

          <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6 mt-6">
            <h3 className="text-lg font-extrabold mb-2">Compare features</h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Feature
                    </th>
                    <th className="text-center text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Starter
                    </th>
                    <th className="text-center text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee] bg-[#f1faf6]">
                      Growth
                    </th>
                    <th className="text-center text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                      Institute
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE_ROWS.map((row) => (
                    <tr key={row.label} className="border-b border-[#eef1f3] last:border-0">
                      <td className="py-3.5 px-3.5 font-semibold text-left">{row.label}</td>
                      {['starter', 'growth', 'institute'].map((col) => {
                        const val = row[col];
                        return (
                          <td
                            key={col}
                            className={`py-3.5 px-3.5 text-center ${
                              col === 'growth' ? 'bg-[#f1faf6]' : ''
                            }`}
                          >
                            {typeof val === 'boolean' ? (
                              <span className="inline-flex justify-center">
                                <CheckBadge ok={val} />
                              </span>
                            ) : (
                              val
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-3 mt-5">
            {FAQS.map((item) => (
              <div
                key={item.q}
                className="px-4 py-4 border border-[#e5e9ee] rounded-[14px] bg-white"
              >
                <b className="block mb-1">{item.q}</b>
                <span className="text-[#64748b] text-sm">{item.a}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== 3. CHANGE SUMMARY SCREEN ==================== */}
      {screen === 'change' && (
        <div>
          <h2 className="text-[26px] sm:text-[28px] font-extrabold tracking-tight">
            {isUpgrade ? `Upgrade to ${targetTier.name}` : `Switch to ${targetTier.name}`}
          </h2>
          <p className="text-[#64748b] mt-1">Review the change before you pay.</p>

          <div className="flex flex-wrap items-center gap-2.5 my-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#64748b]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#e3f6ee] text-[#00724a] grid place-items-center not-italic text-[13px] font-bold">
                1
              </i>
              Choose plan
            </div>
            <div className="w-9 h-0.5 bg-[#e5e9ee]" />
            <div className="flex items-center gap-2 text-sm font-semibold text-[#00613f]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#004d33] text-white grid place-items-center not-italic text-[13px] font-bold">
                2
              </i>
              Review
            </div>
            <div className="w-9 h-0.5 bg-[#e5e9ee]" />
            <div className="flex items-center gap-2 text-sm font-semibold text-[#64748b]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#e8edf0] grid place-items-center not-italic text-[13px]">
                3
              </i>
              Pay
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5 items-start">
            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-4 items-center">
                <div className="p-4 border border-[#e5e9ee] rounded-2xl">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                    Current
                  </div>
                  <h3 className="text-lg font-extrabold mt-1.5">
                    {isTrial ? '30-Day Trial' : currentTier.name}
                  </h3>
                  <div className="text-[13px] text-[#64748b]">
                    {isTrial ? 'Rs 0 / 30 days (up to 100 students)' : `${fmtRs(currentTier.monthly)} / month`}
                  </div>
                </div>
                <div className="text-[22px] text-[#64748b] text-center">&rarr;</div>
                <div className="p-4 border-2 border-[#00613f] bg-[#f1faf6] rounded-2xl">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#00613f]">
                    New
                  </div>
                  <h3 className="text-lg font-extrabold mt-1.5">{targetTier.name}</h3>
                  <div className="text-[13px] text-[#64748b]">
                    {fmtRs(targetPrice)} / {billingCycle === 'y' ? 'year' : 'month'}
                  </div>
                </div>
              </div>

              <div className="bg-[#f4f7f9] rounded-[14px] p-4 grid gap-2.5 text-sm mt-5">
                <div className="flex justify-between gap-3">
                  <span>
                    {targetTier.name} ({billingCycle === 'y' ? 'yearly' : 'monthly'})
                  </span>
                  <b>{fmtRs(targetPrice)}</b>
                </div>
                {isUpgrade && unusedCredit > 0 && (
                  <div className="flex justify-between gap-3 text-[#00724a]">
                    <span>
                      Credit for {daysLeft} unused days on {currentTier.name}
                    </span>
                    <b>- {fmtRs(unusedCredit)}</b>
                  </div>
                )}
                <div className="flex justify-between gap-3 border-t border-[#dfe5ea] pt-2.5 text-[15px]">
                  <span>You pay today</span>
                  <b>{fmtRs(isUpgrade ? upgradeDueToday : targetPrice)}</b>
                </div>
              </div>

              {capacityBlockReason ? (
                <div className="flex gap-2.5 p-3.5 rounded-[14px] text-sm mt-4 bg-[#fff1f3] text-[#9f1239]">
                  <span>
                    <b>{capacityBlockReason}</b> Reduce your student/staff count to fit {targetTier.name} before switching.
                  </span>
                </div>
              ) : (
                <div className="flex gap-2.5 p-3.5 rounded-[14px] text-sm mt-4 bg-[#f1faf6] text-[#004d33]">
                  <span>
                    {isUpgrade ? (
                      <>
                        The new plan starts <b>today</b>. Your limits update immediately after the payment is verified.
                      </>
                    ) : (
                      <>
                        You currently have <b>{studentCount}</b> students and <b>{staffCount}</b> staff, which fits within{' '}
                        {targetTier.name} (up to {targetTier.maxStudents} students).
                      </>
                    )}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap gap-3 mt-5">
                <button
                  type="button"
                  disabled={Boolean(capacityBlockReason)}
                  onClick={() =>
                    startPaymentFlow({
                      planId: targetTier.id,
                      planName: targetTier.name,
                      cycle: targetCycle,
                      periodLabel: billingCycle === 'y' ? '12 months' : '1 month',
                      amount: isUpgrade ? upgradeDueToday : targetPrice,
                      newEndLabel: addMonthsToDate(null, billingCycle === 'y' ? 12 : 1),
                    })
                  }
                  className={`px-5 py-3 rounded-[14px] font-bold text-[15px] transition-colors ${
                    capacityBlockReason
                      ? 'bg-[#e2e8f0] text-[#94a3b8] cursor-not-allowed'
                      : 'bg-[#004d33] hover:bg-[#003d29] text-white cursor-pointer'
                  }`}
                >
                  Continue to payment
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('plans')}
                  className="px-5 py-3 rounded-[14px] bg-white border border-[#e5e9ee] hover:bg-[#f7f9fb] font-bold text-[15px] cursor-pointer"
                >
                  Back to plans
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <div className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                New plan includes
              </div>
              <ul className="grid gap-2.5 mt-4 text-sm text-[#334155]">
                {targetTier.cardFeatures.map((feat) => (
                  <li key={feat} className="flex items-center gap-2.5">
                    <CheckBadge ok />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. RENEW SCREEN ==================== */}
      {screen === 'renew' && (
        <div>
          <h2 className="text-[26px] sm:text-[28px] font-extrabold tracking-tight">
            Renew {renewTier.name} plan
          </h2>
          <p className="text-[#64748b] mt-1">
            Add time to your plan. Your new days are added after the current period ends.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 my-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#00613f]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#004d33] text-white grid place-items-center not-italic text-[13px] font-bold">
                1
              </i>
              Choose period
            </div>
            <div className="w-9 h-0.5 bg-[#e5e9ee]" />
            <div className="flex items-center gap-2 text-sm font-semibold text-[#64748b]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#e8edf0] grid place-items-center not-italic text-[13px]">
                2
              </i>
              Send money
            </div>
            <div className="w-9 h-0.5 bg-[#e5e9ee]" />
            <div className="flex items-center gap-2 text-sm font-semibold text-[#64748b]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#e8edf0] grid place-items-center not-italic text-[13px]">
                3
              </i>
              Confirm
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5 items-start">
            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <div className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                Renewal period
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-4">
                {renewOptions.map((opt) => {
                  const selected = renewMonths === opt.months;
                  return (
                    <button
                      key={opt.months}
                      type="button"
                      onClick={() => setRenewMonths(opt.months)}
                      className={`relative rounded-2xl p-4 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[1.5px] border-[#00613f] bg-[#f1faf6] shadow-[0_0_0_4px_#e3f6ee]'
                          : 'border-[1.5px] border-[#e5e9ee] bg-white hover:border-slate-300'
                      }`}
                    >
                      {opt.badge && (
                        <span className="absolute -top-2.5 right-3.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#e3f6ee] text-[#00724a]">
                          {opt.badge}
                        </span>
                      )}
                      <b className="block text-base">{opt.title}</b>
                      <div className="text-[13px] text-[#64748b]">{opt.subtitle}</div>
                      <div className="text-2xl font-extrabold tracking-tight mt-1.5">
                        {fmtRs(opt.basePrice)}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3.5 mt-5 p-4 border border-[#e5e9ee] rounded-2xl">
                <div>
                  <b className="text-sm">Quran / IELTS module</b>
                  <div className="text-[13px] text-[#64748b]">Included across all plans</div>
                </div>
                <button
                  type="button"
                  onClick={() => setAddonEnabled((v) => !v)}
                  aria-label="Toggle add-on"
                  className={`w-[46px] h-[26px] rounded-full relative shrink-0 transition-colors cursor-pointer ${
                    addonEnabled ? 'bg-[#00613f]' : 'bg-[#d5dde2]'
                  }`}
                >
                  <span
                    className={`absolute top-[3px] w-5 h-5 rounded-full bg-white shadow-xs transition-all ${
                      addonEnabled ? 'left-[23px]' : 'left-[3px]'
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-wrap gap-3 mt-5">
                <button
                  type="button"
                  onClick={() =>
                    startPaymentFlow({
                      planId: renewTier.id,
                      planName: renewTier.name,
                      cycle: selectedRenewOption.cycle,
                      periodLabel: selectedRenewOption.title,
                      amount: selectedRenewOption.basePrice,
                      newEndLabel: renewNewEnd,
                    })
                  }
                  className="px-5 py-3 rounded-[14px] bg-[#004d33] hover:bg-[#003d29] text-white font-bold text-[15px] transition-colors cursor-pointer"
                >
                  Continue to payment
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('overview')}
                  className="px-5 py-3 rounded-[14px] bg-white border border-[#e5e9ee] hover:bg-[#f7f9fb] font-bold text-[15px] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <div className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                Summary
              </div>
              <div className="bg-[#f4f7f9] rounded-[14px] p-4 grid gap-2.5 text-sm mt-3.5">
                <div className="flex justify-between gap-3">
                  <span>Plan</span>
                  <b>{renewTier.name}</b>
                </div>
                <div className="flex justify-between gap-3">
                  <span>Current end date</span>
                  <b>{fmtDate(subscription?.current_period_end)}</b>
                </div>
                <div className="flex justify-between gap-3">
                  <span>Period added</span>
                  <b>{selectedRenewOption.title}</b>
                </div>
                <div className="flex justify-between gap-3">
                  <span>New end date</span>
                  <b className="text-[#00724a]">{renewNewEnd}</b>
                </div>
                <div className="flex justify-between gap-3 border-t border-[#dfe5ea] pt-2.5 text-[15px]">
                  <span>Total</span>
                  <b>{fmtRs(selectedRenewOption.basePrice)}</b>
                </div>
              </div>
              <div className="flex gap-2.5 p-3.5 rounded-[14px] text-sm mt-4 bg-[#f0f9ff] text-[#0c4a6e]">
                <span>
                  Pay before {fmtDate(subscription?.current_period_end)} to avoid any interruption. Early renewal never loses days.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. BILLING HISTORY SCREEN ==================== */}
      {screen === 'history' && (
        <div>
          <h2 className="text-[26px] sm:text-[28px] font-extrabold tracking-tight">
            Plans &amp; Pricing
          </h2>
          <p className="text-[#64748b] mt-1">All your payments and receipts.</p>

          <div className="flex gap-1.5 mt-5 mb-6 border-b border-[#e5e9ee]">
            <button
              type="button"
              onClick={() => navigateTo('overview')}
              className="px-4 py-2.5 font-bold text-[15px] text-[#64748b] hover:text-[#0f172a] border-b-[3px] border-transparent -mb-px cursor-pointer"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => navigateTo('plans')}
              className="px-4 py-2.5 font-bold text-[15px] text-[#64748b] hover:text-[#0f172a] border-b-[3px] border-transparent -mb-px cursor-pointer"
            >
              Plans
            </button>
            <button
              type="button"
              onClick={() => navigateTo('history')}
              className="px-4 py-2.5 font-bold text-[15px] text-[#00613f] border-b-[3px] border-[#00613f] -mb-px cursor-pointer"
            >
              Billing history
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-5">
            <div className="bg-white border border-[#e5e9ee] rounded-[18px] p-4 sm:p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                Total paid
              </span>
              <b className="block text-[28px] sm:text-[30px] mt-2 tracking-tight">
                {fmtRs(totalPaidPkr)}
              </b>
            </div>
            <div className="bg-white border border-[#e5e9ee] rounded-[18px] p-4 sm:p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                Credit balance
              </span>
              <b className="block text-[28px] sm:text-[30px] mt-2 tracking-tight">
                {fmtRs(unusedCredit)}
              </b>
            </div>
            <div className="bg-white border border-[#e5e9ee] rounded-[18px] p-4 sm:p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                Next payment due
              </span>
              <b className="block text-[28px] sm:text-[30px] mt-2 tracking-tight">
                {fmtDate(activeDeadline)}
              </b>
            </div>
          </div>

          <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
            <div className="flex flex-wrap gap-2 mb-3.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'verified', label: 'Verified' },
                { id: 'pending', label: 'Pending' },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setHistoryFilter(chip.id)}
                  className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold border cursor-pointer ${
                    historyFilter === chip.id
                      ? 'bg-[#004d33] text-white border-[#004d33]'
                      : 'bg-white text-[#475569] border-[#e5e9ee]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {filteredPayments.length === 0 ? (
              <p className="text-sm text-[#64748b] py-6 text-center">
                No payment records match this filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                        Date
                      </th>
                      <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                        Description
                      </th>
                      <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                        Method
                      </th>
                      <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                        TID
                      </th>
                      <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                        Amount
                      </th>
                      <th className="text-left text-xs font-bold uppercase tracking-wider text-[#64748b] py-3 px-3.5 border-b border-[#e5e9ee]">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPayments.map((pay) => {
                      const isPending = Boolean(
                        pay.notes && pay.notes.toLowerCase().includes('awaiting')
                      );
                      return (
                        <tr key={pay.id} className="border-b border-[#eef1f3] last:border-0">
                          <td className="py-3.5 px-3.5">{fmtDate(pay.paid_at)}</td>
                          <td className="py-3.5 px-3.5 capitalize">
                            {pay.plan_id}, {pay.billing_cycle}
                          </td>
                          <td className="py-3.5 px-3.5 uppercase text-xs font-semibold text-[#475569]">
                            {(pay.method || '').replace('_', ' / ')}
                          </td>
                          <td className="py-3.5 px-3.5">
                            <span className="font-mono text-[13px] bg-[#f1f4f6] px-2 py-0.5 rounded-[7px]">
                              {pay.reference_no || '—'}
                            </span>
                          </td>
                          <td className="py-3.5 px-3.5">
                            <b>{fmtRs(pay.amount_pkr)}</b>
                          </td>
                          <td className="py-3.5 px-3.5">
                            {isPending ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-[#fffbeb] text-[#b45309]">
                                Pending
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-[#e3f6ee] text-[#00724a]">
                                Verified
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 6. PAY NOW SCREEN ==================== */}
      {screen === 'pay' && (
        <div>
          <h2 className="text-[26px] sm:text-[28px] font-extrabold tracking-tight">
            Complete your payment
          </h2>
          <p className="text-[#64748b] mt-1">
            Send the exact amount using any method below. It takes about 2 minutes.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 my-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#64748b]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#e3f6ee] text-[#00724a] grid place-items-center not-italic text-[13px] font-bold">
                1
              </i>
              Choose plan
            </div>
            <div className="w-9 h-0.5 bg-[#e5e9ee]" />
            <div className="flex items-center gap-2 text-sm font-semibold text-[#00613f]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#004d33] text-white grid place-items-center not-italic text-[13px] font-bold">
                2
              </i>
              Send money
            </div>
            <div className="w-9 h-0.5 bg-[#e5e9ee]" />
            <div className="flex items-center gap-2 text-sm font-semibold text-[#64748b]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#e8edf0] grid place-items-center not-italic text-[13px]">
                3
              </i>
              Confirm
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5 items-start">
            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <div className="bg-[#004d33] text-white rounded-[18px] p-5 flex items-center justify-between gap-3">
                <div>
                  <small className="block text-[#a7d8c3] font-semibold uppercase tracking-wider text-xs">
                    Amount to send
                  </small>
                  <b className="text-[32px] sm:text-[34px] tracking-tight">
                    {fmtRs(payContext.amount)}
                  </b>
                  <div className="text-[#a7d8c3] text-sm mt-0.5">
                    {payContext.planName} plan, {payContext.periodLabel}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(payContext.amount, 'Amount copied')}
                  className="bg-white/15 hover:bg-white/25 text-white px-3.5 py-2 rounded-[10px] font-bold text-[13px] cursor-pointer"
                >
                  Copy amount
                </button>
              </div>

              <div className="flex gap-2.5 p-3.5 rounded-[14px] text-sm mt-4 bg-[#f1faf6] text-[#004d33]">
                <span>
                  <b>Send the full amount.</b> Include your institute name (
                  <b>{instituteInfo?.name}</b>) in the transfer note if your banking app supports remarks.
                </span>
              </div>

              <div className="flex flex-wrap gap-2.5 my-5">
                {Object.entries(RECEIVING_ACCOUNTS).map(([key, acc]) => {
                  const active = payMethodKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setPayMethodKey(key);
                        setSubmittedMethodLabel(acc.name);
                      }}
                      className={`flex items-center gap-2.5 px-4 py-2.5 rounded-[14px] font-bold border-[1.5px] cursor-pointer ${
                        active
                          ? 'border-[#00613f] bg-[#f1faf6]'
                          : 'border-[#e5e9ee] bg-white'
                      }`}
                    >
                      {acc.logo ? (
                        <img
                          src={acc.logo}
                          alt={acc.name}
                          className="w-7 h-7 rounded-lg object-contain bg-white p-0.5 shrink-0"
                        />
                      ) : (
                        <span
                          className="w-7 h-7 rounded-lg grid place-items-center text-white text-[11px] font-extrabold shrink-0"
                          style={{ backgroundColor: acc.badgeColor }}
                        >
                          {acc.shortCode}
                        </span>
                      )}
                      {acc.name}
                    </button>
                  );
                })}
              </div>

              {(() => {
                const acc = RECEIVING_ACCOUNTS[payMethodKey];
                return (
                  <div className="border border-[#e5e9ee] rounded-2xl overflow-hidden">
                    <div className="flex justify-between items-center gap-3 px-4 py-3.5 border-b border-[#e5e9ee]">
                      <span className="text-[#64748b] text-[13px]">Account title</span>
                      <b className="text-base">{acc.title}</b>
                    </div>
                    {acc.bankName && (
                      <div className="flex justify-between items-center gap-3 px-4 py-3.5 border-b border-[#e5e9ee]">
                        <span className="text-[#64748b] text-[13px]">Bank</span>
                        <b className="text-base">{acc.bankName}</b>
                      </div>
                    )}
                    <div className="flex justify-between items-center gap-3 px-4 py-3.5">
                      <span className="text-[#64748b] text-[13px]">{acc.numberLabel}</span>
                      <div className="flex items-center gap-2.5">
                        <b className="text-base">{acc.numberDisplay}</b>
                        <button
                          type="button"
                          onClick={() => copyText(acc.copyValue, 'Account copied')}
                          className="bg-[#eef1f3] hover:bg-slate-200 text-[#0f172a] px-3 py-1.5 rounded-[10px] font-bold text-[13px] cursor-pointer"
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="flex flex-wrap gap-3 mt-5">
                <button
                  type="button"
                  onClick={() => navigateTo('submit')}
                  className="px-5 py-3 rounded-[14px] bg-[#004d33] hover:bg-[#003d29] text-white font-bold text-[15px] transition-colors cursor-pointer"
                >
                  I have sent the money
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('plans')}
                  className="px-5 py-3 rounded-[14px] bg-white border border-[#e5e9ee] hover:bg-[#f7f9fb] font-bold text-[15px] cursor-pointer"
                >
                  Change plan
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <div className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                How it works
              </div>
              <ol className="grid gap-3.5 mt-4 text-sm text-[#334155]">
                <li className="flex gap-3">
                  <span className="w-[26px] h-[26px] rounded-full bg-[#e3f6ee] text-[#00724a] grid place-items-center font-extrabold text-[13px] shrink-0">
                    1
                  </span>
                  <span>
                    Open JazzCash, Easypaisa or your banking app and send{' '}
                    <b>{fmtRs(payContext.amount)}</b> to the account shown.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="w-[26px] h-[26px] rounded-full bg-[#e3f6ee] text-[#00724a] grid place-items-center font-extrabold text-[13px] shrink-0">
                    2
                  </span>
                  <span>
                    Copy the <b>Transaction ID (TID)</b> from the confirmation message you receive.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="w-[26px] h-[26px] rounded-full bg-[#e3f6ee] text-[#00724a] grid place-items-center font-extrabold text-[13px] shrink-0">
                    3
                  </span>
                  <span>
                    Come back here and enter the TID and amount so we can activate your plan immediately.
                  </span>
                </li>
              </ol>
              <div className="flex gap-2.5 p-3.5 rounded-[14px] text-sm mt-4 bg-[#f0f9ff] text-[#0c4a6e]">
                <span>
                  Most payments are verified within minutes. Your plan updates automatically once verified.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 7. CONFIRM PAYMENT SCREEN ==================== */}
      {screen === 'submit' && (
        <div>
          <h2 className="text-[26px] sm:text-[28px] font-extrabold tracking-tight">
            Confirm your payment
          </h2>
          <p className="text-[#64748b] mt-1">
            Enter the details from your payment message.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 my-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#64748b]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#e3f6ee] text-[#00724a] grid place-items-center not-italic text-[13px] font-bold">
                1
              </i>
              Choose plan
            </div>
            <div className="w-9 h-0.5 bg-[#e5e9ee]" />
            <div className="flex items-center gap-2 text-sm font-semibold text-[#64748b]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#e3f6ee] text-[#00724a] grid place-items-center not-italic text-[13px] font-bold">
                2
              </i>
              Send money
            </div>
            <div className="w-9 h-0.5 bg-[#e5e9ee]" />
            <div className="flex items-center gap-2 text-sm font-semibold text-[#00613f]">
              <i className="w-[26px] h-[26px] rounded-full bg-[#004d33] text-white grid place-items-center not-italic text-[13px] font-bold">
                3
              </i>
              Confirm
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5 items-start">
            <form
              onSubmit={handleConfirmSubmission}
              className="bg-white border border-[#e5e9ee] rounded-[20px] p-6"
            >
              <div className="grid gap-1.5 mb-4">
                <label className="font-bold text-sm">Payment method used</label>
                <select
                  value={submittedMethodLabel}
                  onChange={(e) => setSubmittedMethodLabel(e.target.value)}
                  className="w-full px-3.5 py-3 border-[1.5px] border-[#e5e9ee] rounded-[13px] bg-white focus:outline-none focus:border-[#00724a]"
                >
                  <option value="JazzCash">JazzCash</option>
                  <option value="Easypaisa">Easypaisa</option>
                  <option value="Bank transfer">Bank transfer</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="grid gap-1.5 mb-4">
                  <label className="font-bold text-sm">Amount you sent (Rs)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={submittedAmount}
                    onChange={(e) => setSubmittedAmount(e.target.value)}
                    className="w-full px-3.5 py-3 border-[1.5px] border-[#e5e9ee] rounded-[13px] bg-white focus:outline-none focus:border-[#00724a]"
                  />
                </div>
                <div className="grid gap-1.5 mb-4">
                  <label className="font-bold text-sm">Transaction ID (TID)</label>
                  <input
                    type="text"
                    value={submittedTid}
                    onChange={(e) => setSubmittedTid(e.target.value)}
                    placeholder="e.g. 41875293021"
                    className="w-full px-3.5 py-3 border-[1.5px] border-[#e5e9ee] rounded-[13px] bg-white focus:outline-none focus:border-[#00724a]"
                  />
                </div>
              </div>

              {enteredAmtNum > 0 && enteredAmtNum < dueAmtNum && (
                <div className="flex gap-2.5 p-3.5 rounded-[14px] text-sm -mt-1 mb-4 bg-[#fff1f3] text-[#9f1239]">
                  <span>
                    <b>This is {fmtRs(dueAmtNum - enteredAmtNum)} less than the amount due.</b>{' '}
                    Your payment is recorded and the plan activates once the remaining balance arrives.
                  </span>
                </div>
              )}

              {enteredAmtNum > dueAmtNum && (
                <div className="flex gap-2.5 p-3.5 rounded-[14px] text-sm -mt-1 mb-4 bg-[#f1faf6] text-[#004d33]">
                  <span>
                    The extra {fmtRs(enteredAmtNum - dueAmtNum)} is noted as credit for your next renewal.
                  </span>
                </div>
              )}

              <div className="grid gap-1.5 mb-4">
                <label className="font-bold text-sm">
                  Payment screenshot{' '}
                  <span className="text-[13px] text-[#64748b] font-medium">
                    (optional, helps if the TID does not match)
                  </span>
                </label>
                <label className="border-[1.5px] border-dashed border-[#b8c4cc] rounded-[14px] p-5 text-center text-[#64748b] text-sm bg-[#fafcfd] cursor-pointer hover:border-[#00724a]">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      setScreenshotName(e.target.files?.[0]?.name || '')
                    }
                  />
                  {screenshotName
                    ? `Selected: ${screenshotName}`
                    : 'Tap to attach a receipt screenshot (optional)'}
                </label>
              </div>

              <div className="grid gap-1.5 mb-4">
                <label className="font-bold text-sm">WhatsApp number for confirmation</label>
                <input
                  type="text"
                  value={whatsappContact}
                  onChange={(e) => setWhatsappContact(e.target.value)}
                  placeholder="03XX XXXXXXX"
                  className="w-full px-3.5 py-3 border-[1.5px] border-[#e5e9ee] rounded-[13px] bg-white focus:outline-none focus:border-[#00724a]"
                />
              </div>

              {submitError && (
                <div className="p-3.5 rounded-[14px] text-sm mb-4 bg-[#fff1f3] text-[#9f1239]">
                  {submitError}
                </div>
              )}

              <div className="flex flex-wrap gap-3 mt-1.5">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-3 rounded-[14px] bg-[#004d33] hover:bg-[#003d29] disabled:opacity-60 text-white font-bold text-[15px] transition-colors cursor-pointer"
                >
                  {submitting ? 'Submitting…' : 'Submit and continue'}
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('pay')}
                  className="px-5 py-3 rounded-[14px] bg-white border border-[#e5e9ee] hover:bg-[#f7f9fb] font-bold text-[15px] cursor-pointer"
                >
                  Back
                </button>
              </div>
            </form>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <div className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                Order summary
              </div>
              <div className="bg-[#f4f7f9] rounded-[14px] p-4 grid gap-2.5 text-sm mt-3.5">
                <div className="flex justify-between gap-3">
                  <span>Plan</span>
                  <b>{payContext.planName}</b>
                </div>
                <div className="flex justify-between gap-3">
                  <span>Period</span>
                  <b>{payContext.periodLabel}</b>
                </div>
                <div className="flex justify-between gap-3 border-t border-[#dfe5ea] pt-2.5 text-[15px]">
                  <span>Amount due</span>
                  <b>{fmtRs(payContext.amount)}</b>
                </div>
              </div>
              <div className="flex gap-2.5 p-3.5 rounded-[14px] text-sm mt-4 bg-[#f1faf6] text-[#004d33]">
                <span>
                  Once verified by the AcadPK team, your <b>{payContext.planName}</b> plan activates automatically.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 8. PENDING VERIFICATION SCREEN ==================== */}
      {screen === 'pending' && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3.5 rounded-2xl px-4 py-3.5 mb-5 border bg-[#fffbeb] border-[#fde8b3]">
            <div className="text-sm">
              <b>Payment under verification.</b> We have logged your transaction reference for review.
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#fffbeb] text-[#b45309] border border-[#fde8b3]">
              <span className="w-[7px] h-[7px] rounded-full bg-current" />
              Pending
            </span>
          </div>

          <div className="rounded-[24px] p-6 sm:p-8 bg-[#fffbeb] border border-[#fde8b3] flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 rounded-[20px] bg-white border border-[#fde8b3] grid place-items-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  className="w-7 h-7"
                  fill="none"
                  stroke="#b45309"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-white text-[#b45309]">
                  <span className="w-[7px] h-[7px] rounded-full bg-current" />
                  Verifying payment
                </span>
                <h2 className="text-[26px] sm:text-[30px] font-extrabold tracking-tight mt-2.5 mb-1">
                  We got your details, {ownerName}
                </h2>
                <p className="text-[#64748b] max-w-[520px]">
                  We are matching your TID{' '}
                  <span className="font-mono text-[13px] bg-white px-2 py-0.5 rounded-[7px] text-[#0f172a]">
                    {lastSubmittedRecord?.tid || submittedTid}
                  </span>{' '}
                  with the payment received.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigateTo('overview')}
              className="px-5 py-3 rounded-[14px] bg-[#004d33] hover:bg-[#003d29] text-white font-bold text-[15px] cursor-pointer"
            >
              Back to overview
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5 items-start mt-5">
            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <div className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                Payment status
              </div>
              <ul className="grid mt-4">
                <li className="flex gap-3.5 pb-5 relative before:content-[''] before:absolute before:left-[11px] before:top-[26px] before:bottom-0 before:w-0.5 before:bg-[#e5e9ee]">
                  <i className="w-6 h-6 rounded-full bg-[#004d33] text-white grid place-items-center not-italic text-xs font-extrabold shrink-0">
                    1
                  </i>
                  <div>
                    <b className="block text-sm">Payment details submitted</b>
                    <span className="text-[#64748b] text-[13px]">
                      Today, {lastSubmittedRecord?.submittedAt || 'just now'}
                    </span>
                  </div>
                </li>
                <li className="flex gap-3.5 pb-5 relative before:content-[''] before:absolute before:left-[11px] before:top-[26px] before:bottom-0 before:w-0.5 before:bg-[#e5e9ee]">
                  <i className="w-6 h-6 rounded-full bg-[#fffbeb] text-[#b45309] shadow-[0_0_0_4px_#fde8b3] grid place-items-center not-italic text-xs font-extrabold shrink-0">
                    2
                  </i>
                  <div>
                    <b className="block text-sm">Matching with received payment</b>
                    <span className="text-[#64748b] text-[13px]">
                      Usually takes a few minutes
                    </span>
                  </div>
                </li>
                <li className="flex gap-3.5">
                  <i className="w-6 h-6 rounded-full bg-[#e8edf0] text-[#64748b] grid place-items-center not-italic text-xs font-extrabold shrink-0">
                    3
                  </i>
                  <div>
                    <b className="block text-sm">Plan activated</b>
                    <span className="text-[#64748b] text-[13px]">
                      Full write access unlocks automatically once approved
                    </span>
                  </div>
                </li>
              </ul>
            </div>

            <div className="bg-white border border-[#e5e9ee] rounded-[20px] p-6">
              <div className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
                Submitted
              </div>
              <div className="bg-[#f4f7f9] rounded-[14px] p-4 grid gap-2.5 text-sm mt-3.5">
                <div className="flex justify-between gap-3">
                  <span>Plan</span>
                  <b>
                    {lastSubmittedRecord?.planName || payContext.planName},{' '}
                    {lastSubmittedRecord?.periodLabel || payContext.periodLabel}
                  </b>
                </div>
                <div className="flex justify-between gap-3">
                  <span>Amount</span>
                  <b>{fmtRs(lastSubmittedRecord?.amount || submittedAmount)}</b>
                </div>
                <div className="flex justify-between gap-3">
                  <span>Method</span>
                  <b>{lastSubmittedRecord?.method || submittedMethodLabel}</b>
                </div>
                <div className="flex justify-between gap-3">
                  <span>TID</span>
                  <b>{lastSubmittedRecord?.tid || submittedTid}</b>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigateTo('submit')}
                className="mt-3.5 px-3.5 py-2 rounded-[11px] bg-white border border-[#e5e9ee] hover:bg-[#f7f9fb] text-[13px] font-bold cursor-pointer"
              >
                Wrong details? Edit
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-[#0f172a] text-white px-4 py-2.5 rounded-xl font-semibold text-sm shadow-lg z-50">
          {toastMsg}
        </div>
      )}
    </div>
  );
}