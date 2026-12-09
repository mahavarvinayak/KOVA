const DATA_ROWS = [
  ["Prospect lists & buying signals", "Encrypted vault on your local drive", "Never"],
  ["Verified emails & DNS checks", "Local contact store inside ~/.kova/", "Never"],
  ["Email app passwords & tokens", "macOS Keychain or Windows DPAPI", "Never"],
  ["LinkedIn desktop browser session", "Isolated local profile folder", "Never"],
  ["Message drafts & reply logs", "On-device history only", "Never"],
];

export function PrivacyPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="max-w-2xl space-y-3">
        <div className="text-xs font-medium text-[#059669]">Plain-English privacy guarantee</div>
        <h1 className="font-display-glass font-semibold text-4xl tracking-[-0.03em] text-[#0F172A]">
          We never see your leads, emails, or LinkedIn sessions because they never leave your computer
        </h1>
        <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
          KOVA operates with no central customer database. Because signal discovery, inbox verification, and message
          dispatch run natively on your hardware, there is nothing hosted on our side to inspect, sell, or leak.
        </p>
      </div>

      <div className="liquid-glass rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-900/8 flex items-center justify-between text-xs font-medium text-[#475569]">
          <span>Data handling boundary</span>
          <span className="font-mono-tech text-[#059669]">Zero telemetry verified</span>
        </div>
        <div className="divide-y divide-slate-900/8 text-xs sm:text-sm">
          {DATA_ROWS.map(([category, location, access]) => (
            <div key={category} className="px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
              <div className="md:col-span-5 font-medium text-[#0F172A]">{category}</div>
              <div className="md:col-span-5 text-[#475569]">{location}</div>
              <div className="md:col-span-2 md:text-right font-mono-tech text-[#059669] font-medium">
                {access}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="liquid-glass rounded-3xl p-7 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-[#475569] leading-relaxed">
        <div className="space-y-1.5">
          <div className="font-medium text-sm text-[#0F172A]">License purchase records</div>
          <p>
            When purchasing the $1,499 perpetual license, we retain only your billing receipt and the public email used
            to deliver your signed activation key.
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="font-medium text-sm text-[#0F172A]">Optional update checks</div>
          <p>
            Checking for signed desktop updates sends a plain version manifest request with zero device tracking
            identifiers or customer payload data.
          </p>
        </div>
      </div>
    </div>
  );
}
