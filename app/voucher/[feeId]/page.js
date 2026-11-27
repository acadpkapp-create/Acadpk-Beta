import { createClient } from '@/lib/supabase-server';
import { notFound } from 'next/navigation';
import PrintVoucherButton from './print-button';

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

function getAccountHeading(acc) {
  if (acc.type === 'Bank') {
    return acc.bank_name ? `${acc.bank_name} (Bank)` : 'Bank Account';
  }
  return acc.bank_name ? `${acc.type} — ${acc.bank_name}` : acc.type;
}

export default async function PublicVoucherPage({ params }) {
  const { feeId } = await params;
  const supabase = await createClient();

  if (!feeId) {
    notFound();
  }

  const { data: payload, error } = await supabase
    .rpc('get_public_voucher', { p_fee_id: feeId });

  if (error || !payload || !payload.fee || !payload.student) {
    notFound();
  }

  const fee = payload.fee;
  const student = payload.student;
  const institute = payload.institute || {
    name: 'AcadPK Portal',
    tagline: '',
    phone: '',
    email: '',
    address: '',
    logo_url: '',
    stamp_url: '',
    bank_name: '',
    account_title: '',
    account_number: '',
    mobile_wallet: '',
    payment_accounts: [],
  };

  const isPaid = fee.status === 'paid';
  const amount = fee.amount ?? student.fee_amount ?? 5000;
  const accounts = normalizePaymentAccounts(institute);

  const contactInfo = [
    institute.phone ? `Phone: ${institute.phone}` : '',
    institute.email ? `Email: ${institute.email}` : '',
    institute.address ? `Address: ${institute.address}` : '',
  ].filter(Boolean).join(' | ');

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 flex flex-col items-center justify-center text-slate-900 font-sans print:bg-white print:py-4">
      <div className="max-w-xl w-full bg-white rounded-3xl shadow-xl border border-slate-200/90 p-8 space-y-6 relative overflow-hidden print:shadow-none print:border-slate-300">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-5 gap-3">
          <div className="flex items-center gap-3">
            {institute.logo_url && (
              <img src={institute.logo_url} alt="Logo" className="max-h-12 max-w-12 object-contain rounded-lg" />
            )}
            <div>
              <h1 className="text-xl font-extrabold text-[#004b30]">{institute.name}</h1>
              {institute.tagline && <p className="text-xs italic text-slate-500">{institute.tagline}</p>}
              {contactInfo && <p className="text-[11px] text-slate-500 mt-0.5">{contactInfo}</p>}
            </div>
          </div>
          <span className="px-3.5 py-1.5 bg-slate-100 text-slate-800 font-extrabold text-xs rounded-full shrink-0 border border-slate-200">
            {fee.fee_month}
          </span>
        </div>

        {/* Student Info Grid */}
        <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200/80 text-xs">
          <div>
            <span className="text-slate-500 font-bold block uppercase text-[10px] tracking-wider">Student Name</span>
            <span className="font-extrabold text-slate-900 text-sm">{student.full_name}</span>
          </div>
          <div>
            <span className="text-slate-500 font-bold block uppercase text-[10px] tracking-wider">Roll Number</span>
            <span className="font-extrabold text-slate-900 text-sm">{student.roll_number || 'N/A'}</span>
          </div>
          <div>
            <span className="text-slate-500 font-bold block uppercase text-[10px] tracking-wider">Class / Batch</span>
            <span className="font-bold text-slate-800">{student.class_name || 'General'}</span>
          </div>
          <div>
            <span className="text-slate-500 font-bold block uppercase text-[10px] tracking-wider">Parent Phone</span>
            <span className="font-bold text-slate-800">{student.parent_phone || 'N/A'}</span>
          </div>
        </div>

        {/* Status Box */}
        <div className={`p-4 rounded-2xl text-center font-extrabold text-xs uppercase tracking-wider ${
          isPaid
            ? 'bg-emerald-50 text-[#006c4d] border-2 border-emerald-300'
            : 'bg-rose-50 text-rose-700 border-2 border-rose-300'
        }`}>
          {isPaid ? 'Status: Paid in Full ✓' : 'Fee Reminder: Payment Due ⚠️'}
        </div>

        {/* Amount Box */}
        <div className="bg-slate-900 text-white p-6 rounded-2xl text-center space-y-1 print:bg-slate-900 print:text-white">
          <p className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">
            {isPaid ? 'Paid Fee Amount' : 'Total Payable Due Amount'}
          </p>
          <h2 className="text-3xl font-black tracking-tight">PKR {Number(amount).toLocaleString()}</h2>
          {!isPaid && fee.fee_month && (
            <p className="text-xs font-semibold text-amber-300 pt-1">
              Please clear {fee.fee_month} fee of PKR {Number(amount).toLocaleString()} using any account below
            </p>
          )}
        </div>

        {/* Bold Payment Reminder Block (Only shown when Unpaid) */}
        {!isPaid && accounts.length > 0 && (
          <div className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-5 space-y-3.5">
            <div className="border-b border-amber-300 pb-2.5">
              <h3 className="text-sm font-black text-amber-950 uppercase tracking-wide">
                Payment Instructions & Official Accounts
              </h3>
              <p className="text-xs font-bold text-amber-900 mt-0.5">
                Transfer PKR {Number(amount).toLocaleString()} to the exact Account Title & Number below and share payment screenshot with {institute.name}.
              </p>
            </div>

            <div className="space-y-2.5">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="bg-white border border-amber-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-black uppercase tracking-wide text-[#004b30]">
                      {getAccountHeading(acc)}
                    </div>
                    {acc.account_title && (
                      <div className="text-xs font-bold text-slate-800">
                        Account Title: <span className="font-extrabold text-slate-950">{acc.account_title}</span>
                      </div>
                    )}
                  </div>
                  {acc.account_number && (
                    <div className="sm:text-right">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        {acc.type === 'Bank' ? 'Account / IBAN' : 'Account / Mobile No.'}
                      </span>
                      <span className="font-mono text-sm font-black text-slate-950 tracking-tight">
                        {acc.account_number}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer / Authorized Stamp */}
        <div className="flex items-end justify-between pt-4 border-t border-slate-200">
          <div className="text-xs text-slate-600 font-medium">
            {isPaid
              ? <>Official fee receipt generated via <strong className="text-slate-900">{institute.name}</strong>.</>
              : <>Fee reminder generated via <strong className="text-slate-900">{institute.name}</strong>{institute.phone ? ` • Help: ${institute.phone}` : ''}.</>
            }
          </div>
          {institute.stamp_url && (
            <div className="text-center shrink-0 ml-4">
              <img src={institute.stamp_url} alt="Stamp" className="max-h-16 object-contain mx-auto" />
              <div className="text-[10px] font-bold text-slate-500 border-t border-slate-300 mt-1 pt-0.5">Authorized Stamp</div>
            </div>
          )}
        </div>

        {/* Print / Download Button */}
        <div className="pt-2 print:hidden">
          <PrintVoucherButton />
        </div>

      </div>
    </div>
  );
}