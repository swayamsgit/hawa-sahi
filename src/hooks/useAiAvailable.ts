import { useEffect, useState } from 'react';
import { aiAvailable } from '../ai';

/** True once the server reports that GenAI mode is switched on. */
export function useAiAvailable(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    void aiAvailable().then(setOn);
  }, []);
  return on;
}
