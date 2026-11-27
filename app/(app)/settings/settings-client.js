'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase-client';

const ACCOUNT_TYPES = [
  { value: 'Bank', label: 'Bank Account' },
  { value: 'EasyPaisa', label: 'EasyPaisa' },
  { value: 'JazzCash', label: 'JazzCash' },
  { value: 'SadaPay', label: 'SadaPay' },
  { value: 'NayaPay', label: 'NayaPay' },
  { value: 'Other', label: 'Other Account / Wallet' },
];

function createEmptyAccount(type = 'Bank') {
  return {
    id:
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    bank_name: '',
    account_title: '',
    account_number: '',
  };
}

function buildInitialAccounts({
  initialPaymentAccounts,
  initialBankName,
  initialAccountTitle,
  initialAccountNumber,
  initialMobileWallet,
}) {
  if (Array.isArray(initialPaymentAccounts) && initialPaymentAccounts.length > 0) {
    return initialPaymentAccounts.map((acc) => ({
      id: acc.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: acc.type || 'Bank',
      bank_name: acc.bank_name || '',
      account_title: acc.account_title || '',
      account_number: acc.account_number || '',
    }));
  }

  const migrated = [];
  if (initialBankName || initialAccountNumber) {
    migrated.push({
      id: 'legacy-bank',
      type: 'Bank',
      bank_name: initialBankName || '',
      account_title: initialAccountTitle || '',
      account_number: initialAccountNumber || '',
    });
  }
  if (initialMobileWallet) {
    migrated.push({
      id: 'legacy-wallet',
      type: 'EasyPaisa',
      bank_name: '',
      account_title: initialAccountTitle || '',
      account_number: initialMobileWallet || '',
    });
  }

  return migrated.length > 0 ? migrated : [createEmptyAccount('Bank')];
}

function IconTrash(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m2 0-1 13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconShield(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconBuilding(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 6h4M10 10h4M10 14h4M10 18h4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function SettingsClient({ 
  userEmail, 
  role, 
  academyId, 
  academyName: initialAcademyName, 
  instituteType,
  initialPhone,
  initialEmail,
  initialAddress,
  initialTagline,
  initialLogoUrl,
  initialStampUrl,
  initialBankName,
  initialAccountTitle,
  initialAccountNumber,
  initialMobileWallet,
  initialPaymentAccounts = []
}) {
  const router = useRouter();
  const supabase = createClient();

  const [academyName, setAcademyName] = useState(initialAcademyName);
  const [phone, setPhone] = useState(initialPhone);
  const [email, setEmail] = useState(initialEmail);
  const [address, setAddress] = useState(initialAddress);
  const [tagline, setTagline] = useState(initialTagline);

  // Multi-account Fee Payment Details (used on unpaid Fee Vouchers & WhatsApp reminders)
  const [paymentAccounts, setPaymentAccounts] = useState(() =>
    buildInitialAccounts({
      initialPaymentAccounts,
      initialBankName,
      initialAccountTitle,
      initialAccountNumber,
      initialMobileWallet,
    })
  );

  // Image states & live previews
  const [logoUrl, setLogoUrl] = useState(initialLogoUrl || '');
  const [logoFile, setLogoFile] = useState(null);
  const [stampUrl, setStampUrl] = useState(initialStampUrl || '');
  const [stampFile, setStampFile] = useState(null);

  // Generate live object URL previews when a new file is picked, otherwise show saved URL
  const logoPreview = logoFile ? URL.createObjectURL(logoFile) : logoUrl;
  const stampPreview = stampFile ? URL.createObjectURL(stampFile) : stampUrl;

  const [savingAcademy, setSavingAcademy] = useState(false);
  const [academySaved, setAcademySaved] = useState(false);
  const [academyError, setAcademyError] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  function addPaymentAccount() {
    setPaymentAccounts((prev) => [...prev, createEmptyAccount('EasyPaisa')]);
  }

  function updatePaymentAccount(id, field, value) {
    setPaymentAccounts((prev) =>
      prev.map((acc) => {
        if (acc.id !== id) return acc;
        const next = { ...acc, [field]: value };
        if (field === 'type' && value !== 'Bank') {
          next.bank_name = '';
        }
        return next;
      })
    );
  }

  function removePaymentAccount(id) {
    setPaymentAccounts((prev) => {
      const remaining = prev.filter((acc) => acc.id !== id);
      return remaining.length > 0 ? remaining : [createEmptyAccount('Bank')];
    });
  }

  async function uploadFileToStorage(file, prefix) {
    if (!file) return null;
    const fileExt = file.name.split('.').pop();
    const fileName = `${academyId}-${prefix}-${Date.now()}.${fileExt}`;
    const filePath = `${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('institute-branding')
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      throw new Error(`Failed to upload ${prefix}: ${uploadError.message}`);
    }

    const { data } = supabase.storage
      .from('institute-branding')
      .getPublicUrl(filePath);

    return data.publicUrl;
  }

  async function saveAcademyProfile(e) {
    e.preventDefault();
    setSavingAcademy(true);
    setAcademyError('');
    setAcademySaved(false);

    try {
      let uploadedLogoUrl = logoUrl;
      let uploadedStampUrl = stampUrl;

      if (logoFile) {
        uploadedLogoUrl = await uploadFileToStorage(logoFile, 'logo');
      }

      if (stampFile) {
        uploadedStampUrl = await uploadFileToStorage(stampFile, 'stamp');
      }

      const cleanedAccounts = paymentAccounts
        .map((acc) => ({
          id: acc.id,
          type: acc.type || 'Bank',
          bank_name: acc.type === 'Bank' ? (acc.bank_name || '').trim() : '',
          account_title: (acc.account_title || '').trim(),
          account_number: (acc.account_number || '').trim(),
        }))
        .filter((acc) => acc.bank_name || acc.account_title || acc.account_number);

      const firstBank = cleanedAccounts.find((acc) => acc.type === 'Bank');
      const firstWallet = cleanedAccounts.find((acc) => acc.type !== 'Bank');
      const primaryTitle =
        firstBank?.account_title ||
        firstWallet?.account_title ||
        cleanedAccounts[0]?.account_title ||
        '';

      const { error } = await supabase.from('institutes').update({
        name: academyName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        tagline: tagline.trim(),
        payment_accounts: cleanedAccounts,
        bank_name: firstBank?.bank_name || '',
        account_title: primaryTitle,
        account_number: firstBank?.account_number || '',
        mobile_wallet: firstWallet?.account_number || '',
        logo_url: uploadedLogoUrl,
        stamp_url: uploadedStampUrl,
        updated_at: new Date().toISOString()
      }).eq('id', academyId);

      if (error) throw error;

      setPaymentAccounts(cleanedAccounts.length > 0 ? cleanedAccounts : [createEmptyAccount('Bank')]);
      if (uploadedLogoUrl) setLogoUrl(uploadedLogoUrl);
      if (uploadedStampUrl) setStampUrl(uploadedStampUrl);
      setLogoFile(null);
      setStampFile(null);

      setSavingAcademy(false);
      setAcademySaved(true);
      setTimeout(() => {
        setAcademySaved(false);
        router.refresh();
      }, 1500);
    } catch (err) {
      setSavingAcademy(false);
      setAcademyError(err.message || 'Something went wrong saving your profile.');
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    setPasswordError('');
    setPasswordSaved(false);
    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }
    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);
    if (error) {
      setPasswordError(error.message);
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    setPasswordSaved(true);
    setTimeout(() => setPasswordSaved(false), 2500);
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await fetch('/api/account/delete', { method: 'POST' });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error || 'Something went wrong.');
      }
      await supabase.auth.signOut();
      router.push('/login');
    } catch (err) {
      setDeleting(false);
      setDeleteError(err.message);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full space-y-6 bg-background min-h-screen text-slate-900">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Portal Settings</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Manage your account credentials, institute details, official stamp, and data preferences.
        </p>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-[#006c4d] flex items-center justify-center">
            <IconShield width={20} height={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Account Credentials</h2>
            <p className="text-xs text-slate-500">Your active login profile and role assignment</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <p className="text-xs font-bold text-slate-400 uppercase">Email Address</p>
            <p className="text-sm font-semibold text-slate-800 mt-1">{userEmail}</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <p className="text-xs font-bold text-slate-400 uppercase">Institute Type</p>
            <p className="text-sm font-semibold text-[#006c4d] mt-1">{instituteType}</p>
          </div>
        </div>
      </div>

      <form onSubmit={saveAcademyProfile} className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-[#006c4d] flex items-center justify-center">
            <IconBuilding width={20} height={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Institute Profile & PDF Headers</h2>
            <p className="text-xs text-slate-500">Update official academy details, upload logo, and stamp with live preview</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Institute / Academy Name *</label>
            <input
              type="text"
              required
              value={academyName}
              onChange={(e) => setAcademyName(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#006c4d] bg-white shadow-2xs"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Institute Contact Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 0300-1234567"
                className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#006c4d] bg-white shadow-2xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Institute Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. info@academy.com"
                className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#006c4d] bg-white shadow-2xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Tagline / Slogan</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Excellence in Education"
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#006c4d] bg-white shadow-2xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Campus / Street Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. Main Market, Sector G-8, Islamabad"
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#006c4d] bg-white shadow-2xs"
            />
          </div>

          {/* Fee Payment & Banking Details (Multi-Account) */}
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Fee Payment & Banking Accounts</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Add as many banks or wallets as you need. Shown clearly as a payment reminder on unpaid vouchers and WhatsApp reminders.
                </p>
              </div>
              <button
                type="button"
                onClick={addPaymentAccount}
                className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-[#006c4d] font-bold text-xs rounded-xl transition-colors cursor-pointer shrink-0"
              >
                + Add Account
              </button>
            </div>

            <div className="space-y-3">
              {paymentAccounts.map((acc, index) => {
                const isBank = acc.type === 'Bank';
                return (
                  <div
                    key={acc.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Account #{index + 1}
                      </span>
                      {paymentAccounts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removePaymentAccount(acc.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                        >
                          <IconTrash width={14} height={14} />
                          Remove
                        </button>
                      )}
                    </div>

                    <div className={`grid gap-3 ${isBank ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Account Type</label>
                        <select
                          value={acc.type}
                          onChange={(e) => updatePaymentAccount(acc.id, 'type', e.target.value)}
                          className="w-full border border-slate-200 rounded-xl px-3.5 py-3 text-sm font-semibold outline-none focus:border-[#006c4d] bg-white shadow-2xs"
                        >
                          {ACCOUNT_TYPES.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {isBank && (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Bank Name</label>
                          <input
                            type="text"
                            value={acc.bank_name}
                            onChange={(e) => updatePaymentAccount(acc.id, 'bank_name', e.target.value)}
                            placeholder="e.g. Meezan Bank, HBL, Alfalah"
                            className="w-full border border-slate-200 rounded-xl px-3.5 py-3 text-sm font-semibold outline-none focus:border-[#006c4d] bg-white shadow-2xs"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Account Title</label>
                        <input
                          type="text"
                          value={acc.account_title}
                          onChange={(e) => updatePaymentAccount(acc.id, 'account_title', e.target.value)}
                          placeholder="e.g. AcadPK Institute"
                          className="w-full border border-slate-200 rounded-xl px-3.5 py-3 text-sm font-semibold outline-none focus:border-[#006c4d] bg-white shadow-2xs"
                        />
                      </div>

                      <div className={isBank ? 'sm:col-span-2' : ''}>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          {isBank ? 'Account Number / IBAN' : `${acc.type} Mobile / Account Number`}
                        </label>
                        <input
                          type="text"
                          value={acc.account_number}
                          onChange={(e) => updatePaymentAccount(acc.id, 'account_number', e.target.value)}
                          placeholder={isBank ? 'e.g. PK36MEZN0001234567890123' : 'e.g. 0300-1234567'}
                          className="w-full border border-slate-200 rounded-xl px-3.5 py-3 text-sm font-mono font-semibold outline-none focus:border-[#006c4d] bg-white shadow-2xs"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Logo & Stamp Image File Uploads with Live Previews */}
          <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
            
            {/* Logo Section */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 uppercase">Brand Logo Image (PNG / JPG)</label>
              <div className="flex items-center gap-4 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <div className="w-14 h-14 rounded-xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Logo preview" className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-[10px] text-slate-400 font-medium">No Logo</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-700 truncate">
                    {logoFile ? logoFile.name : (logoUrl ? 'Active Logo Loaded' : 'No file chosen')}
                  </p>
                  <input
                    type="file"
                    accept="image/png, image/jpeg, image/jpg"
                    onChange={(e) => setLogoFile(e.target.files[0])}
                    className="mt-1.5 w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-[#006c4d] hover:file:bg-emerald-100 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Stamp Section */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 uppercase">Official Stamp / Signature (PNG / JPG)</label>
              <div className="flex items-center gap-4 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <div className="w-14 h-14 rounded-xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
                  {stampPreview ? (
                    <img src={stampPreview} alt="Stamp preview" className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-[10px] text-slate-400 font-medium">No Stamp</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-700 truncate">
                    {stampFile ? stampFile.name : (stampUrl ? 'Active Stamp Loaded' : 'No file chosen')}
                  </p>
                  <input
                    type="file"
                    accept="image/png, image/jpeg, image/jpg"
                    onChange={(e) => setStampFile(e.target.files[0])}
                    className="mt-1.5 w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-[#006c4d] hover:file:bg-emerald-100 cursor-pointer"
                  />
                </div>
              </div>
            </div>

          </div>
        </div>

        {academyError && <p className="text-xs font-semibold text-rose-600">{academyError}</p>}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingAcademy}
            className="px-6 py-3 bg-[#004b30] hover:bg-[#003823] text-white font-bold text-xs rounded-xl disabled:opacity-50 transition-all shadow-sm cursor-pointer"
          >
            {savingAcademy ? 'Uploading & Saving…' : academySaved ? 'Saved Successfully!' : 'Save Institute Profile'}
          </button>
        </div>
      </form>

      <form onSubmit={changePassword} className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900">Security & Password</h2>
          <p className="text-xs text-slate-500 mt-0.5">Ensure your account is secure by using a strong password</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">New Password</label>
            <input
              type="password"
              placeholder="At least 6 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#006c4d] bg-white shadow-2xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Confirm New Password</label>
            <input
              type="password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#006c4d] bg-white shadow-2xs"
            />
          </div>
        </div>

        {passwordError && <p className="text-xs font-semibold text-rose-600">{passwordError}</p>}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingPassword}
            className="px-6 py-3 bg-[#004b30] hover:bg-[#003823] text-white font-bold text-xs rounded-xl disabled:opacity-50 transition-all shadow-sm cursor-pointer"
          >
            {savingPassword ? 'Updating…' : passwordSaved ? 'Password Updated!' : 'Update Password'}
          </button>
        </div>
      </form>

      <div id="danger" className="bg-white border border-rose-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-bold text-rose-600">Danger Zone</h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            This permanently deletes your entire institute, all student records, fee logs, and attendance history. This action is irreversible.
          </p>
        </div>

        <button
          onClick={() => setConfirmOpen(true)}
          className="inline-flex items-center gap-2 border border-rose-300 text-rose-600 hover:bg-rose-50 font-bold px-5 py-2.5 rounded-xl text-xs transition-all cursor-pointer"
        >
          <IconTrash width={16} height={16} />
          Delete Account / Institute
        </button>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 space-y-5">
            <div>
              <h3 className="text-xl font-bold text-slate-900">Are you absolutely sure?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Type <span className="font-mono font-bold text-rose-600">DELETE</span> below to confirm your decision.
              </p>
            </div>

            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-rose-500 bg-white"
              placeholder="Type DELETE here"
            />

            {deleteError && <p className="text-xs font-semibold text-rose-600">{deleteError}</p>}

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => {
                  setConfirmOpen(false);
                  setConfirmText('');
                  setDeleteError('');
                }}
                className="flex-1 px-5 py-3 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={confirmText !== 'DELETE' || deleting}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 rounded-xl text-xs disabled:opacity-40 transition-all shadow-sm cursor-pointer"
              >
                {deleting ? 'Deleting…' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}