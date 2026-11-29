import { useState } from 'react';
import { bandFromReading } from '../engine';
import type { Band } from '../engine';

export type Provenance = 'sample' | 'entered';

/** What the user typed about today's official reading, and whether the band is from a sample. */
export function useBandEntry(setBand: (b: Band) => void) {
  const [reading, setReading] = useState('');
  const [source, setSource] = useState('');
  const [asOf, setAsOf] = useState('');
  const [prov, setProv] = useState<Provenance>('entered');

  /** The user typed an AQI number: look up its band. */
  const typeReading = (value: string) => {
    setProv('entered');
    setReading(value);
    const found = bandFromReading(parseFloat(value));
    if (found) setBand(found);
  };

  /** The user tapped a band directly. */
  const chooseBand = (b: Band) => {
    setBand(b);
    setReading('');
    setProv('entered');
  };

  const markSample = () => {
    setReading('');
    setSource('');
    setAsOf('');
    setProv('sample');
  };

  return { reading, source, asOf, prov, setSource, setAsOf, setReading, typeReading, chooseBand, markSample };
}
