import { useEffect, useRef, useState } from 'react';
import { getPosition } from '../browser';
import { deviceLocation, fetchLive, isDeviceLocation, searchPlaces } from '../openMeteo';
import { KEYS, readText, writeText } from '../storage';
import type { Live, Place } from '../types';

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
const LOCATION_TIMEOUT_MS = 10_000;
const LOCATION_MAX_AGE_MS = 600_000;

/** City search, device location and the live air and weather card for the Now page. */
export function useLiveAir() {
  const [city, setCity] = useState(() => readText(KEYS.city));
  const [live, setLive] = useState<Live | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [choices, setChoices] = useState<Place[]>([]);
  const autoStarted = useRef(false);

  const loadPlace = async (place: Place) => {
    setBusy(true);
    setError('');
    try {
      setLive(await fetchLive(place));
      if (!isDeviceLocation(place.name)) writeText(KEYS.city, place.name);
    } catch (e) {
      setLive(null);
      setError(`Could not load live data (${messageOf(e)}). Check your connection and try again.`);
    }
    setBusy(false);
  };

  const findCity = async (name = city) => {
    if (name.trim().length < 2) return;
    setBusy(true);
    setError('');
    setChoices([]);
    try {
      const found = await searchPlaces(name);
      if (!found.length) {
        setLive(null);
        setError('No place found with that name.');
        setBusy(false);
        return;
      }
      await loadPlace(found[0]);
      setChoices(found.slice(1));
    } catch (e) {
      setError(`Could not search (${messageOf(e)}).`);
      setBusy(false);
    }
  };

  const locateMe = async () => {
    if (!navigator.geolocation) {
      setError('Location is not available in this browser.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { coords } = await getPosition({ timeout: LOCATION_TIMEOUT_MS });
      await loadPlace(deviceLocation(coords.latitude, coords.longitude));
    } catch {
      setError('Location permission was not given. Type a city instead.');
      setBusy(false);
    }
  };

  // On first load, try the device location, then fall back to the saved city.
  useEffect(() => {
    if (autoStarted.current) return;
    autoStarted.current = true;
    const saved = city.trim().length > 1;
    if (!navigator.geolocation) {
      if (saved) void findCity();
      return;
    }
    setBusy(true);
    setError('');
    getPosition({ timeout: LOCATION_TIMEOUT_MS, maximumAge: LOCATION_MAX_AGE_MS }).then(
      ({ coords }) => void loadPlace(deviceLocation(coords.latitude, coords.longitude)),
      () => {
        setBusy(false);
        if (saved) void findCity();
        else setError('Location is off or was not allowed, so type a city below.');
      },
    );
    // Runs once on mount; the guard above also covers React strict-mode double effects.
  }, []);

  return { city, setCity, live, error, busy, choices, findCity, loadPlace, locateMe };
}
