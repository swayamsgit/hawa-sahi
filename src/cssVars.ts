import type { CSSProperties } from 'react';

/** Sets the --bc (band colour) custom property that style.css reads. */
export const bandColorVar = (color: string): CSSProperties => ({ ['--bc' as string]: color });
