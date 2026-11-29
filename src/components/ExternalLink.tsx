import type { ReactNode } from 'react';

export const CPCB_URL = 'https://app.cpcbccr.com/AQI_India/';
export const DELHI_AQI_URL = 'https://aqi.delhi.gov.in/health';

/** Every outbound link opens in a new tab without leaking the opener. */
export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
