import { ExternalLink, CPCB_URL } from '../components/ExternalLink';
import { HoursChart } from '../components/HoursChart';
import { Mascot } from '../components/Mascot';
import { Wind } from '../components/Wind';
import { BAND_COLOR, WEATHER_CODE } from '../constants';
import { bandColorVar } from '../cssVars';
import { isDeviceLocation } from '../openMeteo';
import type { useLiveAir } from '../hooks/useLiveAir';
import { usCat } from '../util';

type LiveAir = ReturnType<typeof useLiveAir>;

export function NowScreen({ air }: { air: LiveAir }) {
  const { city, setCity, live, error, busy, choices, findCity, loadPlace, locateMe } = air;
  const category = live?.aqi != null ? usCat(live.aqi) : null;
  return (
    <section className="ap-sec" aria-live="polite">
      <p className="ap-hi">
        <Mascot i={category ? category[1] : null} />
        <span>
          <b>Abhi ki hawa.</b> Shehar ka naam likho, abhi ka mausam aur hawa dekho.
        </span>
      </p>
      <div className="hs-cityrow">
        <input
          className="ap-in"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void findCity();
          }}
          placeholder="City, e.g. Delhi, Bhubaneswar"
          aria-label="City"
        />
        <button
          type="button"
          className="ap-cta"
          style={{ width: 'auto', padding: '0 22px', margin: 0 }}
          disabled={busy || city.trim().length < 2}
          onClick={() => void findCity()}
        >
          {busy ? (
            <>
              <Wind />
              Looking…
            </>
          ) : (
            'Check now'
          )}
        </button>
        <button type="button" className="ap-ghost" disabled={busy} onClick={() => void locateMe()}>
          Use my location
        </button>
      </div>
      {error && (
        <p className="ap-warn" role="alert">
          {error}
        </p>
      )}
      {live && (
        <>
          <p className="ap-stamp">
            <b>{live.place}</b>. Local time of data: {live.at.replace('T', ' ')}.
          </p>
          {isDeviceLocation(live.place) && (
            <p className="ap-stamp">
              Picked from your device location, rounded to about 1 km. Wrong spot? Type a different city
              above.
            </p>
          )}
          <div className="hs-now">
            {live.aqi != null && category && (
              <div className="big" style={bandColorVar(BAND_COLOR[category[1]])}>
                <b>US AQI {Math.round(live.aqi)}</b>
                <span>
                  {category[0]} on the US EPA scale. PM2.5 {live.pm25 ?? '-'} µg/m³, PM10 {live.pm10 ?? '-'}{' '}
                  µg/m³.
                </span>
              </div>
            )}
            {live.temp != null && (
              <div>
                <b>{Math.round(live.temp)}°C</b>
                <span>Temperature{live.feels != null ? `, feels like ${Math.round(live.feels)}°C` : ''}</span>
              </div>
            )}
            {live.code != null && (
              <div>
                <b style={{ fontSize: 20 }}>{WEATHER_CODE[live.code] || 'Weather code ' + live.code}</b>
                <span>Sky now</span>
              </div>
            )}
            {live.hum != null && (
              <div>
                <b>{Math.round(live.hum)}%</b>
                <span>Humidity</span>
              </div>
            )}
            {live.wind != null && (
              <div>
                <b>{Math.round(live.wind)} km/h</b>
                <span>Wind at 10 m</span>
              </div>
            )}
          </div>
          {live.hours.length > 3 && <HoursChart hours={live.hours} />}
          <p className="ap-fine">
            <b>Read this first.</b> The air number is a computer-model estimate (CAMS atmospheric model, via
            Open-Meteo), for a grid cell around the place, on the <b>US AQI</b> scale. It is not a station
            reading and not India's CPCB National AQI, so it can differ from the band on the CPCB or Delhi AQI
            page. Hawa Sahi does not convert it. For your plan, pick the band from an official source on the
            Air tab. Weather is a model analysis too.
          </p>
        </>
      )}
      {choices.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <p className="ap-fine">Not the right place? Try another match:</p>
          {choices.map((c) => (
            <button
              key={`${c.latitude},${c.longitude}`}
              type="button"
              className="ap-ghost"
              onClick={() => void loadPlace(c)}
            >
              {[c.name, c.admin1, c.country].filter(Boolean).join(', ')}
            </button>
          ))}
        </div>
      )}
      {!live && !busy && !error && (
        <p className="ap-fine">Nothing is loaded yet. Your city name stays on this device.</p>
      )}
      <p className="ap-fine">
        Data: <ExternalLink href="https://open-meteo.com/">Open-Meteo.com</ExternalLink> (CC BY 4.0, free
        non-commercial use), air quality from Copernicus CAMS. Official India readings:{' '}
        <ExternalLink href={CPCB_URL}>CPCB AQI page</ExternalLink>.
      </p>
    </section>
  );
}
