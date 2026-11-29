const INK = '#0f1f1b';

/** Hawa the cloud. Its mouth follows the band; at Very Poor and Severe it wears a mask. */
export function Mascot({ i }: { i: number | null }) {
  const level = i ?? 1;
  const mouth = level <= 1 ? 'M20 33q6 6 12 0' : level === 2 ? 'M21 35h10' : 'M20 36q6-5 12 0';
  return (
    <svg className="ap-mascot" viewBox="0 0 52 48" width="48" height="44" aria-hidden="true">
      <path
        d="M14 38a10 10 0 0 1-1-20 12 12 0 0 1 23-3 11 11 0 0 1 3 22z"
        fill="#fff"
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="21" cy="26" r="2" fill={INK} />
      <circle cx="31" cy="26" r="2" fill={INK} />
      {level >= 5 ? (
        <rect x="17" y="30" width="18" height="9" rx="4" fill="#9fd0c2" stroke={INK} strokeWidth="2" />
      ) : (
        <path d={mouth} fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}
