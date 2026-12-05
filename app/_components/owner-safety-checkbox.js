'use client';

import { useState } from 'react';
import LegalSupportModal from '@/app/_components/legal-support-modal';

export default function OwnerSafetyCheckbox({
  checked,
  onChange,
  error = '',
  id = 'owner-safety-consent',
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState('terms');

  function openTab(e, tab) {
    e.preventDefault();
    e.stopPropagation();
    setModalTab(tab);
    setModalOpen(true);
  }

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="flex items-start gap-3 p-3 rounded-xl bg-[#f7f9fb] border border-slate-200/80 hover:border-[#006c4d]/40 transition-colors cursor-pointer select-none"
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          required
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#004b30] focus:ring-[#006c4d] shrink-0 cursor-pointer"
        />
        <span className="text-xs leading-relaxed text-slate-600">
          I confirm I am authorized to manage this institute&apos;s records, have consent to store student/guardian data, and agree to the{' '}
          <button
            type="button"
            onClick={(e) => openTab(e, 'terms')}
            className="font-semibold text-[#006c4d] underline underline-offset-2 hover:text-[#004b30] cursor-pointer"
          >
            Terms of Service
          </button>{' '}
          and{' '}
          <button
            type="button"
            onClick={(e) => openTab(e, 'privacy')}
            className="font-semibold text-[#006c4d] underline underline-offset-2 hover:text-[#004b30] cursor-pointer"
          >
            Privacy Policy
          </button>
          .
        </span>
      </label>

      {error && (
        <p className="text-xs font-medium text-rose-600 px-1">{error}</p>
      )}

      <LegalSupportModal
        isOpen={modalOpen}
        initialTab={modalTab}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}