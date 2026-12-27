interface LogoProps {
  collapsed?: boolean;
  size?: 'sm' | 'md';
}

export function Logo({ collapsed = false, size = 'md' }: LogoProps) {
  const iconBox = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-9 w-9 rounded-xl';
  const textSize = size === 'sm' ? 'text-base' : 'text-[17px]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative flex shrink-0 items-center justify-center ${iconBox} bg-gradient-to-br from-[#8B5CF6] via-[#6366F1] to-[#22D3EE] p-[1px] shadow-sm`}
        aria-hidden="true"
      >
        <span className="flex h-full w-full items-center justify-center rounded-[inherit] bg-[#0D1220]">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4.5 w-4.5"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M5.5 7.5H15.5L8.5 16.5H18.5"
              stroke="url(#zg-logo-grad)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="18.5" cy="7.5" r="2" fill="#22D3EE" />
            <defs>
              <linearGradient
                id="zg-logo-grad"
                x1="5.5"
                y1="7.5"
                x2="18.5"
                y2="16.5"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#A78BFA" />
                <stop offset="1" stopColor="#22D3EE" />
              </linearGradient>
            </defs>
          </svg>
        </span>
      </span>
      {!collapsed && (
        <span className={`font-display font-bold tracking-tight text-[#F8FAFC] ${textSize}`}>
          ZERO<span className="text-[#22D3EE]">GUESS</span>
        </span>
      )}
    </span>
  );
}
