'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { createClient } from '@/lib/supabase-client';
import StudentImportModal from '../../_components/student-import-modal';

const PAGE_SIZE = 10;

const emptyForm = {
  full_name: '',
  date_of_birth: '',
  guardian_name: '',
  guardian_occupation: '',
  parent_phone: '',
  address: '',
  admission_year: '',
  admission_class: '',
  class_name: '',
  fee_amount: '',
  fee_status: 'Paid',
};

const emptyClassForm = {
  name: '',
  teacher_name: '',
  section: '',
  shift: '',
  schedule_days: '',
  schedule_start: '',
  schedule_end: '',
  capacity: '',
};

const STATUS_STYLES = {
  Paid: 'bg-emerald-50 text-[#006c4d] border border-emerald-200',
  Pending: 'bg-rose-50 text-rose-600 border border-rose-200',
};

/* ---------------- Icons ---------------- */

function IconUsersStat(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c0-3 2.7-5 6-5s6 2 6 5" strokeLinecap="round" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M15.5 20c.2-2.3 1.6-4 3.7-4.3" strokeLinecap="round" />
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

function IconBook(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconSearch(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}

function IconPlus(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

function IconChevronRight(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconArrowLeft(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="m15 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconX(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
    </svg>
  );
}

function IconUserGroup(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <circle cx="9" cy="7" r="3" />
      <path d="M3 18v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1" strokeLinecap="round" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" />
      <path d="M21 18v-1a4 4 0 0 0-3-3.87" strokeLinecap="round" />
    </svg>
  );
}

function IconInstructor(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" strokeLinecap="round" />
    </svg>
  );
}

function IconClock(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconMoreVertical(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <circle cx="12" cy="5" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="12" cy="19" r="1.6" />
    </svg>
  );
}

function initials(name) {
  if (!name) return 'ST';
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
}

function monthStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
}

function formatPkr(amount) {
  const num = Number(amount || 0);
  return `Rs. ${num.toLocaleString('en-PK')}`;
}

/* ---------------- Main Component ---------------- */

export default function StudentsClient({ instituteId, instituteName }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Institute profile details for PDF/Print headers & stamps
  const [institute, setInstitute] = useState({
    name: instituteName,
    phone: '',
    email: '',
    address: '',
    tagline: '',
    logo_url: '',
    stamp_url: ''
  });

  // Modals & Drawer State
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [classModalMode, setClassModalMode] = useState('add');
  const [classEditingId, setClassEditingId] = useState(null);
  const [classForm, setClassForm] = useState(emptyClassForm);
  const [classSaving, setClassSaving] = useState(false);
  const [openClassMenuId, setOpenClassMenuId] = useState(null);

  // Transfer / Promote State
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferSourceClass, setTransferSourceClass] = useState('');
  const [targetClassName, setTargetClassName] = useState('');
  const [transferring, setTransferring] = useState(false);

  // Export Modal State
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportClassTarget, setExportClassTarget] = useState('all');
  const [exportFormat, setExportFormat] = useState('csv');
  const [exporting, setExporting] = useState(false);

  // Import Modal State
  const [importModalOpen, setImportModalOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [selectedClass, setSelectedClass] = useState(null);
  const [statusFilter, setStatusFilter] = useState(null);
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  // Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState('view');
  const [drawerStudent, setDrawerStudent] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const supabase = createClient();

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openAdd();
      router.replace('/students', { scroll: false });
    }
  }, [searchParams]);

  async function loadData() {
    setLoading(true);
    setError('');

    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const [
      instRes,
      { data: studentData, error: studentErr },
      { data: classData, error: classErr },
      { data: feesData, error: feesErr },
      { data: staffData, error: staffErr },
    ] = await Promise.all([
      supabase.from('institutes').select('*').eq('id', instituteId).maybeSingle(),
      supabase
        .from('students')
        .select('*')
        .eq('institute_id', instituteId)
        .order('full_name', { ascending: true }),
      supabase
        .from('classes')
        .select('*')
        .eq('institute_id', instituteId)
        .order('name', { ascending: true }),
      supabase
        .from('fees')
        .select('student_id, status')
        .eq('fee_month', currentMonth)
        .eq('academy_id', instituteId),
      supabase
        .from('staff')
        .select('id, full_name, role')
        .eq('institute_id', instituteId)
        .order('full_name', { ascending: true }),
    ]);

    setLoading(false);

    if (instRes.data) {
      setInstitute(instRes.data);
    }

    if (studentErr) {
      setError(studentErr.message);
      return;
    }

    if (!staffErr && staffData) {
      setStaffList(staffData);
    }

    const feeMap = {};
    if (!feesErr && feesData) {
      feesData.forEach((f) => {
        feeMap[f.student_id] = f.status;
      });
    }

    const mergedStudents = (studentData || []).map((s) => {
      const liveStatus = feeMap[s.id];
      let normalizedStatus = s.fee_status || 'Pending';
      if (liveStatus) {
        normalizedStatus = liveStatus.toLowerCase() === 'paid' ? 'Paid' : 'Pending';
      }
      return {
        ...s,
        fee_status: normalizedStatus,
      };
    });

    setStudents(mergedStudents);
    if (!classErr && classData) setClasses(classData);

    if (drawerStudent) {
      const updated = mergedStudents.find((s) => s.id === drawerStudent.id);
      if (updated) setDrawerStudent(updated);
    }
  }

  useEffect(() => {
    if (instituteId) {
      loadData();
    }
  }, [instituteId]);

  /* ---- Drawer Actions ---- */

  function openAdd(prefillClassName = '') {
    const defaultClass = prefillClassName || (classes.length > 0 ? classes[0].name : 'General');
    setForm({ ...emptyForm, class_name: defaultClass });
    setDrawerStudent(null);
    setDrawerMode('add');
    setDrawerOpen(true);
  }

  function openView(student) {
    setDrawerStudent(student);
    setDrawerMode('view');
    setDrawerOpen(true);
  }

  function openEdit(student) {
    setForm({
      full_name: student.full_name || '',
      date_of_birth: student.date_of_birth || '',
      guardian_name: student.guardian_name || student.parent_name || '',
      guardian_occupation: student.guardian_occupation || '',
      parent_phone: student.parent_phone || '',
      address: student.address || student.residential_address || '',
      admission_year: student.admission_year || '',
      admission_class: student.admission_class || '',
      class_name: student.class_name || 'General',
      fee_amount: student.fee_amount ?? '',
      fee_status: student.fee_status || 'Paid',
    });
    setDrawerStudent(student);
    setDrawerMode('edit');
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setTimeout(() => {
      setDrawerStudent(null);
      setDrawerMode('view');
    }, 200);
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (!form.full_name || !form.full_name.trim()) {
      alert('Please enter a valid student full name.');
      return;
    }
    if (!form.guardian_name || !form.guardian_name.trim()) {
      alert("Please enter Father's / Guardian's full name.");
      return;
    }

    setError('');
    setSaving(true);

    const { data: { user } } = await supabase.auth.getUser();

    let autoRollNumber = drawerStudent?.roll_number;
    if (drawerMode === 'add') {
      const nextNumber = students.length + 1;
      autoRollNumber = `ADM-${String(nextNumber).padStart(4, '0')}`;
    }

    const payload = {
      user_id: user?.id,
      institute_id: instituteId,
      full_name: form.full_name.trim(),
      date_of_birth: form.date_of_birth || null,
      guardian_name: form.guardian_name.trim(),
      guardian_occupation: form.guardian_occupation.trim() || null,
      parent_phone: form.parent_phone.trim() || null,
      residential_address: form.address.trim() || null,
      address: form.address.trim() || null,
      admission_year: form.admission_year.trim() || null,
      admission_class: form.admission_class.trim() || null,
      class_name: form.class_name.trim() || 'General',
      fee_amount: form.fee_amount === '' ? 0 : Number(form.fee_amount),
      fee_status: form.fee_status || 'Paid',
      roll_number: autoRollNumber,
    };

    let result;
    if (drawerMode === 'edit' && drawerStudent) {
      result = await supabase.from('students').update(payload).eq('id', drawerStudent.id);

      if (!result.error) {
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

        await supabase
          .from('fees')
          .update({ amount: payload.fee_amount })
          .eq('student_id', drawerStudent.id)
          .eq('fee_month', currentMonth);
      }
    } else {
      result = await supabase.from('students').insert([payload]);
    }

    setSaving(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    closeDrawer();
    loadData();
  }

  async function handleDelete(id) {
    if (!confirm('Permanently remove this student record?')) return;
    const { error: delError } = await supabase.from('students').delete().eq('id', id);
    if (delError) {
      setError(delError.message);
      return;
    }
    closeDrawer();
    loadData();
  }

  function openAddClassModal() {
    setClassModalMode('add');
    setClassEditingId(null);
    setClassForm(emptyClassForm);
    setClassModalOpen(true);
  }

  function openEditClassModal(c) {
    setOpenClassMenuId(null);
    setClassModalMode('edit');
    setClassEditingId(c.id);
    setClassForm({
      name: c.name || '',
      teacher_name: c.teacher_name || '',
      section: c.section || '',
      shift: c.shift || '',
      schedule_days: c.schedule_days || '',
      schedule_start: c.schedule_start || '',
      schedule_end: c.schedule_end || '',
      capacity: c.capacity ?? '',
    });
    setClassModalOpen(true);
  }

  function openTransferModal(className) {
    setOpenClassMenuId(null);
    setTransferSourceClass(className);
    setTargetClassName('');
    setTransferModalOpen(true);
  }

  async function handleTransferSubmit(e) {
    e.preventDefault();
    if (!targetClassName.trim() || !transferSourceClass) return;
    setTransferring(true);

    const { error: updateErr } = await supabase
      .from('students')
      .update({ class_name: targetClassName.trim() })
      .eq('institute_id', instituteId)
      .eq('class_name', transferSourceClass);

    setTransferring(false);

    if (updateErr) {
      setError(updateErr.message);
      return;
    }

    setTransferModalOpen(false);
    loadData();
  }

  async function handleDeleteClass(c) {
    setOpenClassMenuId(null);
    if (!confirm(`Delete class "${c.name}"?`)) return;
    const { error: delErr } = await supabase.from('classes').delete().eq('id', c.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    loadData();
  }

  async function handleClassSubmit(e) {
    e.preventDefault();
    if (!classForm.name.trim()) return;
    setClassSaving(true);

    const payload = {
      institute_id: instituteId,
      name: classForm.name.trim(),
      teacher_name: classForm.teacher_name.trim() || null,
      section: classForm.section.trim() || null,
      shift: classForm.shift || null,
      schedule_days: classForm.schedule_days.trim() || null,
      schedule_start: classForm.schedule_start || null,
      schedule_end: classForm.schedule_end || null,
      capacity: classForm.capacity ? Number(classForm.capacity) : null,
    };

    let result;
    if (classModalMode === 'edit' && classEditingId) {
      result = await supabase.from('classes').update(payload).eq('id', classEditingId);
    } else {
      result = await supabase.from('classes').insert([payload]);
    }

    setClassSaving(false);

    if (result.error) {
      setError(result.error.message);
      return;
    }

    setClassModalOpen(false);
    setClassForm(emptyClassForm);
    setClassEditingId(null);
    loadData();
  }

  async function handleExportClassReport() {
    setExporting(true);
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    let query = supabase
      .from('students')
      .select('*')
      .eq('institute_id', instituteId);

    if (exportClassTarget !== 'all') {
      query = query.eq('class_name', exportClassTarget);
    }

    const { data: reportStudents, error: repErr } = await query.order('full_name', { ascending: true });

    if (repErr || !reportStudents || reportStudents.length === 0) {
      alert('No student records found for the selected class/filter.');
      setExporting(false);
      return;
    }

    const { data: feesData } = await supabase
      .from('fees')
      .select('student_id, status, amount')
      .eq('fee_month', currentMonth)
      .eq('academy_id', instituteId);

    const feeMap = {};
    if (feesData) {
      feesData.forEach(f => {
        feeMap[f.student_id] = { status: f.status, amount: f.amount };
      });
    }

    const formattedData = reportStudents.map(s => {
      const liveFee = feeMap[s.id];
      const status = liveFee ? (liveFee.status === 'paid' ? 'Paid' : 'Pending') : (s.fee_status || 'Paid');
      const amount = liveFee?.amount ?? s.fee_amount ?? 5000;
      return {
        ...s,
        resolved_status: status,
        resolved_fee: amount
      };
    });

    if (exportFormat === 'print') {
      const printWindow = window.open('', '_blank');
      const rowsHtml = formattedData.map(s => `
        <tr>
          <td style="padding:8px; border:1px solid #ddd;">${s.roll_number || 'N/A'}</td>
          <td style="padding:8px; border:1px solid #ddd;"><strong>${s.full_name}</strong></td>
          <td style="padding:8px; border:1px solid #ddd;">${s.class_name || 'General'}</td>
          <td style="padding:8px; border:1px solid #ddd;">${s.guardian_name || 'N/A'} (${s.parent_phone || 'No Phone'})</td>
          <td style="padding:8px; border:1px solid #ddd;">Rs. ${s.resolved_fee}</td>
          <td style="padding:8px; border:1px solid #ddd; color: ${s.resolved_status === 'Paid' ? '#006c4d' : '#e11d48'}; font-weight:bold;">${s.resolved_status}</td>
        </tr>
      `).join('');

      const contactInfo = [
        institute.phone ? `Phone: ${institute.phone}` : '',
        institute.email ? `Email: ${institute.email}` : '',
        institute.address ? `Address: ${institute.address}` : ''
      ].filter(Boolean).join(' | ');

      const classFilterLabel = exportClassTarget === 'all' ? 'All Classes / Complete Roster' : exportClassTarget;

      printWindow.document.write(`
        <html>
          <head>
            <title>${institute.name} - Class Report</title>
            <style>
              body { font-family: sans-serif; padding: 25px; color: #333; }
              .pdf-header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #004b30; padding-bottom: 12px; margin-bottom: 20px; }
              .logo-title { display: flex; align-items: center; gap: 15px; }
              .pdf-logo { max-height: 55px; max-width: 55px; object-fit: contain; border-radius: 6px; }
              h2 { margin: 0; color: #004b30; font-size: 22px; }
              .tagline { font-style: italic; font-size: 11px; color: #555; margin: 2px 0; }
              .meta { font-size: 11px; color: #666; margin-top: 3px; }
              table { width: 100%; border-collapse: collapse; margin-top: 15px; font-size: 13px; }
              th { background: #004b30; color: white; padding: 10px; text-align: left; }
              .pdf-footer { margin-top: 40px; display: flex; justify-content: flex-end; align-items: center; }
              .stamp-img { max-height: 70px; object-fit: contain; }
            </style>
          </head>
          <body>
            <div class="pdf-header">
              <div class="logo-title">
                ${institute.logo_url ? `<img src="${institute.logo_url}" class="pdf-logo" />` : ''}
                <div>
                  <h2>${institute.name}</h2>
                  ${institute.tagline ? `<div class="tagline">${institute.tagline}</div>` : ''}
                  ${contactInfo ? `<div class="meta">${contactInfo}</div>` : ''}
                </div>
              </div>
              <div style="text-align: right; font-size: 11px; color: #666;">
                <strong>Class Filter:</strong> ${classFilterLabel}<br/>
                <strong>Date:</strong> ${new Date().toLocaleDateString()}
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>Roll #</th>
                  <th>Student Name</th>
                  <th>Current Class</th>
                  <th>Guardian & Contact</th>
                  <th>Fee (Rs.)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>

            ${institute.stamp_url ? `
              <div class="pdf-footer">
                <div style="text-align: center;">
                  <img src="${institute.stamp_url}" class="stamp-img" />
                  <div style="font-size: 10px; color: #666; margin-top: 2px; border-top: 1px solid #ccc; pt: 2px;">Authorized Stamp</div>
                </div>
              </div>
            ` : ''}

            <script>window.print();</script>
          </body>
        </html>
      `);
      printWindow.document.close();
    } else {
      const headers = ['Roll #,Full Name,Class Name,Guardian Name,Contact Phone,Residential Address,Monthly Fee,Fee Status\n'];
      const rows = formattedData.map(s =>
        `"${s.roll_number || 'N/A'}","${s.full_name}","${s.class_name || 'General'}","${s.guardian_name || 'N/A'}","${s.parent_phone || 'N/A'}","${s.address || s.residential_address || 'N/A'}","${s.resolved_fee}","${s.resolved_status}"`
      );

      const blob = new Blob([headers.concat(rows.join('\n')).join('')], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${institute.name.replace(/\s+/g, '_')}_${exportClassTarget === 'all' ? 'all_students' : exportClassTarget}_report.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    }

    setExporting(false);
    setExportModalOpen(false);
  }

  /* ---- Derived Metrics ---- */

  const totalStudents = students.length;
  const paidCount = students.filter((s) => s.fee_status === 'Paid').length;
  const unpaidCount = students.filter((s) => s.fee_status !== 'Paid').length;
  const newThisMonth = students.filter((s) => s.created_at >= monthStart()).length;
  const totalClasses = classes.length;

  const classGroups = useMemo(() => {
    const groups = classes.map((c) => {
      const list = students.filter((s) => s.class_name?.toLowerCase() === c.name?.toLowerCase());
      return {
        key: c.id,
        classRow: c,
        label: c.name,
        teacher: c.teacher_name,
        section: c.section,
        shift: c.shift,
        schedule: c.schedule_days,
        capacity: c.capacity,
        students: list,
      };
    });

    const unassigned = students.filter(
      (s) => !classes.some((c) => c.name?.toLowerCase() === s.class_name?.toLowerCase())
    );

    if (unassigned.length > 0) {
      groups.push({
        key: '__unassigned__',
        classRow: null,
        label: 'General / Unassigned',
        teacher: null,
        section: null,
        shift: null,
        schedule: null,
        capacity: null,
        students: unassigned,
      });
    }

    return groups;
  }, [classes, students]);

  const activeClassGroup = useMemo(
    () => (selectedClass ? classGroups.find((g) => g.key === selectedClass) || null : null),
    [classGroups, selectedClass]
  );

  const classFeeSummary = useMemo(() => {
    const list = activeClassGroup?.students || [];
    let paidAmount = 0;
    let unpaidAmount = 0;
    let paidStudentsCount = 0;
    let unpaidStudentsCount = 0;

    list.forEach((s) => {
      const amount = Number(s.fee_amount || 0);
      if (s.fee_status === 'Paid') {
        paidStudentsCount += 1;
        paidAmount += amount;
      } else {
        unpaidStudentsCount += 1;
        unpaidAmount += amount;
      }
    });

    return {
      paidAmount,
      unpaidAmount,
      paidStudentsCount,
      unpaidStudentsCount,
    };
  }, [activeClassGroup]);

  const isSearching = search.trim().length > 0;
  const mode = isSearching ? 'search' : statusFilter ? 'status' : selectedClass ? 'class' : 'grid';

  const currentList = useMemo(() => {
    let list = students;
    if (mode === 'class') {
      list = activeClassGroup ? activeClassGroup.students : list;
    }
    if (mode === 'status') {
      list = list.filter((s) => (statusFilter === 'Paid' ? s.fee_status === 'Paid' : s.fee_status !== 'Paid'));
    }
    if (mode === 'search') {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.full_name?.toLowerCase().includes(q) ||
          s.guardian_name?.toLowerCase().includes(q) ||
          s.parent_name?.toLowerCase().includes(q) ||
          s.parent_phone?.toLowerCase().includes(q) ||
          s.class_name?.toLowerCase().includes(q) ||
          s.roll_number?.toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) =>
      sortDir === 'asc' ? a.full_name.localeCompare(b.full_name) : b.full_name.localeCompare(a.full_name)
    );
  }, [students, mode, activeClassGroup, statusFilter, search, sortDir]);

  const totalPages = Math.max(1, Math.ceil(currentList.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = currentList.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, selectedClass, statusFilter, sortDir]);

  function exitFullScreenClass() {
    setSelectedClass(null);
    setStatusFilter(null);
    setSearch('');
  }

  return (
    <div
      className={
        mode === 'class'
          ? 'w-full min-h-[calc(100vh-76px)] md:min-h-[calc(100vh-76px-4rem)] lg:min-h-[calc(100vh-76px)] bg-[#f7f9fb] text-slate-900 flex flex-col'
          : 'p-4 sm:p-6 lg:p-8 max-w-container-max mx-auto w-full space-y-6 bg-background min-h-screen text-on-surface'
      }
    >
      {/* Full-Screen Class View (inside AppShell content area) */}
      {mode === 'class' ? (
        <div className="flex-1 flex flex-col w-full bg-white">
          <div className="p-4 sm:px-8 sm:py-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 sticky top-0 bg-white z-10">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={exitFullScreenClass}
                className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                title="Back to Classes"
              >
                <IconArrowLeft width={18} height={18} />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight truncate">
                    {activeClassGroup?.label || 'Class Directory'}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#006c4d] border border-emerald-200">
                    {currentList.length} {currentList.length === 1 ? 'Student' : 'Students'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {[
                    activeClassGroup?.section ? `Section ${activeClassGroup.section}` : null,
                    activeClassGroup?.shift || null,
                    activeClassGroup?.teacher ? `Teacher: ${activeClassGroup.teacher}` : null,
                    activeClassGroup?.schedule || null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || institute.name}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0 whitespace-nowrap"
              >
                Sort: {sortDir === 'asc' ? 'A–Z' : 'Z–A'}
              </button>
              <button
                type="button"
                onClick={() =>
                  openAdd(
                    activeClassGroup?.classRow?.name ||
                      (activeClassGroup?.key === '__unassigned__' ? 'General' : '')
                  )
                }
                className="inline-flex items-center gap-1.5 bg-[#004b30] hover:bg-[#003823] text-white font-semibold px-3.5 sm:px-4 py-2 rounded-xl text-xs transition-colors cursor-pointer shadow-2xs shrink-0 whitespace-nowrap"
              >
                <IconPlus width={15} height={15} />
                Add Student
              </button>
            </div>
          </div>

          {error && (
            <div className="mx-4 sm:mx-8 mt-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Class Paid & Unpaid Summary Cards */}
          <div className="px-4 sm:px-8 pt-4 pb-3 bg-[#f7f9fb] border-b border-slate-200/70">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div className="bg-white border border-emerald-200/80 rounded-2xl p-3.5 sm:p-5 shadow-2xs">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <p className="text-[10px] sm:text-xs font-semibold text-[#006c4d] uppercase tracking-wider">
                    Paid in Class
                  </p>
                  <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-emerald-50 text-[#006c4d] flex items-center justify-center shrink-0">
                    <IconCheckCircle width={16} height={16} />
                  </div>
                </div>
                <p className="text-base sm:text-2xl font-bold text-slate-900 truncate">
                  {formatPkr(classFeeSummary.paidAmount)}
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-1">
                  {classFeeSummary.paidStudentsCount}{' '}
                  {classFeeSummary.paidStudentsCount === 1 ? 'student' : 'students'} paid
                </p>
              </div>

              <div className="bg-white border border-rose-200/80 rounded-2xl p-3.5 sm:p-5 shadow-2xs">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <p className="text-[10px] sm:text-xs font-semibold text-rose-600 uppercase tracking-wider">
                    Unpaid in Class
                  </p>
                  <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                    <IconCalendarFlag width={16} height={16} />
                  </div>
                </div>
                <p className="text-base sm:text-2xl font-bold text-rose-600 truncate">
                  {formatPkr(classFeeSummary.unpaidAmount)}
                </p>
                <p className="text-[11px] sm:text-xs text-rose-500 font-medium mt-1">
                  {classFeeSummary.unpaidStudentsCount}{' '}
                  {classFeeSummary.unpaidStudentsCount === 1 ? 'student' : 'students'} pending
                </p>
              </div>
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-slate-400 p-10 text-center flex-1">Loading students...</p>
          ) : currentList.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <p className="text-sm font-semibold text-slate-600">No students in this class yet.</p>
              <p className="text-xs text-slate-400 mt-1">Click &ldquo;Add Student&rdquo; above to enroll a student here.</p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between">
              <div className="divide-y divide-slate-100">
                {paginated.map((s) => (
                  <div
                    key={s.id}
                    onClick={() => openView(s)}
                    className="flex items-center justify-between gap-3 px-4 sm:px-8 py-3.5 sm:py-4 hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-emerald-100 text-[#006c4d] flex items-center justify-center font-bold text-xs shrink-0">
                        {initials(s.full_name)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">{s.full_name}</p>
                        <p className="text-xs text-slate-400 truncate">
                          {s.roll_number ? `${s.roll_number} · ` : ''}Class: {s.class_name || 'General'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
                      <span className="text-xs text-slate-600 font-semibold">
                        {formatPkr(s.fee_amount)}
                      </span>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ${STATUS_STYLES[s.fee_status || 'Paid']}`}>
                        {s.fee_status || 'Paid'}
                      </span>
                      <IconChevronRight width={16} height={16} className="text-slate-300 hidden sm:block" />
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 sm:px-8 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/50">
                <p className="text-xs text-slate-500">
                  Showing{' '}
                  <span className="font-semibold text-slate-800">
                    {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, currentList.length)}
                  </span>{' '}
                  of <span className="font-semibold text-slate-800">{currentList.length}</span> students
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Previous
                  </button>

                  <span className="text-xs font-semibold text-slate-600 px-2">
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Page Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">Students</h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Manage enrollments, statuses, and profiles &middot; <span className="text-[#006c4d] font-semibold">{institute.name}</span>
              </p>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-2.5 shrink-0">
              <button
                onClick={() => setImportModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 bg-white border border-slate-200 hover:border-[#006c4d] text-slate-700 hover:text-[#006c4d] font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm transition-all cursor-pointer shadow-2xs shrink-0 whitespace-nowrap"
              >
                Import CSV
              </button>
              <button
                onClick={() => setExportModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 bg-white border border-slate-200 hover:border-[#006c4d] text-slate-700 hover:text-[#006c4d] font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm transition-all cursor-pointer shadow-2xs shrink-0 whitespace-nowrap"
              >
                Export
              </button>
              <button
                onClick={openAddClassModal}
                className="inline-flex items-center justify-center gap-1.5 bg-white border border-slate-200 hover:border-[#006c4d] text-slate-700 hover:text-[#006c4d] font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm transition-all cursor-pointer shadow-2xs shrink-0 whitespace-nowrap"
              >
                <IconPlus width={16} height={16} />
                Add Class
              </button>
              <button
                onClick={() => openAdd()}
                className="inline-flex items-center justify-center gap-1.5 bg-[#004b30] hover:bg-[#003823] active:scale-95 text-white font-semibold px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm transition-all cursor-pointer shadow-sm shrink-0 whitespace-nowrap"
              >
                <IconPlus width={16} height={16} />
                Add Student
              </button>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Bento Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <button
              onClick={() => {
                setStatusFilter(null);
                setSelectedClass(null);
                setSearch('');
              }}
              className={`text-left bg-white border rounded-2xl p-4 sm:p-5 shadow-xs transition-all hover:shadow-md cursor-pointer ${
                mode === 'grid' ? 'border-[#006c4d] ring-2 ring-[#006c4d]/20' : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-center justify-between mb-2 sm:mb-3">
                <p className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Students</p>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 text-[#006c4d] flex items-center justify-center">
                  <IconUsersStat width={18} height={18} />
                </div>
              </div>
              <p className="text-xl sm:text-3xl font-bold text-slate-900">{totalStudents}</p>
              <p className="text-[10px] sm:text-xs mt-1.5 text-emerald-600 font-medium">
                {newThisMonth > 0 ? `+${newThisMonth} new this month` : 'All loaded'}
              </p>
            </button>

            <button
              onClick={() => {
                setSelectedClass(null);
                setSearch('');
                setStatusFilter((f) => (f === 'Paid' ? null : 'Paid'));
              }}
              className={`text-left bg-white border rounded-2xl p-4 sm:p-5 shadow-xs transition-all hover:shadow-md cursor-pointer ${
                statusFilter === 'Paid' ? 'border-[#006c4d] ring-2 ring-[#006c4d]/20' : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-center justify-between mb-2 sm:mb-3">
                <p className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">Fees Paid</p>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 text-[#006c4d] flex items-center justify-center">
                  <IconCheckCircle width={18} height={18} />
                </div>
              </div>
              <p className="text-xl sm:text-3xl font-bold text-slate-900">{paidCount}</p>
              <p className="text-[10px] sm:text-xs mt-1.5 text-slate-400">Clear accounts</p>
            </button>

            <button
              onClick={() => {
                setSelectedClass(null);
                setSearch('');
                setStatusFilter((f) => (f === 'Pending' ? null : 'Pending'));
              }}
              className={`text-left bg-white border rounded-2xl p-4 sm:p-5 shadow-xs transition-all hover:shadow-md cursor-pointer ${
                statusFilter === 'Pending' ? 'border-rose-400 ring-2 ring-rose-200' : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-center justify-between mb-2 sm:mb-3">
                <p className="text-[10px] sm:text-xs font-semibold text-rose-500 uppercase tracking-wider">Unpaid</p>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <IconCalendarFlag width={18} height={18} />
                </div>
              </div>
              <p className="text-xl sm:text-3xl font-bold text-rose-600">{unpaidCount}</p>
              <p className="text-[10px] sm:text-xs mt-1.5 text-rose-500 font-medium">Follow-up needed</p>
            </button>

            <button
              onClick={() => {
                setStatusFilter(null);
                setSelectedClass(null);
                setSearch('');
              }}
              className="text-left bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs transition-all hover:shadow-md cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2 sm:mb-3">
                <p className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Classes</p>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <IconBook width={18} height={18} />
                </div>
              </div>
              <p className="text-xl sm:text-3xl font-bold text-slate-900">{totalClasses}</p>
              <p className="text-[10px] sm:text-xs mt-1.5 text-slate-400">Active batches</p>
            </button>
          </div>

          {/* Global Search Bar */}
          <div className="relative max-w-md">
            <IconSearch width={16} height={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search students by name, guardian, roll #, phone, or class..."
              className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm bg-white outline-none focus:border-[#006c4d] focus:ring-2 focus:ring-[#006c4d]/20 transition-all"
            />
          </div>

          {/* Grid View: Classes Overview */}
          {mode === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
              {classGroups.map((g) => {
                const c = g.classRow;
                const isFull = c?.capacity && g.students.length >= c.capacity;
                const pendingCount = g.students.filter((s) => s.fee_status !== 'Paid').length;
                const allPaid = g.students.length > 0 && pendingCount === 0;

                return (
                  <div
                    key={g.key}
                    className="bg-white border border-slate-200/80 rounded-3xl p-4 sm:p-6 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between relative overflow-hidden"
                  >
                    <div>
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="text-base sm:text-xl font-bold text-slate-900 tracking-tight">{g.label}</h3>
                          <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5">
                            {g.section ? `Section ${g.section}` : ''}
                            {g.section && g.shift ? ' • ' : ''}
                            {g.shift || ''}
                            {!g.section && !g.shift ? 'General Batch' : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 sm:gap-2">
                          {allPaid ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-semibold bg-emerald-50 text-[#006c4d] border border-emerald-200/80">
                              Paid ✓
                            </span>
                          ) : pendingCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-200/80">
                              {pendingCount} Pending
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-semibold bg-slate-50 text-slate-600 border border-slate-200">
                              Empty
                            </span>
                          )}

                          {c && (
                            <div className="relative">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenClassMenuId(openClassMenuId === c.id ? null : c.id);
                                }}
                                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                              >
                                <IconMoreVertical width={14} height={14} />
                              </button>

                              {openClassMenuId === c.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-0 mt-1 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1"
                                >
                                  <button
                                    onClick={() => openEditClassModal(c)}
                                    className="w-full text-left px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                  >
                                    Edit Class
                                  </button>
                                  <button
                                    onClick={() => openTransferModal(c.name)}
                                    className="w-full text-left px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                                  >
                                    Transfer / Promote Students
                                  </button>
                                  <button
                                    onClick={() => handleDeleteClass(c)}
                                    className="w-full text-left px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                  >
                                    Delete Class
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2.5 sm:space-y-3.5 my-3 sm:my-4 pt-2 border-t border-slate-100 text-[11px] sm:text-xs">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                            <IconUserGroup width={14} height={14} />
                          </div>
                          <div>
                            <p className="text-slate-400 text-[9px] sm:text-[10px] uppercase font-semibold">Students</p>
                            <p className="font-semibold text-slate-800">
                              {g.students.length} Enrolled{' '}
                              {isFull && <span className="text-rose-500 font-normal hidden sm:inline">(Capacity Reached)</span>}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                            <IconInstructor width={14} height={14} />
                          </div>
                          <div>
                            <p className="text-slate-400 text-[9px] sm:text-[10px] uppercase font-semibold">Teacher</p>
                            <p className="font-semibold text-slate-800 truncate max-w-[180px] sm:max-w-none">{g.teacher || 'Not Assigned'}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                            <IconClock width={14} height={14} />
                          </div>
                          <div>
                            <p className="text-slate-400 text-[9px] sm:text-[10px] uppercase font-semibold">Schedule</p>
                            <p className="font-semibold text-slate-800 truncate max-w-[180px] sm:max-w-none">{g.schedule || 'Flexible'}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:gap-3 pt-2">
                      {c ? (
                        <button
                          onClick={() => openEditClassModal(c)}
                          className="w-full py-2 sm:py-2.5 bg-[#004b30] hover:bg-[#003823] active:scale-[0.98] text-white rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer shadow-2xs text-center truncate px-1"
                        >
                          Edit
                        </button>
                      ) : (
                        <div />
                      )}

                      <button
                        onClick={() => setSelectedClass(g.key)}
                        className={`w-full py-2 sm:py-2.5 border border-slate-200 hover:border-[#006c4d] rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-bold text-slate-700 hover:text-[#006c4d] hover:bg-emerald-50/20 transition-all cursor-pointer shadow-2xs text-center ${!c ? 'col-span-2' : ''}`}
                      >
                        View
                      </button>
                    </div>
                  </div>
                );
              })}

              <button
                onClick={openAddClassModal}
                className="flex flex-col items-center justify-center gap-2.5 sm:gap-3 border-2 border-dashed border-slate-200 rounded-3xl p-4 sm:p-6 text-slate-400 hover:border-[#006c4d] hover:text-[#006c4d] hover:bg-emerald-50/10 transition-all cursor-pointer min-h-[180px] sm:min-h-[220px] group"
              >
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-dashed border-current flex items-center justify-center group-hover:scale-110 transition-transform">
                  <IconPlus width={18} height={18} />
                </div>
                <span className="text-xs sm:text-sm font-bold">Add New Class</span>
              </button>
            </div>
          )}

          {/* List View for Search & Status Filters */}
          {mode !== 'grid' && (
            <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setSelectedClass(null);
                      setStatusFilter(null);
                      setSearch('');
                    }}
                    className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    <IconArrowLeft width={18} height={18} />
                  </button>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900">
                      {mode === 'search' ? 'Search Results' : `${statusFilter} Students`}
                    </h2>
                    {!loading && (
                      <p className="text-xs text-slate-400">
                        {currentList.length} {currentList.length === 1 ? 'student' : 'students'}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Sort: {sortDir === 'asc' ? 'A–Z' : 'Z–A'}
                </button>
              </div>

              {loading ? (
                <p className="text-xs text-slate-400 p-8 text-center">Loading students...</p>
              ) : currentList.length === 0 ? (
                <p className="text-xs text-slate-400 p-8 text-center">No students found.</p>
              ) : (
                <>
                  <div className="divide-y divide-slate-100">
                    {paginated.map((s) => (
                      <div
                        key={s.id}
                        onClick={() => openView(s)}
                        className="flex items-center justify-between p-4 hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-emerald-100 text-[#006c4d] flex items-center justify-center font-bold text-xs shrink-0">
                            {initials(s.full_name)}
                          </div>
                          <div className="truncate">
                            <p className="text-sm font-semibold text-slate-800 truncate">{s.full_name}</p>
                            <p className="text-xs text-slate-400 truncate">
                              {s.roll_number ? `${s.roll_number} · ` : ''}Class: {s.class_name || 'General'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <span className="text-xs text-slate-500 font-medium hidden sm:block">
                            {formatPkr(s.fee_amount)}
                          </span>
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ${STATUS_STYLES[s.fee_status || 'Paid']}`}>
                            {s.fee_status || 'Paid'}
                          </span>
                          <IconChevronRight width={16} height={16} className="text-slate-300" />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/50">
                    <p className="text-xs text-slate-500">
                      Showing{' '}
                      <span className="font-semibold text-slate-800">
                        {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, currentList.length)}
                      </span>{' '}
                      of <span className="font-semibold text-slate-800">{currentList.length}</span> students
                    </p>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={currentPage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        Previous
                      </button>

                      <span className="text-xs font-semibold text-slate-600 px-2">
                        Page {currentPage} of {totalPages}
                      </span>

                      <button
                        type="button"
                        disabled={currentPage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* CSV Import Modal */}
      <StudentImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        instituteId={instituteId}
        existingClasses={classes}
        onImported={loadData}
      />

      {/* Transfer / Promote Modal */}
      {transferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 w-full max-w-md p-6 sm:p-8 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Transfer / Promote Class</h3>
                <p className="text-xs text-slate-400">Move all students from &ldquo;{transferSourceClass}&rdquo; to another batch</p>
              </div>
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <IconX width={20} height={20} />
              </button>
            </div>

            <form onSubmit={handleTransferSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Destination Class / Batch Name *
                </label>
                <select
                  required
                  value={targetClassName}
                  onChange={(e) => setTargetClassName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] focus:ring-2 focus:ring-[#006c4d]/20 transition-all bg-white"
                >
                  <option value="">Select Target Class...</option>
                  {classes
                    .filter((c) => c.name !== transferSourceClass)
                    .map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name} {c.section ? `(${c.section})` : ''}
                      </option>
                    ))}
                </select>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl text-slate-600 font-semibold text-xs hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={transferring}
                  className="px-6 py-2.5 rounded-xl bg-[#004b30] text-white font-semibold text-xs hover:bg-[#003823] active:scale-[0.98] transition-all shadow-sm cursor-pointer"
                >
                  {transferring ? 'Transferring...' : 'Confirm Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Class Export Modal */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 w-full max-w-md p-6 sm:p-8 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Export Class Report</h3>
                <p className="text-xs text-slate-400">Select a specific class and download details</p>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <IconX width={20} height={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Class / Batch *
                </label>
                <select
                  value={exportClassTarget}
                  onChange={(e) => setExportClassTarget(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] bg-white cursor-pointer"
                >
                  <option value="all">All Classes (Complete Institute Roster)</option>
                  <option value="General">General / Unassigned</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name} {c.section ? `(${c.section})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Output Format</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setExportFormat('csv')}
                    className={`py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      exportFormat === 'csv'
                        ? 'border-[#006c4d] bg-emerald-50 text-[#006c4d]'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    CSV Spreadsheet (.csv)
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat('print')}
                    className={`py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      exportFormat === 'print'
                        ? 'border-[#006c4d] bg-emerald-50 text-[#006c4d]'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Print / PDF Document
                  </button>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setExportModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl text-slate-600 font-semibold text-xs hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleExportClassReport}
                  disabled={exporting}
                  className="px-6 py-2.5 rounded-xl bg-[#004b30] text-white font-semibold text-xs hover:bg-[#003823] active:scale-[0.98] transition-all shadow-sm cursor-pointer"
                >
                  {exporting ? 'Generating...' : 'Download Report'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Student Drawer Popup */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeDrawer}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className="fixed top-0 right-0 h-full w-full max-w-lg bg-white shadow-2xl z-50 overflow-y-auto p-6"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
                <h3 className="font-bold text-lg text-slate-900">
                  {drawerMode === 'add' ? 'Add Student Admission' : drawerMode === 'edit' ? 'Edit Student Details' : 'Student Profile'}
                </h3>
                <button onClick={closeDrawer} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                  <IconX width={20} height={20} />
                </button>
              </div>

              {drawerMode === 'view' && drawerStudent && (
                <div className="space-y-6">
                  <div className="text-center">
                    <div className="w-20 h-20 rounded-full bg-emerald-100 text-[#006c4d] flex items-center justify-center font-bold text-2xl mx-auto mb-3 shadow-xs">
                      {initials(drawerStudent.full_name)}
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 tracking-tight">{drawerStudent.full_name}</h2>
                    <p className="text-sm font-medium text-slate-500 mt-1">Roll #: {drawerStudent.roll_number || 'N/A'}</p>
                  </div>

                  <div className="bg-slate-50 p-5 rounded-2xl space-y-3.5 text-xs sm:text-sm border border-slate-100">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 font-medium">Current Class:</span>
                      <span className="font-bold text-slate-900">{drawerStudent.class_name || 'General'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 font-medium">Date of Birth:</span>
                      <span className="font-bold text-slate-900">{drawerStudent.date_of_birth || '—'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 font-medium">Guardian Name:</span>
                      <span className="font-bold text-slate-900">{drawerStudent.guardian_name || drawerStudent.parent_name || '—'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 font-medium">Guardian Occupation:</span>
                      <span className="font-bold text-slate-900">{drawerStudent.guardian_occupation || '—'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 font-medium">Contact Phone:</span>
                      <span className="font-bold text-slate-900">{drawerStudent.parent_phone || '—'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 font-medium">Residential Address:</span>
                      <span className="font-bold text-slate-900 text-right max-w-[200px] truncate">{drawerStudent.address || drawerStudent.residential_address || '—'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 font-medium">Admission Year:</span>
                      <span className="font-bold text-slate-900">{drawerStudent.admission_year || '—'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 font-medium">Class at Admission:</span>
                      <span className="font-bold text-slate-900">{drawerStudent.admission_class || '—'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 font-medium">Monthly Fee:</span>
                      <span className="font-bold text-[#006c4d] text-base">{formatPkr(drawerStudent.fee_amount)}</span>
                    </div>

                    <div className="flex justify-between items-center pt-2.5 border-t border-slate-200/60">
                      <span className="text-slate-500 font-medium">Fee Status:</span>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${STATUS_STYLES[drawerStudent.fee_status || 'Paid']}`}>
                        {drawerStudent.fee_status || 'Paid'}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => openEdit(drawerStudent)}
                      className="flex-1 bg-[#004b30] text-white py-3 rounded-xl font-bold text-sm hover:bg-[#003823] cursor-pointer shadow-sm transition-colors text-center"
                    >
                      Edit Profile
                    </button>
                    <button
                      onClick={() => handleDelete(drawerStudent.id)}
                      className="px-5 py-3 text-rose-600 border border-rose-200 rounded-xl font-bold text-sm hover:bg-rose-50 cursor-pointer transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}

              {(drawerMode === 'add' || drawerMode === 'edit') && (
                <form onSubmit={handleSubmit} className="space-y-4 pb-8">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">1. Student&apos;s Full Name *</label>
                    <input
                      type="text"
                      required
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      placeholder="e.g. Muhammad Ali"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">2. Date of Birth</label>
                      <input
                        type="date"
                        value={form.date_of_birth}
                        onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">6. Year of Admission</label>
                      <input
                        type="text"
                        value={form.admission_year}
                        onChange={(e) => setForm({ ...form, admission_year: e.target.value })}
                        placeholder="e.g. 2026"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">3. Father&apos;s / Guardian Full Name *</label>
                      <input
                        type="text"
                        required
                        value={form.guardian_name}
                        onChange={(e) => setForm({ ...form, guardian_name: e.target.value })}
                        placeholder="e.g. Tariq Mahmood"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">4. Guardian Occupation</label>
                      <input
                        type="text"
                        value={form.guardian_occupation}
                        onChange={(e) => setForm({ ...form, guardian_occupation: e.target.value })}
                        placeholder="e.g. Engineer"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Parent Contact Phone</label>
                      <input
                        type="tel"
                        value={form.parent_phone}
                        onChange={(e) => setForm({ ...form, parent_phone: e.target.value })}
                        placeholder="e.g. 0300-1234567"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">5. Residential Address</label>
                      <input
                        type="text"
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        placeholder="e.g. House 12, Street 4, Islamabad"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">7. Class at Admission</label>
                      <input
                        type="text"
                        value={form.admission_class}
                        onChange={(e) => setForm({ ...form, admission_class: e.target.value })}
                        placeholder="e.g. 9th Grade"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">8. Current Class *</label>
                      <select
                        value={form.class_name}
                        onChange={(e) => setForm({ ...form, class_name: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] bg-white cursor-pointer"
                      >
                        <option value="General">General / Unassigned</option>
                        {classes.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name} {c.section ? `(${c.section})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Monthly Fee Amount (Rs.)</label>
                      <input
                        type="number"
                        value={form.fee_amount}
                        onChange={(e) => setForm({ ...form, fee_amount: e.target.value })}
                        placeholder="e.g. 5000"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Status</label>
                      <select
                        value={form.fee_status}
                        onChange={(e) => setForm({ ...form, fee_status: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] bg-white cursor-pointer"
                      >
                        <option value="Paid">Paid</option>
                        <option value="Pending">Pending</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-4 flex gap-3 sticky bottom-0 bg-white py-2 border-t border-slate-100">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex-1 bg-[#004b30] text-white py-2.5 rounded-xl font-semibold text-xs hover:bg-[#003823] cursor-pointer"
                    >
                      {saving ? 'Saving...' : drawerMode === 'edit' ? 'Save Changes' : 'Save Student'}
                    </button>
                    <button
                      type="button"
                      onClick={closeDrawer}
                      className="px-4 py-2.5 border border-slate-200 text-slate-600 rounded-xl font-semibold text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Class Modal */}
      {classModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 w-full max-w-md p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {classModalMode === 'edit' ? 'Edit Class / Batch' : 'Add New Class / Batch'}
                </h3>
                <p className="text-xs text-slate-400">Configure class details and optional academy timings</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setClassModalOpen(false);
                  setClassForm(emptyClassForm);
                  setClassEditingId(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <IconX width={20} height={20} />
              </button>
            </div>

            <form onSubmit={handleClassSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Class / Batch Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Class 10-A or Physics Evening Batch"
                  value={classForm.name}
                  onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] focus:ring-2 focus:ring-[#006c4d]/20 transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Section <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. A"
                    value={classForm.section}
                    onChange={(e) => setClassForm({ ...classForm, section: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] focus:ring-2 focus:ring-[#006c4d]/20 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Shift <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <select
                    value={classForm.shift}
                    onChange={(e) => setClassForm({ ...classForm, shift: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] focus:ring-2 focus:ring-[#006c4d]/20 transition-all bg-white"
                  >
                    <option value="">None / Regular</option>
                    <option value="Morning Shift">Morning Shift</option>
                    <option value="Afternoon Shift">Afternoon Shift</option>
                    <option value="Evening Shift">Evening Shift</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Class Teacher / Instructor <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <select
                  value={classForm.teacher_name}
                  onChange={(e) => setClassForm({ ...classForm, teacher_name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] focus:ring-2 focus:ring-[#006c4d]/20 transition-all bg-white cursor-pointer"
                >
                  <option value="">Select Staff Member...</option>
                  {staffList.map((st) => (
                    <option key={st.id} value={st.full_name}>
                      {st.full_name} {st.role ? `(${st.role})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Schedule Days <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mon - Fri or Sat, Sun"
                  value={classForm.schedule_days}
                  onChange={(e) => setClassForm({ ...classForm, schedule_days: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] focus:ring-2 focus:ring-[#006c4d]/20 transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Start Time <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="time"
                    value={classForm.schedule_start}
                    onChange={(e) => setClassForm({ ...classForm, schedule_start: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] focus:ring-2 focus:ring-[#006c4d]/20 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    End Time <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="time"
                    value={classForm.schedule_end}
                    onChange={(e) => setClassForm({ ...classForm, schedule_end: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] focus:ring-2 focus:ring-[#006c4d]/20 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Max Student Capacity <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 40"
                  value={classForm.capacity}
                  onChange={(e) => setClassForm({ ...classForm, capacity: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#006c4d] focus:ring-2 focus:ring-[#006c4d]/20 transition-all"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setClassModalOpen(false);
                    setClassForm(emptyClassForm);
                    setClassEditingId(null);
                  }}
                  className="px-5 py-2.5 rounded-xl text-slate-600 font-semibold text-xs hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={classSaving}
                  className="px-6 py-2.5 rounded-xl bg-[#004b30] text-white font-semibold text-xs hover:bg-[#003823] active:scale-[0.98] transition-all shadow-sm cursor-pointer"
                >
                  {classSaving ? 'Saving...' : classModalMode === 'edit' ? 'Save Changes' : 'Create Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}