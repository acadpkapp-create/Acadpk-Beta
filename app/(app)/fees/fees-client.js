'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase-client';

function currentMonthStr() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatMonthLabel(ym) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || '';
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function formatShortDate(isoStr) {
  if (!isoStr) return 'Never';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return 'Never';
  return d.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function toWaPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (!d || /^0+$/.test(d)) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '92' + d.slice(1);
  else if (d.length === 10 && d.startsWith('3')) d = '92' + d;
  return d.length >= 11 ? d : '';
}

function hasValidFeeAmount(val) {
  if (val === null || val === undefined || val === '') return false;
  const num = Number(val);
  return Number.isFinite(num) && num > 0;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizePaymentAccounts(institute) {
  if (Array.isArray(institute?.payment_accounts) && institute.payment_accounts.length > 0) {
    return institute.payment_accounts
      .map((acc, idx) => ({
        id: acc.id || `acc-${idx}`,
        type: acc.type || 'Bank',
        bank_name: acc.bank_name || '',
        account_title: acc.account_title || '',
        account_number: acc.account_number || '',
      }))
      .filter((acc) => acc.bank_name || acc.account_title || acc.account_number);
  }

  const fallback = [];
  if (institute?.bank_name || institute?.account_number) {
    fallback.push({
      id: 'legacy-bank',
      type: 'Bank',
      bank_name: institute.bank_name || 'Bank Transfer',
      account_title: institute.account_title || '',
      account_number: institute.account_number || '',
    });
  }
  if (institute?.mobile_wallet) {
    fallback.push({
      id: 'legacy-wallet',
      type: 'Mobile Wallet',
      bank_name: '',
      account_title: institute.account_title || '',
      account_number: institute.mobile_wallet || '',
    });
  }
  return fallback;
}

function formatAccountLabel(acc) {
  if (acc.type === 'Bank') {
    return acc.bank_name ? `${acc.bank_name} (Bank)` : 'Bank Account';
  }
  return acc.bank_name ? `${acc.type} - ${acc.bank_name}` : acc.type;
}

function sanitizeVcfText(str) {
  return String(str || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/;/g, ',')
    .trim();
}

function buildVcf(rows) {
  return rows
    .map((r) =>
      [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:AcadPK ${sanitizeVcfText(r.label)}`,
        `TEL;TYPE=CELL:+${r.phone}`,
        'END:VCARD',
      ].join('\n')
    )
    .join('\n');
}

function IconArrowLeft(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="m15 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconCheckCircle(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.5 2.3 2.3 4.7-5.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconCalendarFlag(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" strokeLinecap="round" />
    </svg>
  );
}

function IconReceipt(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconWhatsApp(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function FeesClient({ academyId, academyName, instituteId, instituteName, instituteProfile }) {
  const activeId = instituteId || academyId;
  const activeName = instituteName || academyName || 'AcadPK Portal';

  const router = useRouter();
  const [month, setMonth] = useState(currentMonthStr());
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [fees, setFees] = useState({}); // student_id -> fee row for selected month
  const [institute, setInstitute] = useState(
    instituteProfile || {
      name: activeName,
      phone: '',
      email: '',
      address: '',
      tagline: '',
      logo_url: '',
      stamp_url: '',
      bank_name: '',
      account_title: '',
      account_number: '',
      mobile_wallet: '',
      payment_accounts: [],
    }
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'detailing' | 'followup'
  const [activeClassGroup, setActiveClassGroup] = useState(null);
  const [followUpClassFilter, setFollowUpClassFilter] = useState('ALL');
  const [actionLoading, setActionLoading] = useState(false);

  // Post-Generate Announcement Modal state
  const [announcementModal, setAnnouncementModal] = useState(null);
  // { createdCount, classId, className, scopeStudents, message, copied }

  const supabase = createClient();

  async function loadData({ silent = false, keepError = false } = {}) {
    if (!activeId) {
      setLoading(false);
      return;
    }

    if (!silent) setLoading(true);
    if (!keepError) setError('');

    try {
      const [classRes, studentRes, feeRes, instRes] = await Promise.all([
        supabase.from('classes').select('*').eq('institute_id', activeId).order('name', { ascending: true }),
        supabase.from('students').select('*').eq('institute_id', activeId).order('full_name', { ascending: true }),
        supabase.from('fees').select('*').eq('academy_id', activeId).eq('fee_month', month),
        supabase.from('institutes').select('*').eq('id', activeId).maybeSingle(),
      ]);

      if (classRes.error) throw classRes.error;
      if (studentRes.error) throw studentRes.error;
      if (feeRes.error) throw feeRes.error;

      setClasses(classRes.data || []);
      setStudents(studentRes.data || []);
      if (instRes?.data) setInstitute(instRes.data);

      const map = {};
      (feeRes.data || []).forEach((f) => {
        map[f.student_id] = f;
      });
      setFees(map);
    } catch (err) {
      setError(err.message || 'Failed to load fee management data.');
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [month, activeId]);

  const classGroups = useMemo(() => {
    const groups = classes.map((c) => {
      const list = students.filter((s) => s.class_name?.toLowerCase() === c.name?.toLowerCase());
      return {
        id: c.id,
        name: c.name,
        teacher: c.teacher_name,
        section: c.section,
        shift: c.shift,
        students: list,
      };
    });

    const unassigned = students.filter(
      (s) => !classes.some((c) => c.name?.toLowerCase() === s.class_name?.toLowerCase())
    );

    if (unassigned.length > 0) {
      groups.push({
        id: '__unassigned__',
        name: 'General / Unassigned',
        teacher: null,
        section: null,
        shift: null,
        students: unassigned,
      });
    }

    return groups;
  }, [classes, students]);

  const currentClassGroup = useMemo(() => {
    if (!activeClassGroup) return null;
    return classGroups.find((g) => g.id === activeClassGroup.id) || activeClassGroup;
  }, [classGroups, activeClassGroup]);

  const classFeeSummary = useMemo(() => {
    const list = currentClassGroup?.students || [];
    let paidAmount = 0;
    let unpaidAmount = 0;
    let paidCount = 0;
    let unpaidCount = 0;

    list.forEach((s) => {
      const f = fees[s.id];
      if (!f) return;
      const amount = Number(f.amount ?? s.fee_amount ?? 0);
      if (f.status === 'paid') {
        paidCount += 1;
        paidAmount += amount;
      } else if (f.status === 'due') {
        unpaidCount += 1;
        unpaidAmount += amount;
      }
    });

    return {
      paidAmount,
      unpaidAmount,
      paidCount,
      unpaidCount,
    };
  }, [currentClassGroup, fees]);

  function exitClassView() {
    setViewMode('grid');
    setActiveClassGroup(null);
  }

  function buildAnnouncementTemplate(targetClassName) {
    const displayName = institute?.name || activeName;
    const monthText = formatMonthLabel(month);
    const classLabel = targetClassName || 'All Classes';
    const accounts = normalizePaymentAccounts(institute);

    const accountLines =
      accounts.length > 0
        ? accounts
            .map((acc) => {
              const label = formatAccountLabel(acc);
              const titlePart = acc.account_title ? ` | ${acc.account_title}` : '';
              const numPart = acc.account_number ? ` | ${acc.account_number}` : '';
              return `${label}${titlePart}${numPart}`;
            })
            .join('\n')
        : 'Official institute payment accounts (see voucher link)';

    return [
      `Assalam o Alaikum. Fee notice from ${displayName} for ${monthText} (Class ${classLabel}).`,
      `Please pay to:`,
      accountLines,
      `Please send the payment screenshot with the student's name. Anyone with a pending balance will get a personal voucher link.`,
    ].join('\n');
  }

  function openAnnouncementForScope({ createdCount, classId, className, scopeStudents }) {
    const validClassId = classId && classId !== '__unassigned__' ? classId : null;
    setAnnouncementModal({
      createdCount,
      classId: validClassId,
      className: className || 'All Classes',
      scopeStudents: scopeStudents || [],
      message: buildAnnouncementTemplate(className || 'All Classes'),
      copied: false,
    });
  }

  async function logAnnouncementAction(actionType) {
    if (!announcementModal || !activeId) return;
    try {
      const { data: userData } = await supabase.auth.getUser();
      await supabase.from('fee_announcements').insert({
        institute_id: activeId,
        class_id: announcementModal.classId,
        fee_month: month,
        action_type: actionType,
        opened_by: userData?.user?.id || null,
      });
    } catch {
      // Non-blocking log
    }
  }

  async function handleAnnouncementOpenWhatsApp() {
    if (!announcementModal) return;
    await logAnnouncementAction('open_whatsapp');
    window.open(
      `https://wa.me/?text=${encodeURIComponent(announcementModal.message)}`,
      '_blank'
    );
  }

  async function handleAnnouncementCopyMessage() {
    if (!announcementModal) return;
    try {
      await navigator.clipboard.writeText(announcementModal.message);
      await logAnnouncementAction('copy_message');
      setAnnouncementModal((prev) => (prev ? { ...prev, copied: true } : null));
      setTimeout(() => {
        setAnnouncementModal((prev) => (prev ? { ...prev, copied: false } : null));
      }, 2000);
    } catch {
      setError('Could not copy message to clipboard.');
    }
  }

  function handleDownloadClassVcf() {
    if (!announcementModal) return;
    const seenPhones = new Set();
    const vcfRows = [];

    for (const st of announcementModal.scopeStudents || []) {
      const phone = toWaPhone(st.parent_phone);
      if (!phone || seenPhones.has(phone)) continue;
      seenPhones.add(phone);
      const label = st.class_name ? `${st.full_name} (${st.class_name})` : st.full_name;
      vcfRows.push({ label, phone });
    }

    if (vcfRows.length === 0) {
      setError('No valid parent phone numbers found to export for this selection.');
      return;
    }

    const vcfContent = buildVcf(vcfRows);
    const blob = new Blob([vcfContent], { type: 'text/vcard;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const safeSlug = String(announcementModal.className || 'class')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `acadpk-parents-${safeSlug || 'all'}-${month}.vcf`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setNotice(`Downloaded ${vcfRows.length} unique parent contact(s) (.vcf) for ${announcementModal.className}.`);
  }

  function getBillablePlan(studentList) {
    const unbilled = studentList.filter((s) => !fees[s.id]);
    const billable = unbilled.filter((s) => hasValidFeeAmount(s.fee_amount));
    const skippedMissingFee = unbilled.filter((s) => !hasValidFeeAmount(s.fee_amount));
    const totalAmount = billable.reduce((sum, s) => sum + Number(s.fee_amount), 0);
    return { unbilled, billable, skippedMissingFee, totalAmount };
  }

  async function handleGenerateBatchFees(group) {
    const { unbilled, billable, skippedMissingFee, totalAmount } = getBillablePlan(group.students);

    if (unbilled.length === 0) {
      setNotice(`All students in ${group.name} are already billed for ${month}.`);
      return;
    }

    if (billable.length === 0) {
      setError(
        `Skipped ${skippedMissingFee.length} student(s) in ${group.name} because no fee amount is set on their profile.`
      );
      return;
    }

    const skipNote =
      skippedMissingFee.length > 0
        ? `\n${skippedMissingFee.length} student(s) will be skipped (no fee amount set).`
        : '';

    const confirmed = window.confirm(
      `Generate ${month} fees for ${billable.length} student(s) in ${group.name} totaling PKR ${totalAmount.toLocaleString()}?${skipNote}`
    );
    if (!confirmed) return;

    setActionLoading(true);
    setError('');
    setNotice('');

    const rows = billable.map((s) => ({
      academy_id: activeId,
      institute_id: activeId,
      student_id: s.id,
      fee_month: month,
      amount: Number(s.fee_amount),
      status: 'due',
    }));

    const { data: insertedRows, error: upsertErr } = await supabase
      .from('fees')
      .upsert(rows, { onConflict: 'student_id,fee_month', ignoreDuplicates: true })
      .select('id');

    setActionLoading(false);

    if (upsertErr) {
      setError(upsertErr.message);
      return;
    }

    const createdCount = Array.isArray(insertedRows) ? insertedRows.length : billable.length;

    const msgParts = [`Generated ${month} fees for ${createdCount} student(s) in ${group.name}.`];
    if (skippedMissingFee.length > 0) {
      msgParts.push(
        `Skipped ${skippedMissingFee.length} (missing fee amount): ${skippedMissingFee.map((s) => s.full_name).join(', ')}.`
      );
    }
    setNotice(msgParts.join(' '));

    await loadData({ silent: true });
    router.refresh();

    if (createdCount > 0) {
      openAnnouncementForScope({
        createdCount,
        classId: group.id,
        className: group.name,
        scopeStudents: group.students,
      });
    }
  }

  async function handleGenerateAllClasses() {
    const { billable, skippedMissingFee, totalAmount } = getBillablePlan(students);

    if (billable.length === 0) {
      setNotice(
        skippedMissingFee.length > 0
          ? `No fees generated: ${skippedMissingFee.length} unbilled student(s) have no fee amount set.`
          : `All enrolled students already have fee records for ${month}.`
      );
      return;
    }

    const skipNote =
      skippedMissingFee.length > 0
        ? `\n${skippedMissingFee.length} unbilled student(s) without a fee amount will be skipped.`
        : '';

    const confirmed = window.confirm(
      `Generate ${month} fees across all classes for ${billable.length} student(s) totaling PKR ${totalAmount.toLocaleString()}?${skipNote}`
    );
    if (!confirmed) return;

    setActionLoading(true);
    setError('');
    setNotice('');

    const rows = billable.map((s) => ({
      academy_id: activeId,
      institute_id: activeId,
      student_id: s.id,
      fee_month: month,
      amount: Number(s.fee_amount),
      status: 'due',
    }));

    const { data: insertedRows, error: upsertErr } = await supabase
      .from('fees')
      .upsert(rows, { onConflict: 'student_id,fee_month', ignoreDuplicates: true })
      .select('id');

    setActionLoading(false);

    if (upsertErr) {
      setError(upsertErr.message);
      return;
    }

    const createdCount = Array.isArray(insertedRows) ? insertedRows.length : billable.length;

    const msgParts = [`Generated ${month} fees for ${createdCount} student(s) across all classes.`];
    if (skippedMissingFee.length > 0) {
      msgParts.push(
        `Skipped ${skippedMissingFee.length} (missing fee amount): ${skippedMissingFee.map((s) => s.full_name).join(', ')}.`
      );
    }
    setNotice(msgParts.join(' '));

    await loadData({ silent: true });
    router.refresh();

    if (createdCount > 0) {
      openAnnouncementForScope({
        createdCount,
        classId: null,
        className: 'All Classes',
        scopeStudents: students,
      });
    }
  }

  async function toggleFeeStatus(student) {
    const existingFee = fees[student.id];
    if (!existingFee?.id || actionLoading) return;

    const newStatus = existingFee.status === 'paid' ? 'due' : 'paid';
    const newPaidAt = newStatus === 'paid' ? new Date().toISOString() : null;

    setError('');
    setNotice('');

    setFees((prev) => ({
      ...prev,
      [student.id]: { ...existingFee, status: newStatus, paid_at: newPaidAt },
    }));

    const { data: updatedRows, error: updErr } = await supabase
      .from('fees')
      .update({ status: newStatus, paid_at: newPaidAt })
      .eq('id', existingFee.id)
      .select('id, status, paid_at');

    if (updErr || !Array.isArray(updatedRows) || updatedRows.length === 0) {
      console.error('toggleFeeStatus failed', { updErr, updatedRows, feeId: existingFee.id });
      setFees((prev) => ({ ...prev, [student.id]: existingFee }));
      setError(
        updErr
          ? `Could not update fee: ${updErr.message}`
          : 'Could not update fee: the database changed 0 rows. This usually means a Row Level Security policy on the fees table does not allow UPDATE for this user.'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    await loadData({ silent: true });
  }

  async function handleMarkAllPaid(group) {
    const unpaidExistingIds = group.students
      .map((st) => fees[st.id])
      .filter((f) => f && f.status !== 'paid')
      .map((f) => f.id);

    const unbilledBillable = group.students.filter(
      (st) => !fees[st.id] && hasValidFeeAmount(st.fee_amount)
    );

    const skippedUnbilledCount = group.students.filter(
      (st) => !fees[st.id] && !hasValidFeeAmount(st.fee_amount)
    ).length;

    const totalCount = unpaidExistingIds.length + unbilledBillable.length;
    if (totalCount === 0) {
      setNotice(`All billable students in ${group.name} are already marked Paid for ${month}.`);
      return;
    }

    const skipText =
      skippedUnbilledCount > 0 ? ` (${skippedUnbilledCount} unbilled with no fee set will be skipped)` : '';

    const confirmed = window.confirm(
      `Mark ${totalCount} student(s) in ${group.name} as Paid for ${month}?${skipText}`
    );
    if (!confirmed) return;

    setActionLoading(true);
    setError('');
    setNotice('');

    try {
      const paidAt = new Date().toISOString();

      if (unpaidExistingIds.length > 0) {
        const { error: updErr } = await supabase
          .from('fees')
          .update({ status: 'paid', paid_at: paidAt })
          .in('id', unpaidExistingIds);
        if (updErr) throw updErr;
      }

      if (unbilledBillable.length > 0) {
        const insertRows = unbilledBillable.map((st) => ({
          academy_id: activeId,
          institute_id: activeId,
          student_id: st.id,
          fee_month: month,
          amount: Number(st.fee_amount),
          status: 'paid',
          paid_at: paidAt,
        }));
        const { error: insErr } = await supabase
          .from('fees')
          .upsert(insertRows, { onConflict: 'student_id,fee_month', ignoreDuplicates: true });
        if (insErr) throw insErr;
      }

      setNotice(`Marked ${totalCount} student(s) in ${group.name} as Paid for ${month}.`);
      await loadData({ silent: true });
      router.refresh();
    } catch (err) {
      setError(err.message || 'Failed to mark students paid.');
    } finally {
      setActionLoading(false);
    }
  }

  function handlePrintVoucher(student) {
    const feeRow = fees[student.id];
    const rawAmount = feeRow?.amount ?? student.fee_amount;
    const formattedAmount = hasValidFeeAmount(rawAmount) ? Number(rawAmount).toLocaleString() : 'Not Set';
    const status = feeRow ? feeRow.status : 'not_billed';
    const isPaid = status === 'paid';
    const displayName = institute?.name || activeName;
    const accounts = normalizePaymentAccounts(institute);

    const contactInfo = [
      institute?.phone ? `Phone: ${institute.phone}` : '',
      institute?.email ? `Email: ${institute.email}` : '',
      institute?.address ? `Address: ${institute.address}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const accountCardsHtml = accounts
      .map(
        (acc) => `
          <div class="acc-card">
            <div>
              <div class="acc-type">${escapeHtml(formatAccountLabel(acc))}</div>
              ${acc.account_title ? `<div class="acc-title">Account Title: <strong>${escapeHtml(acc.account_title)}</strong></div>` : ''}
            </div>
            ${
              acc.account_number
                ? `<div class="acc-num-wrap">
                     <span class="acc-num-label">${acc.type === 'Bank' ? 'Account / IBAN' : 'Account / Mobile No.'}</span>
                     <span class="acc-num">${escapeHtml(acc.account_number)}</span>
                   </div>`
                : ''
            }
          </div>
        `
      )
      .join('');

    const paymentMethodsHtml =
      !isPaid && accounts.length > 0
        ? `
          <div class="reminder-box">
            <div class="reminder-heading">Fee Payment Reminder & Official Accounts</div>
            <div class="reminder-sub">Please transfer <strong>PKR ${escapeHtml(formattedAmount)}</strong> for <strong>${escapeHtml(month)}</strong> to one of the verified accounts below and share proof with ${escapeHtml(displayName)}.</div>
            <div class="acc-list">${accountCardsHtml}</div>
          </div>
        `
        : '';

    const stampHtml = institute?.stamp_url
      ? `
        <div style="margin-top: 24px; display: flex; justify-content: flex-end;">
          <div style="text-align: center;">
            <img src="${escapeHtml(institute.stamp_url)}" alt="Authorized Stamp" style="max-height: 65px; object-fit: contain;" />
            <div style="font-size: 10px; color: #64748b; border-top: 1px solid #cbd5e1; padding-top: 3px; margin-top: 2px;">Authorized Stamp</div>
          </div>
        </div>
      `
      : '';

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Fee Voucher - ${escapeHtml(student.full_name)}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #1e293b; padding: 36px; background: #fff; }
            .voucher { border: 2px solid ${isPaid ? '#059669' : '#004b30'}; border-radius: 16px; padding: 32px; max-width: 660px; margin: auto; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 18px; margin-bottom: 22px; gap: 12px; }
            .brand-left { display: flex; align-items: center; gap: 12px; }
            .brand-logo { max-height: 52px; max-width: 52px; object-fit: contain; border-radius: 8px; }
            .header h1 { color: #004b30; margin: 0; font-size: 22px; }
            .tagline { font-style: italic; font-size: 11px; color: #64748b; margin: 2px 0 0; }
            .meta { font-size: 10px; color: #64748b; margin-top: 3px; }
            .badge { background: #e6f4ea; color: #004b30; padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: bold; text-transform: uppercase; white-space: nowrap; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; margin-bottom: 20px; font-size: 13px; background: #f8fafc; padding: 16px; border-radius: 12px; border: 1px solid #e2e8f0; }
            .status-box { text-align: center; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.4px; padding: 12px; border-radius: 10px; margin-bottom: 20px; }
            .status-paid { background: #d1fae5; color: #065f46; border: 2px solid #10b981; }
            .status-due { background: #fee2e2; color: #b91c1c; border: 2px solid #ef4444; }
            .status-unbilled { background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1; }
            .amount-box { text-align: center; background: #0f172a; color: #ffffff; padding: 20px; border-radius: 12px; }
            .amount-box h2 { color: #ffffff; margin: 6px 0 0; font-size: 32px; font-weight: 900; }
            .reminder-box { margin-top: 20px; padding: 16px; background: #fffbeb; border: 2px solid #f59e0b; border-radius: 12px; color: #451a03; }
            .reminder-heading { font-weight: 900; text-transform: uppercase; font-size: 12px; letter-spacing: 0.5px; color: #78350f; margin-bottom: 4px; }
            .reminder-sub { font-size: 12px; font-weight: 600; color: #92400e; margin-bottom: 12px; }
            .acc-list { display: flex; flex-direction: column; gap: 8px; }
            .acc-card { display: flex; justify-content: space-between; align-items: center; gap: 12px; background: #ffffff; border: 1px solid #fcd34d; border-radius: 10px; padding: 10px 12px; }
            .acc-type { font-size: 11px; font-weight: 900; text-transform: uppercase; color: #004b30; }
            .acc-title { font-size: 12px; font-weight: 700; color: #1e293b; margin-top: 2px; }
            .acc-num-wrap { text-align: right; }
            .acc-num-label { display: block; font-size: 9px; font-weight: 700; text-transform: uppercase; color: #64748b; }
            .acc-num { font-family: monospace; font-size: 13px; font-weight: 900; color: #0f172a; }
          </style>
        </head>
        <body>
          <div class="voucher">
            <div class="header">
              <div class="brand-left">
                ${institute?.logo_url ? `<img src="${escapeHtml(institute.logo_url)}" alt="Logo" class="brand-logo" />` : ''}
                <div>
                  <h1>${escapeHtml(displayName)}</h1>
                  ${institute?.tagline ? `<p class="tagline">${escapeHtml(institute.tagline)}</p>` : '<p style="margin:2px 0 0;font-size:12px;color:#64748b;">Official Fee Challan & Invoice</p>'}
                  ${contactInfo ? `<div class="meta">${escapeHtml(contactInfo)}</div>` : ''}
                </div>
              </div>
              <div class="badge">${escapeHtml(month)}</div>
            </div>
            <div class="grid">
              <div><strong>Student:</strong> ${escapeHtml(student.full_name)}</div>
              <div><strong>Roll Number:</strong> ${escapeHtml(student.roll_number || 'N/A')}</div>
              <div><strong>Class:</strong> ${escapeHtml(student.class_name || 'General')}</div>
              <div><strong>Parent Phone:</strong> ${escapeHtml(student.parent_phone || 'N/A')}</div>
            </div>
            <div class="status-box ${isPaid ? 'status-paid' : status === 'due' ? 'status-due' : 'status-unbilled'}">
              ${isPaid ? 'Status: PAID IN FULL ✓' : status === 'due' ? 'Fee Reminder: PAYMENT DUE ⚠️' : 'Status: NOT BILLED YET'}
            </div>
            <div class="amount-box">
              <p style="margin:0; font-size:11px; color:#cbd5e1; font-weight:bold; text-transform:uppercase; letter-spacing:1px;">${isPaid ? 'Paid Fee Amount' : 'Total Payable Due Amount'}</p>
              <h2>${hasValidFeeAmount(rawAmount) ? `PKR ${escapeHtml(formattedAmount)}` : 'Fee Not Set'}</h2>
            </div>
            ${paymentMethodsHtml}
            ${stampHtml}
          </div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  }

  async function handleSendWhatsApp(student) {
    const feeRow = fees[student.id];
    if (!feeRow?.id) {
      setError(`Generate a ${month} fee bill for ${student.full_name} before sending a WhatsApp voucher link.`);
      return;
    }

    const waPhone = toWaPhone(student.parent_phone);
    if (!waPhone) {
      setError(`Invalid or missing parent phone number for ${student.full_name} (${student.parent_phone || 'blank'}).`);
      return;
    }

    const amount = Number(feeRow.amount ?? student.fee_amount ?? 0);
    const isPaid = feeRow.status === 'paid';
    const displayName = institute?.name || activeName;
    const accounts = normalizePaymentAccounts(institute);

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const voucherLink = `${origin}/voucher/${feeRow.id}`;

    const paymentLines = [];
    if (!isPaid) {
      accounts.forEach((acc) => {
        const label = formatAccountLabel(acc);
        const titlePart = acc.account_title ? ` | Title: ${acc.account_title}` : '';
        const numPart = acc.account_number ? ` | No: ${acc.account_number}` : '';
        paymentLines.push(`• *${label}*${titlePart}${numPart}`);
      });
    }

    const paymentBlock = paymentLines.length > 0 ? `\n*Payment Accounts:*\n${paymentLines.join('\n')}` : '';

    const message = isPaid
      ? encodeURIComponent(
          `*${displayName} - Fee Receipt (${month})*\nStudent: ${student.full_name} (${student.class_name || 'General'})\nAmount Paid: PKR ${amount.toLocaleString()}\nStatus: PAID ✓\nView/Download Receipt: ${voucherLink}`
        )
      : encodeURIComponent(
          `*${displayName} - Fee Payment Reminder (${month})*\nStudent: ${student.full_name} (${student.class_name || 'General'})\nAmount Due: PKR ${amount.toLocaleString()}\nStatus: UNPAID${paymentBlock}\nView/Download Voucher: ${voucherLink}`
        );

    const nowIso = new Date().toISOString();
    const nextCount = Number(feeRow.reminder_count || 0) + 1;

    setFees((prev) => ({
      ...prev,
      [student.id]: { ...feeRow, last_reminded_at: nowIso, reminder_count: nextCount },
    }));

    window.open(`https://wa.me/${waPhone}?text=${message}`, '_blank');

    const { error: remindErr } = await supabase
      .from('fees')
      .update({ last_reminded_at: nowIso, reminder_count: nextCount })
      .eq('id', feeRow.id);

    if (remindErr) {
      setError(`WhatsApp opened, but saving the reminder failed: ${remindErr.message}`);
    }
  }

  const dueFollowUpRows = useMemo(() => {
    return students
      .map((st) => ({ student: st, fee: fees[st.id] }))
      .filter(({ fee }) => fee && fee.status === 'due')
      .filter(({ student }) => {
        if (followUpClassFilter === 'ALL') return true;
        return (student.class_name || 'General / Unassigned') === followUpClassFilter;
      });
  }, [students, fees, followUpClassFilter]);

  const followUpClassOptions = useMemo(() => {
    const names = new Set();
    students.forEach((st) => {
      const f = fees[st.id];
      if (f && f.status === 'due') {
        names.add(st.class_name || 'General / Unassigned');
      }
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [students, fees]);

  const totalCollected = students.reduce((sum, s) => {
    const f = fees[s.id];
    if (!f || f.status !== 'paid') return sum;
    return sum + Number(f.amount ?? 0);
  }, 0);

  const totalDue = students.reduce((sum, s) => {
    const f = fees[s.id];
    if (!f || f.status !== 'due') return sum;
    return sum + Number(f.amount ?? 0);
  }, 0);

  const allClassesBillablePlan = useMemo(() => getBillablePlan(students), [students, fees]);

  const isFullScreenClass = viewMode === 'detailing' && !!currentClassGroup;

  return (
    <div
      className={
        isFullScreenClass
          ? 'w-full min-h-[calc(100vh-76px)] md:min-h-[calc(100vh-76px-4rem)] lg:min-h-[calc(100vh-76px)] bg-[#f7f9fb] text-slate-900 flex flex-col'
          : 'p-4 sm:p-6 lg:p-8 max-w-container-max mx-auto w-full space-y-6 bg-background min-h-screen text-slate-900'
      }
    >
      {isFullScreenClass ? (
        <div className="flex-1 flex flex-col w-full bg-white">
          {/* Full-Screen Class Header (inside AppShell content area) */}
          <div className="p-4 sm:px-8 sm:py-5 border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 sticky top-0 bg-white z-10">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={exitClassView}
                className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                title="Back to Classes"
              >
                <IconArrowLeft width={18} height={18} />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight truncate">
                    {currentClassGroup.name}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#006c4d] border border-emerald-200">
                    {month}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                    {currentClassGroup.students.length}{' '}
                    {currentClassGroup.students.length === 1 ? 'Student' : 'Students'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {[
                    currentClassGroup.section ? `Section ${currentClassGroup.section}` : null,
                    currentClassGroup.shift || null,
                    currentClassGroup.teacher ? `Teacher: ${currentClassGroup.teacher}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Generate monthly fees, send WhatsApp vouchers, and manage payments'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
              <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Month:</label>
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="text-xs font-semibold outline-none bg-transparent text-slate-800 cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => handleGenerateBatchFees(currentClassGroup)}
                disabled={actionLoading || getBillablePlan(currentClassGroup.students).billable.length === 0}
                className="px-3.5 sm:px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl font-bold text-xs transition-all cursor-pointer shadow-2xs whitespace-nowrap"
              >
                {getBillablePlan(currentClassGroup.students).unbilled.length === 0 &&
                currentClassGroup.students.length > 0
                  ? 'All Billed ✓'
                  : 'Generate Batch Fee'}
              </button>

              <button
                type="button"
                onClick={() => handleMarkAllPaid(currentClassGroup)}
                disabled={actionLoading}
                className="px-3.5 sm:px-4 py-2.5 border border-emerald-300 text-[#006c4d] bg-emerald-50 hover:bg-emerald-100 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap"
              >
                Mark All Paid ✓
              </button>
            </div>
          </div>

          {error && (
            <div className="mx-4 sm:mx-8 mt-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {notice && (
            <div className="mx-4 sm:mx-8 mt-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[#006c4d] text-xs font-semibold">
              {notice}
            </div>
          )}

          {/* Class Total Paid & Total Unpaid Cards */}
          <div className="px-4 sm:px-8 pt-4 pb-3 bg-[#f7f9fb] border-b border-slate-200/70">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div className="bg-white border border-emerald-200/80 rounded-2xl p-3.5 sm:p-5 shadow-2xs">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <p className="text-[10px] sm:text-xs font-semibold text-[#006c4d] uppercase tracking-wider">
                    Total Paid
                  </p>
                  <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-emerald-50 text-[#006c4d] flex items-center justify-center shrink-0">
                    <IconCheckCircle width={16} height={16} />
                  </div>
                </div>
                <p className="text-base sm:text-2xl font-bold text-slate-900 truncate">
                  PKR {classFeeSummary.paidAmount.toLocaleString()}
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-1">
                  {classFeeSummary.paidCount} {classFeeSummary.paidCount === 1 ? 'student' : 'students'} paid
                </p>
              </div>

              <div className="bg-white border border-rose-200/80 rounded-2xl p-3.5 sm:p-5 shadow-2xs">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <p className="text-[10px] sm:text-xs font-semibold text-rose-600 uppercase tracking-wider">
                    Total Unpaid
                  </p>
                  <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                    <IconCalendarFlag width={16} height={16} />
                  </div>
                </div>
                <p className="text-base sm:text-2xl font-bold text-rose-600 truncate">
                  PKR {classFeeSummary.unpaidAmount.toLocaleString()}
                </p>
                <p className="text-[11px] sm:text-xs text-rose-500 font-medium mt-1">
                  {classFeeSummary.unpaidCount} {classFeeSummary.unpaidCount === 1 ? 'student' : 'students'} unpaid
                </p>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex-1 py-20 text-center text-slate-400 font-medium">
              Loading fee records for {month}...
            </div>
          ) : currentClassGroup.students.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
              <p className="text-sm font-semibold text-slate-600">No students enrolled in this class.</p>
            </div>
          ) : (
            <div className="flex-1 divide-y divide-slate-100 px-4 sm:px-8">
              {currentClassGroup.students.map((student) => {
                const feeRow = fees[student.id];
                const isBilled = !!feeRow;
                const isPaid = feeRow?.status === 'paid';
                const feeVal = feeRow?.amount ?? student.fee_amount;
                const feeSet = hasValidFeeAmount(feeVal);
                const waPhone = toWaPhone(student.parent_phone);
                const canSendWa = isBilled && !!waPhone;

                return (
                  <div
                    key={student.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between py-4 gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-emerald-100 text-[#006c4d] flex items-center justify-center font-bold text-sm shrink-0">
                        {student.full_name ? student.full_name[0].toUpperCase() : 'ST'}
                      </div>
                      <div className="min-w-0">
                        <p className="text-base font-bold text-slate-900 truncate">{student.full_name}</p>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">
                          Roll #: {student.roll_number || 'N/A'} &middot; Phone: {student.parent_phone || 'N/A'}
                          {feeRow?.reminder_count > 0 ? ` · Reminded (${feeRow.reminder_count}x)` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-right mr-2 hidden md:block">
                        <p className="text-xs font-bold text-slate-700">
                          {feeSet ? `PKR ${Number(feeVal).toLocaleString()}` : 'Set fee first'}
                        </p>
                        <p className="text-[10px] text-slate-400">Monthly Fee</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handlePrintVoucher(student)}
                          title="Print Voucher"
                          className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-[#006c4d] hover:border-[#006c4d] hover:bg-emerald-50/50 transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                        >
                          <IconReceipt width={16} height={16} />
                          <span className="hidden md:inline">Voucher</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSendWhatsApp(student)}
                          disabled={!canSendWa}
                          title={
                            !isBilled
                              ? 'Generate fee bill first'
                              : !waPhone
                                ? 'Valid parent phone required'
                                : 'Send WhatsApp Reminder'
                          }
                          className="p-2.5 rounded-xl border border-emerald-200 text-[#006c4d] bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                        >
                          <IconWhatsApp width={16} height={16} />
                          <span className="hidden md:inline">
                            {feeRow?.reminder_count > 0 ? 'Reminded' : 'WhatsApp'}
                          </span>
                        </button>

                        {isBilled ? (
                          <button
                            type="button"
                            onClick={() => toggleFeeStatus(student)}
                            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              isPaid
                                ? 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700'
                                : 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100'
                            }`}
                          >
                            {isPaid ? 'Paid ✓' : 'Due — Mark Paid'}
                          </button>
                        ) : !feeSet ? (
                          <span className="px-3.5 py-2.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-xl text-xs font-bold">
                            Set fee first
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              setActionLoading(true);
                              setError('');
                              const { error: insErr } = await supabase.from('fees').upsert(
                                {
                                  academy_id: activeId,
                                  institute_id: activeId,
                                  student_id: student.id,
                                  fee_month: month,
                                  amount: Number(student.fee_amount),
                                  status: 'due',
                                },
                                { onConflict: 'student_id,fee_month', ignoreDuplicates: true }
                              );
                              setActionLoading(false);
                              if (insErr) {
                                setError(insErr.message);
                                return;
                              }
                              await loadData({ silent: true });
                              router.refresh();
                            }}
                            disabled={actionLoading}
                            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                          >
                            Not Billed — Bill Now
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Fee Management</h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Batch billing, WhatsApp reminders &middot; <span className="text-[#006c4d] font-semibold">{activeName}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {viewMode !== 'grid' && (
                <button
                  onClick={exitClassView}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-2xs"
                >
                  <IconArrowLeft width={16} height={16} />
                  Back to Classes
                </button>
              )}

              {viewMode === 'grid' && (
                <button
                  onClick={() => setViewMode('followup')}
                  className="px-4 py-2.5 bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
                >
                  Due Follow-Up ({dueFollowUpRows.length})
                </button>
              )}

              {viewMode === 'grid' && students.length > 0 && (
                <button
                  onClick={handleGenerateAllClasses}
                  disabled={actionLoading || allClassesBillablePlan.billable.length === 0}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
                >
                  {allClassesBillablePlan.billable.length === 0 && allClassesBillablePlan.unbilled.length === 0
                    ? 'All Classes Billed'
                    : 'Generate for All Classes'}
                </button>
              )}

              <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
                <label className="text-xs font-bold text-slate-600 uppercase">Month:</label>
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="text-xs font-semibold outline-none bg-transparent text-slate-800 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {notice && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[#006c4d] text-xs font-semibold">
              {notice}
            </div>
          )}

          {loading ? (
            <div className="py-20 text-center text-slate-400 font-medium">Loading fee records for {month}...</div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 gap-5">
                <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm">
                  <p className="text-xs font-bold text-slate-400 uppercase">Total Collected Revenue ({month})</p>
                  <p className="text-2xl font-bold text-[#006c4d] mt-1">PKR {totalCollected.toLocaleString()}</p>
                </div>
                <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm">
                  <p className="text-xs font-bold text-slate-400 uppercase">Total Pending Dues ({month})</p>
                  <p className="text-2xl font-bold text-rose-600 mt-1">PKR {totalDue.toLocaleString()}</p>
                </div>
              </div>

              {viewMode === 'grid' && (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {classGroups.length === 0 ? (
                    <div className="col-span-full bg-white border border-slate-200/90 rounded-3xl p-10 text-center text-slate-400">
                      <p className="text-sm font-medium">No classes or students found for this institute yet.</p>
                    </div>
                  ) : (
                    classGroups.map((group) => {
                      const { unbilled, billable } = getBillablePlan(group.students);
                      const unpaidCount = group.students.filter((s) => fees[s.id] && fees[s.id].status === 'due').length;
                      const groupCollected = group.students.reduce((sum, s) => {
                        const f = fees[s.id];
                        if (!f || f.status !== 'paid') return sum;
                        return sum + Number(f.amount ?? 0);
                      }, 0);

                      const isClassFullyBilled = group.students.length > 0 && unbilled.length === 0;

                      return (
                        <div
                          key={group.id}
                          className="bg-white border border-slate-200/90 rounded-3xl p-7 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-start justify-between mb-4">
                              <div>
                                <h3 className="text-2xl font-bold text-slate-900 tracking-tight">{group.name}</h3>
                                <p className="text-sm text-slate-500 mt-1">
                                  {group.section ? `Section ${group.section}` : ''}
                                  {group.section && group.shift ? ' • ' : ''}
                                  {group.shift || 'General Batch'}
                                </p>
                              </div>
                              <div
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
                                  unbilled.length > 0
                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                    : unpaidCount > 0
                                      ? 'bg-rose-50 text-rose-600 border border-rose-200'
                                      : 'bg-emerald-50 text-[#006c4d] border border-emerald-200'
                                }`}
                              >
                                {unbilled.length > 0
                                  ? `${unbilled.length} Not Billed`
                                  : unpaidCount > 0
                                    ? `${unpaidCount} Due`
                                    : 'All Paid ✓'}
                              </div>
                            </div>

                            <div className="space-y-3.5 my-5 pt-3 border-t border-slate-100 text-sm">
                              <div className="flex items-center justify-between text-slate-600">
                                <span className="text-slate-400 font-medium">Total Enrolled:</span>
                                <span className="font-bold text-slate-800">{group.students.length} Students</span>
                              </div>
                              <div className="flex items-center justify-between text-slate-600">
                                <span className="text-slate-400 font-medium">Collected:</span>
                                <span className="font-bold text-[#006c4d]">PKR {groupCollected.toLocaleString()}</span>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 pt-3">
                            <button
                              onClick={() => handleGenerateBatchFees(group)}
                              disabled={actionLoading || isClassFullyBilled || billable.length === 0}
                              className="py-3 px-3 bg-[#004b30] hover:bg-[#003823] text-white rounded-2xl text-xs font-bold transition-all shadow-sm cursor-pointer text-center disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isClassFullyBilled ? 'Billed ✓' : 'Generate Fee'}
                            </button>
                            <button
                              onClick={() => {
                                setActiveClassGroup(group);
                                setViewMode('detailing');
                              }}
                              className="py-3 px-3 border border-slate-200 hover:border-[#006c4d] text-slate-700 hover:text-[#006c4d] rounded-2xl text-xs font-bold transition-all cursor-pointer text-center"
                            >
                              View Status
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {viewMode === 'followup' && (
                <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-sm w-full space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-4">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">
                        Due Follow-Up List ({month})
                      </h2>
                      <p className="text-sm text-slate-500 mt-0.5">
                        {dueFollowUpRows.length} unpaid student(s) matching filter
                      </p>
                    </div>

                    <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                      <label className="text-xs font-bold text-slate-600 uppercase">Class:</label>
                      <select
                        value={followUpClassFilter}
                        onChange={(e) => setFollowUpClassFilter(e.target.value)}
                        className="text-xs font-semibold outline-none bg-transparent text-slate-800 cursor-pointer"
                      >
                        <option value="ALL">All Classes</option>
                        {followUpClassOptions.map((clsName) => (
                          <option key={clsName} value={clsName}>
                            {clsName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 max-h-[65vh] overflow-y-auto pr-2">
                    {dueFollowUpRows.length === 0 ? (
                      <p className="text-sm text-slate-400 py-12 text-center">
                        No unpaid due students for {month} under this filter.
                      </p>
                    ) : (
                      dueFollowUpRows.map(({ student, fee }) => {
                        const waPhone = toWaPhone(student.parent_phone);
                        const amount = Number(fee.amount ?? student.fee_amount ?? 0);
                        const count = Number(fee.reminder_count || 0);

                        return (
                          <div
                            key={fee.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between py-4 gap-4"
                          >
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-base font-bold text-slate-900">{student.full_name}</span>
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                                  {student.class_name || 'General / Unassigned'}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-600">
                                  PKR {amount.toLocaleString()}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 mt-1">
                                Phone: {student.parent_phone || 'Missing'} &middot; Last Reminded:{' '}
                                {formatShortDate(fee.last_reminded_at)} ({count}x)
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={() => handleSendWhatsApp(student)}
                                disabled={!waPhone}
                                title={!waPhone ? 'Valid parent phone required' : 'Send WhatsApp Reminder'}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-emerald-200 text-[#006c4d] bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold cursor-pointer"
                              >
                                <IconWhatsApp width={15} height={15} />
                                {count > 0 ? 'Reminded' : 'Remind'}
                              </button>

                              <button
                                onClick={() => toggleFeeStatus(student)}
                                className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                              >
                                Mark Paid ✓
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {announcementModal && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full p-6 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  Fees created for {announcementModal.createdCount} student(s). Send the announcement?
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Scope: {announcementModal.className} ({month}) &middot; Parents must also have saved the school number to receive broadcasts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAnnouncementModal(null)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                Skip
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                Announcement Message
              </label>
              <textarea
                rows={6}
                value={announcementModal.message}
                onChange={(e) =>
                  setAnnouncementModal((prev) => (prev ? { ...prev, message: e.target.value } : null))
                }
                className="w-full rounded-2xl border border-slate-200 p-3.5 text-xs text-slate-800 leading-relaxed focus:outline-none focus:border-[#004b30]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleDownloadClassVcf}
                className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Download Contacts (.vcf)
              </button>

              <button
                type="button"
                onClick={handleAnnouncementCopyMessage}
                className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                {announcementModal.copied ? 'Copied ✓' : 'Copy Message'}
              </button>

              <button
                type="button"
                onClick={handleAnnouncementOpenWhatsApp}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#004b30] hover:bg-[#003823] text-white text-xs font-bold cursor-pointer"
              >
                <IconWhatsApp width={15} height={15} />
                Open WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}