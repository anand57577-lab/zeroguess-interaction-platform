interface AiOrbProps {
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
  className?: string;
}

export function AiOrb({ size = 'md', animated = true, className = '' }: AiOrbProps) {
  const dimensions =
    size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-11 w-11' : 'h-8 w-8';

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full p-[2px] zg-orb ${
        animated ? 'zg-orb-animated' : ''
      } ${dimensions} ${className}`}
      aria-hidden="true"
    >
      <span className="flex h-full w-full items-center justify-center rounded-full bg-[#0D1220]">
        <span
          className={`rounded-full bg-gradient-to-tr from-[#8B5CF6] to-[#22D3EE] ${
            size === 'sm' ? 'h-2 w-2' : size === 'lg' ? 'h-4 w-4' : 'h-3 w-3'
          }`}
        />
      </span>
    </span>
  );
}
