'use client';

export default function PrintVoucherButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="block w-full py-3 bg-[#004b30] hover:bg-[#003823] text-white rounded-2xl text-xs font-bold text-center transition-all shadow-sm cursor-pointer"
    >
      Download / Print Voucher PDF
    </button>
  );
}