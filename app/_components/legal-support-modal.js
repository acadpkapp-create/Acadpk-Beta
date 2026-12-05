'use client';

import { useEffect, useState } from 'react';

const TABS = [
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'terms', label: 'Terms of Service' },
  { id: 'contact', label: 'Contact & Support' },
];

export default function LegalSupportModal({
  isOpen,
  initialTab = 'privacy',
  onClose,
  academyName = '',
  userEmail = '',
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose?.();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function handleCopy(text, key) {
    if (!navigator?.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    });
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Legal and Support Information"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[88dvh] sm:max-h-[84dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-slate-100 bg-white shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-[#006c4d] shrink-0" />
                <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  AcadPK Legal & Support
                </h2>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">
                {academyName ? `${academyName} · ` : ''}Last updated: December 2026
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Tab Bar */}
          <div className="mt-3 grid grid-cols-3 gap-1.5 bg-[#f7f9fb] p-1 rounded-xl border border-slate-200/70">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 px-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold transition-all cursor-pointer truncate ${
                    active
                      ? 'bg-[#004b30] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {activeTab === 'privacy' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  1. Data Ownership & Institute Responsibility
                </h3>
                <p>
                  Each academy or institute (&ldquo;Institute&rdquo;) owns the student, batch, staff, attendance, and fee records it enters into AcadPK. AcadPK acts strictly as a software tool to host and display that data.
                </p>
                <p className="bg-emerald-50/70 border border-emerald-200/70 rounded-xl p-3 text-xs text-slate-800">
                  <strong>Owner Consent Duty:</strong> You are solely responsible for having lawful authority and consent from students, parents, or guardians before uploading personal details or contact numbers. AcadPK is not liable for unauthorized data uploaded by an Institute or its staff.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  2. What We Collect & How We Use It
                </h3>
                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-[13px]">
                  <li><strong>Account & Workspace Data:</strong> Institute name, owner/admin credentials, role metadata, and operational records entered or imported via CSV.</li>
                  <li><strong>Subscription Verification Data:</strong> Payment method, transaction reference ID, and payment proof submitted for manual plan activation (JazzCash, EasyPaisa, SadaPay, NayaPay, bank transfer, or cash). We never ask for or store bank passwords, PINs, or card CVVs.</li>
                  <li><strong>Technical & Security Logs:</strong> Session, error, and request logs used to keep workspaces isolated and troubleshoot issues.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  3. Security, Backups & Retention
                </h3>
                <p>
                  We use encrypted connections (HTTPS/TLS), authenticated sessions, and database isolation rules to separate institute records. However, no cloud system is immune to all risks, and third-party hosting/database providers operate independently.
                </p>
                <p>
                  <strong>Backups & Expiry:</strong> When a trial or subscription expires, write access is restricted while existing records remain visible for renewal or export. Accounts left expired and inactive for over <strong>90 days</strong> may be permanently deleted. Always keep regular offline exports of critical records—AcadPK is not a permanent archive.
                </p>
              </section>
            </>
          )}

          {activeTab === 'terms' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  1. What We Offer vs. What We Do Not Offer
                </h3>
                <p>
                  AcadPK is provided on an <strong>&ldquo;AS IS&rdquo;</strong> and <strong>&ldquo;AS AVAILABLE&rdquo;</strong> basis as an independent SaaS tool for student, class, staff, attendance, and fee tracking.
                </p>
                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-[13px]">
                  <li><strong>Not Offered:</strong> Guaranteed 100% uptime/SLA, certified accounting or tax/FBR filing advice, payment escrow/custody, or 24/7 live phone support.</li>
                  <li><strong>Plans & Downgrades:</strong> New accounts start with a one-time 14-day trial. Paid tiers enforce student limits; downgrading below your current student count keeps existing records intact but blocks adding new students until within capacity or upgraded.</li>
                  <li><strong>Payments & Refunds:</strong> Manual payments require verification before activation. Falsified payment proofs result in immediate suspension. Activated subscription periods are non-refundable except for verified duplicate charges.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  2. Worst-Case Scenarios & How We Handle Them
                </h3>
                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-[13px]">
                  <li><strong>Outages or Bugs:</strong> We work to fix critical errors and restore service promptly, but downtime does not create entitlement to damages or refunds.</li>
                  <li><strong>Data Loss or Corruption:</strong> We will attempt recovery from available snapshots if feasible, but complete restoration is not guaranteed.</li>
                  <li><strong>Security Incident:</strong> If a confirmed breach affects your account, we will notify the registered owner email and take protective action such as revoking sessions.</li>
                  <li><strong>Service Shutdown:</strong> If AcadPK ever discontinues operations, we will aim to give at least <strong>30 days&apos; notice</strong> so you can export your records.</li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  3. Developer Liability Protection & Indemnity
                </h3>
                <p className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800">
                  To the fullest extent permitted by law, AcadPK and its solo developer are <strong>not liable</strong> for indirect or consequential losses—including lost tuition fees, lost profits, business interruption, data loss, or disputes between an institute and students, guardians, or staff. Total cumulative liability for any claim is capped at the amount you paid for the <strong>1 month</strong> preceding the claim (or PKR 0 on trial). You agree to indemnify AcadPK against claims arising from data you upload or how you run your institute.
                </p>
              </section>
            </>
          )}

          {activeTab === 'contact' && (
            <>
              <section className="space-y-1.5">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  Official Support Channels
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-600">
                  Support is handled asynchronously during PKT business hours (Mon–Sat, 10:00 AM – 7:00 PM PKT; typical response within 4–12 business hours).
                </p>
              </section>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-200 bg-[#f7f9fb] space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Support Email
                  </p>
                  <p className="font-semibold text-slate-900 text-xs sm:text-sm break-all">
                    support@acadpk.com
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href={`mailto:support@acadpk.com?subject=${encodeURIComponent(
                        `AcadPK Support${academyName ? ` - ${academyName}` : ''}`
                      )}`}
                      className="px-3 py-1.5 rounded-lg bg-[#004b30] text-white text-xs font-semibold hover:bg-[#005c45] transition-colors"
                    >
                      Send Email
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy('support@acadpk.com', 'email')}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                    >
                      {copiedKey === 'email' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-[#f7f9fb] space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    WhatsApp Support
                  </p>
                  <p className="font-semibold text-slate-900 text-xs sm:text-sm">
                    +92 300 0000000
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href={`https://wa.me/923000000000?text=${encodeURIComponent(
                        `Hi AcadPK Support, I need help with${academyName ? ` ${academyName}` : ' my account'}${
                          userEmail ? ` (${userEmail})` : ''
                        }.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#004b30] text-white text-xs font-semibold hover:bg-[#005c45] transition-colors"
                    >
                      Chat on WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy('+923000000000', 'wa')}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                    >
                      {copiedKey === 'wa' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </div>

              <section className="space-y-1.5 pt-1">
                <h4 className="font-bold text-slate-900 text-xs sm:text-sm">
                  Include These Details for Faster Help
                </h4>
                <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600">
                  <li><strong>Payment / Plan Activation:</strong> Institute name, registered email, selected plan, and Transaction ID (TID) or receipt screenshot.</li>
                  <li><strong>Data Export or Deletion:</strong> Request sent from the registered institute owner email address.</li>
                </ul>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-500 truncate">
            {userEmail ? `Signed in as ${userEmail}` : 'AcadPK Terms & Privacy'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-[#004b30] text-white text-xs font-semibold hover:bg-[#005c45] transition-colors cursor-pointer shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}