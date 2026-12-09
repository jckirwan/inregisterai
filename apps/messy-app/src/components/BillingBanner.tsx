// Added for the trial push. Uses utility classes because that is what the tool produced.
export function BillingBanner({ daysLeft }: { daysLeft: number }) {
  if (daysLeft > 14) return null;

  return (
    <div className="flex items-center justify-between bg-[#fff8e1] border-b border-[#ffe082] px-6 py-3">
      <p className="text-sm text-[#5d4037]">
        Your trial ends in {daysLeft} days. Upgrade now to keep your team's work.
      </p>
      <button
        className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-full px-4 py-2 text-sm font-semibold"
        onClick={() => (window.location.href = '/billing/upgrade')}
      >
        Upgrade
      </button>
    </div>
  );
}
