interface IconProps {
  d: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/** Decorative stroke icon on a 24x24 grid. Always hidden from screen readers. */
export function Icon({ d, size = 22, strokeWidth = 2, className }: IconProps) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}
