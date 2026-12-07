import { useMemo } from 'react';
import { sunTimes } from '../../lib/theme';

/** 'sun' by day, 'sunset' in the last 90 minutes of light, 'moon' after dark. */
export function skyKind(now = new Date()) {
  const { sunrise, sunset, polar } = sunTimes(now);
  if (polar) return polar === 'night' ? 'moon' : 'sun';
  if (!sunrise || !sunset) return 'sun';
  const t = now.getTime();
  if (t < sunrise.getTime() || t > sunset.getTime() + 30 * 60000) return 'moon';
  if (t > sunset.getTime() - 90 * 60000) return 'sunset';
  return 'sun';
}

const RAYS = Array.from({ length: 8 }, (_, i) => i * 45);

/** Small drawn sun, setting sun or moon that sits before the greeting. */
export function SkyIcon({ now, className = '' }) {
  const kind = skyKind(now);
  const label = { sun: 'Daytime', sunset: 'Sunset', moon: 'Night' }[kind];
  return (
    <span className={`inline-flex w-11 h-11 sm:w-12 sm:h-12 items-center justify-center align-middle mr-2 -mt-1.5 ${className}`} title={label} data-testid={`sky-${kind}`}>
      {kind === 'sun' && (
        <svg viewBox="0 0 48 48" className="w-full h-full overflow-visible" aria-hidden="true">
          <g className="sky-rays" stroke="#f59e0b" strokeWidth="2.6" strokeLinecap="round">
            {RAYS.map((a) => <line key={a} x1="24" y1="5" x2="24" y2="10" transform={`rotate(${a} 24 24)`} />)}
          </g>
          <circle cx="24" cy="24" r="9" fill="#fbbf24" className="sky-core" />
        </svg>
      )}
      {kind === 'sunset' && (
        <svg viewBox="0 0 48 48" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs><clipPath id="sky-horizon"><rect x="0" y="0" width="48" height="31" /></clipPath></defs>
          <g clipPath="url(#sky-horizon)">
            <g className="sky-setting">
              <g stroke="#f97316" strokeWidth="2.4" strokeLinecap="round">
                {[-60, -30, 0, 30, 60].map((a) => <line key={a} x1="24" y1="9" x2="24" y2="14" transform={`rotate(${a} 24 31)`} />)}
              </g>
              <circle cx="24" cy="31" r="9" fill="#fb923c" />
            </g>
          </g>
          <line x1="8" y1="31.5" x2="40" y2="31.5" stroke="#f97316" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="15" y1="37" x2="33" y2="37" stroke="#fdba74" strokeWidth="2.2" strokeLinecap="round" className="sky-shimmer" />
        </svg>
      )}
      {kind === 'moon' && (
        <svg viewBox="0 0 48 48" className="w-full h-full overflow-visible" aria-hidden="true">
          <g className="sky-moon">
            <path d="M30 9a15 15 0 1 0 9 26 12 12 0 1 1-9-26z" fill="#a5b4fc" />
          </g>
          <circle cx="38" cy="12" r="1.4" fill="#c7d2fe" className="sky-twinkle" style={{ animationDelay: '0.4s' }} />
          <circle cx="42" cy="22" r="1" fill="#c7d2fe" className="sky-twinkle" style={{ animationDelay: '1.6s' }} />
        </svg>
      )}
    </span>
  );
}

// Fixed spots so the stars don't jump around on every render.
const STARS = [
  [6, 18], [14, 62], [22, 30], [31, 78], [38, 12], [47, 52], [55, 24],
  [63, 70], [70, 40], [78, 15], [84, 58], [91, 32], [96, 74], [43, 88],
];

const BIRDS = [
  { top: 14, scale: 1, duration: 34, delay: 0 },
  { top: 22, scale: 0.75, duration: 34, delay: 0.9 },
  { top: 8, scale: 0.85, duration: 46, delay: 15 },
];

/**
 * Quiet background for a page header: a few birds gliding by during the
 * day, stars that twinkle here and there at night.
 */
export function SkyAmbience({ now, className = '' }) {
  const kind = skyKind(now);
  const stars = useMemo(() => STARS.map(([left, top], i) => ({
    left, top,
    size: i % 4 === 0 ? 3 : 2,
    duration: 2.6 + ((i * 7) % 10) / 3,
    delay: ((i * 13) % 17) / 3,
  })), []);

  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden="true" data-testid={`sky-ambience-${kind}`}>
      {kind === 'moon'
        ? stars.map((s, i) => (
            <span
              key={i}
              className="sky-star"
              style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDuration: `${s.duration}s`, animationDelay: `${s.delay}s` }}
            />
          ))
        : BIRDS.slice(0, kind === 'sunset' ? 2 : 3).map((b, i) => (
            <span
              key={i}
              className="sky-bird"
              style={{ top: `${b.top}%`, animationDuration: `${b.duration}s`, animationDelay: `${b.delay}s` }}
            >
              <svg viewBox="0 0 20 8" width={28 * b.scale} height={11 * b.scale} className="overflow-visible">
                <path className="sky-wings" d="M1 5 Q5 0.5 10 5 Q15 0.5 19 5" fill="none" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" style={{ animationDelay: `${i * 0.23}s` }} />
              </svg>
            </span>
          ))}
    </div>
  );
}
