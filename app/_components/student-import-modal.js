'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase-client';

const SAMPLE_HEADERS = [
  'full_name',
  'class_name',
  'roll_number',
  'parent_name',
  'parent_phone',
  'fee_amount',
];

const SAMPLE_ROWS = [
  ['Ali Raza', 'Class 10', 'ADM-0101', 'Tariq Mahmood', '03001234567', '2500'],
  ['Ayesha Noor', 'IELTS Batch A', 'ADM-0102', 'Noor Ahmad', '03441535180', '8000'],
];

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits || /^0+$/.test(digits)) return '';
  let d = digits;
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '92' + d.slice(1);
  else if (d.length === 10 && d.startsWith('3')) d = '92' + d;
  return d.length >= 11 ? d : '';
}

function parseFee(raw) {
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  const cleaned = String(raw).replace(/pkr|rs\.|,|\s/gi, '');
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : NaN;
}

function parseCsvText(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  const input = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }

  if (rows.length < 2) return [];

  const headers = rows[0].map((h) =>
    h.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
  );

  const aliases = {
    name: 'full_name',
    student_name: 'full_name',
    full_name: 'full_name',
    class: 'class_name',
    class_name: 'class_name',
    roll: 'roll_number',
    roll_no: 'roll_number',
    roll_number: 'roll_number',
    parent: 'parent_name',
    parent_name: 'parent_name',
    phone: 'parent_phone',
    parent_phone: 'parent_phone',
    mobile: 'parent_phone',
    fee: 'fee_amount',
    fee_amount: 'fee_amount',
  };

  return rows.slice(1).map((cells, idx) => {
    const record = {};
    headers.forEach((h, colIdx) => {
      const key = aliases[h] || h;
      record[key] = cells[colIdx] ?? '';
    });

    const fullName = String(record.full_name || '').trim();
    const className = String(record.class_name || '').trim();
    const rollNumber = String(record.roll_number || '').trim();
    const parentName = String(record.parent_name || '').trim();
    const rawPhone = String(record.parent_phone || '').trim();
    const normalizedPhone = normalizePhone(rawPhone);
    const parsedFee = parseFee(record.fee_amount);

    const errors = [];
    const warnings = [];

    if (!fullName) errors.push('Missing name');
    if (Number.isNaN(parsedFee)) errors.push('Invalid fee');
    else if (parsedFee === null) warnings.push('No fee set');

    if (!rawPhone) warnings.push('No phone');
    else if (!normalizedPhone) warnings.push('Check phone');

    return {
      rowNumber: idx + 2,
      full_name: fullName,
      class_name: className,
      roll_number: rollNumber,
      parent_name: parentName,
      parent_phone: normalizedPhone || rawPhone,
      fee_amount: Number.isFinite(parsedFee) ? parsedFee : null,
      errors,
      warnings,
      isValid: errors.length === 0,
    };
  });
}

export default function StudentImportModal({
  isOpen,
  onClose,
  instituteId,
  existingClasses = [],
  onImported,
}) {
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState('');
  const [autoCreateClasses, setAutoCreateClasses] = useState(true);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');

  const [quotaInfo, setQuotaInfo] = useState({
    loading: false,
    status: 'trialing',
    planId: 'starter',
    maxStudents: 100,
    currentStudents: 0,
    isExpired: false,
  });

  const supabase = useMemo(() => createClient(), []);
  const validRows = useMemo(() => rows.filter((r) => r.isValid), [rows]);

  useEffect(() => {
    if (!isOpen || !instituteId) return;
    let active = true;

    async function loadQuota() {
      setQuotaInfo((prev) => ({ ...prev, loading: true }));

      const [subRes, studRes] = await Promise.all([
        supabase
          .from('subscriptions')
          .select('plan_id, status, current_period_end')
          .eq('institute_id', instituteId)
          .maybeSingle(),
        supabase
          .from('students')
          .select('id', { count: 'exact', head: true })
          .eq('institute_id', instituteId),
      ]);

      if (!active) return;

      const sub = subRes.data || null;
      const status = sub?.status || 'trialing';
      const planId = sub?.plan_id || 'starter';
      const periodEndMs = sub?.current_period_end
        ? new Date(sub.current_period_end).getTime()
        : null;
      const isExpired = periodEndMs !== null && periodEndMs <= Date.now();

      let maxStudents = status === 'trialing' ? 100 : 50;
      if (status !== 'trialing') {
        const { data: planRow } = await supabase
          .from('plans')
          .select('max_students')
          .eq('id', planId)
          .maybeSingle();
        if (typeof planRow?.max_students === 'number') {
          maxStudents = planRow.max_students;
        }
      }

      if (!active) return;

      setQuotaInfo({
        loading: false,
        status,
        planId,
        maxStudents,
        currentStudents: studRes.count ?? 0,
        isExpired,
      });
    }

    loadQuota();
    return () => {
      active = false;
    };
  }, [isOpen, instituteId, supabase]);

  const newClasses = useMemo(() => {
    if (!autoCreateClasses) return [];
    const existing = new Set(
      existingClasses.map((c) => c.name?.trim().toLowerCase()).filter(Boolean)
    );
    const seen = new Set();
    const out = [];
    for (const r of validRows) {
      const name = r.class_name?.trim();
      const k = name?.toLowerCase();
      if (name && !existing.has(k) && !seen.has(k)) {
        seen.add(k);
        out.push(name);
      }
    }
    return out;
  }, [validRows, existingClasses, autoCreateClasses]);

  const projectedStudents = quotaInfo.currentStudents + validRows.length;
  const hasStudentCap =
    typeof quotaInfo.maxStudents === 'number' && quotaInfo.maxStudents >= 0;
  const exceedsLimit = hasStudentCap && projectedStudents > quotaInfo.maxStudents;
  const remainingSlots = hasStudentCap
    ? Math.max(0, quotaInfo.maxStudents - quotaInfo.currentStudents)
    : null;

  if (!isOpen) return null;

  function downloadTemplate() {
    const csv = [SAMPLE_HEADERS.join(','), ...SAMPLE_ROWS.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'acadpk-students-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onFileChange(e) {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    const parsed = parseCsvText(text);
    if (parsed.length === 0) {
      setError('Could not read any student rows from this CSV.');
      setRows([]);
      return;
    }
    setRows(parsed);
  }

  async function handleImport() {
    if (!instituteId || validRows.length === 0 || exceedsLimit || quotaInfo.isExpired) return;
    setImporting(true);
    setError('');

    try {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth?.user?.id || null;

      if (autoCreateClasses && newClasses.length > 0) {
        const { error: clsErr } = await supabase
          .from('classes')
          .insert(newClasses.map((name) => ({ institute_id: instituteId, name })));
        if (clsErr) throw clsErr;
      }

      const payload = validRows.map((r) => ({
        institute_id: instituteId,
        user_id: userId,
        full_name: r.full_name,
        class_name: r.class_name || null,
        roll_number: r.roll_number || null,
        parent_name: r.parent_name || null,
        parent_phone: r.parent_phone || null,
        fee_amount: r.fee_amount,
      }));

      const { error: stErr } = await supabase.from('students').insert(payload);
      if (stErr) throw stErr;

      setRows([]);
      setFileName('');
      if (onImported) await onImported(payload.length);
      onClose();
    } catch (err) {
      setError(err.message || 'Import failed.');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Import Students (CSV)</h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={downloadTemplate}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Download Template
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {quotaInfo.isExpired && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              Your subscription period has ended. Account is read-only until renewed.
            </div>
          )}

          {!quotaInfo.loading && validRows.length > 0 && hasStudentCap && (
            <div
              className={`p-3.5 rounded-2xl border text-xs ${
                exceedsLimit
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              }`}
            >
              {exceedsLimit ? (
                <div className="font-semibold">
                  Cannot import {validRows.length} student(s): you currently have{' '}
                  <b>{quotaInfo.currentStudents}</b> of <b>{quotaInfo.maxStudents}</b>{' '}
                  {quotaInfo.status === 'trialing' ? 'free trial' : 'plan'} slots used (only{' '}
                  <b>{remainingSlots}</b> slot{remainingSlots === 1 ? '' : 's'} remaining).
                  Reduce CSV rows or upgrade your plan first.
                </div>
              ) : (
                <div className="font-semibold">
                  Ready to add <b>{validRows.length}</b> student(s) — projected total:{' '}
                  <b>{projectedStudents}</b> / <b>{quotaInfo.maxStudents}</b>{' '}
                  {quotaInfo.status === 'trialing' ? 'free trial' : 'plan'} student limit (
                  {remainingSlots - validRows.length} slot
                  {remainingSlots - validRows.length === 1 ? '' : 's'} left after import).
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-xs font-semibold text-slate-700">
              {fileName ? `File: ${fileName}` : 'Select a .csv file'}
            </span>
            <input type="file" accept=".csv,text/csv" onChange={onFileChange} className="text-xs" />
          </div>

          {rows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#006c4d]">{validRows.length} valid row(s)</span>
                {newClasses.length > 0 && (
                  <span className="font-bold text-amber-700">
                    New classes: {newClasses.join(', ')}
                  </span>
                )}
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoCreateClasses}
                    onChange={(e) => setAutoCreateClasses(e.target.checked)}
                  />
                  Auto-create missing classes
                </label>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-x-auto max-h-64">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Class</th>
                      <th className="py-2 px-3">Roll #</th>
                      <th className="py-2 px-3">Phone</th>
                      <th className="py-2 px-3">Fee</th>
                      <th className="py-2 px-3">Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <tr key={r.rowNumber}>
                        <td className="py-2 px-3 font-semibold">{r.full_name || '—'}</td>
                        <td className="py-2 px-3">{r.class_name || '—'}</td>
                        <td className="py-2 px-3">{r.roll_number || '—'}</td>
                        <td className="py-2 px-3 font-mono">{r.parent_phone || '—'}</td>
                        <td className="py-2 px-3">{r.fee_amount ?? '—'}</td>
                        <td className="py-2 px-3">
                          {r.errors.length > 0
                            ? r.errors.join(', ')
                            : r.warnings.length > 0
                              ? r.warnings.join(', ')
                              : 'OK'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={
              importing ||
              quotaInfo.loading ||
              validRows.length === 0 ||
              exceedsLimit ||
              quotaInfo.isExpired
            }
            onClick={handleImport}
            className="px-4 py-2 rounded-xl bg-[#004b30] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            {importing ? 'Importing...' : `Import ${validRows.length} Student(s)`}
          </button>
        </div>
      </div>
    </div>
  );
}