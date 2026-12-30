import { useState } from 'react';
import { useSelector } from 'react-redux';
import { imageUrl } from '../../lib/media';

// Background, line start and line end. Built around the logo's mint-to-blue range.
const PALETTES = [
  ['#0b2a2e', '#5fe0d2', '#2f8fe6'],
  ['#132a5c', '#8fc4ff', '#5fe0d2'],
  ['#0a7f78', '#d5fff6', '#7ff0e0'],
  ['#2a1f5e', '#b9a6ff', '#6fc3ff'],
  ['#c9f3ec', '#0a746f', '#2563c4'],
  ['#0f3d6e', '#a5e4ff', '#5f9dff'],
  ['#dbe8ff', '#2f5fd0', '#0a8f88']
];

const hash = (text) => [...text].reduce((sum, char) => Math.imul(sum ^ char.codePointAt(0), 16777619) >>> 0, 2166136261);

// Each shape returns one line of the drawing: its path, and where to put the end dot if it stops short.
const SHAPES = [
  // Flowing curves
  (i, seed) => {
    const y = 40 + i * 13;
    const rise = 30 + (seed % 50);
    const bend = 80 + ((seed >>> 4) % 80);
    const endX = (seed >>> i) % 3 === 0 ? 232 + ((seed >>> (i + 2)) % 50) : 340;
    const endY = y - rise + i * 3;
    return { d: `M-10 ${y + rise * 0.7} C ${bend} ${y + rise}, ${bend + 20} ${endY}, ${bend + 90} ${endY} H ${endX}`, dot: endX < 320 && [endX + 5, endY] };
  },
  // Rings
  (i, seed) => {
    const cx = 70 + (seed % 180);
    const r = 24 + i * 21;
    return { d: `M ${cx - r} 190 V 178 A ${r} ${r} 0 0 1 ${cx + r} 178 V 190` };
  },
  // Circuit board corners
  (i, seed) => {
    const y = 176 - i * 15;
    const turn = 50 + ((seed >>> 3) % 60) + i * 11;
    const up = 34 + ((seed >>> 6) % 26);
    const endX = (seed >>> i) % 2 ? 340 : 225 + ((seed >>> (i + 3)) % 60);
    return { d: `M -10 ${y} H ${turn} L ${turn + up} ${y - up} H ${endX}`, dot: endX < 320 && [endX + 5, y - up] };
  },
  // Sound wave
  (i, seed) => {
    const x = 48 + i * 28;
    const half = 16 + ((seed >>> (i * 2)) % 9) * 7;
    return { d: `M ${x} ${90 - half} V ${90 + half}`, wide: true };
  }
];

/** Course artwork. Without a thumbnail it draws a pattern that is always the same for that course. */
export default function CourseCover({ course, className = '' }) {
  const token = useSelector((state) => state.auth.accessToken);
  const [failed, setFailed] = useState(null);
  const url = imageUrl(course?.thumbnailUrl, token);

  if (url && failed !== url) {
    return <img src={url} alt="" loading="lazy" onError={() => setFailed(url)} className={`aspect-video w-full bg-raised object-cover ${className}`} />;
  }

  const seed = hash(course?._id || course?.title || 'course');
  const [background, from, to] = PALETTES[seed % PALETTES.length];
  const shape = SHAPES[(seed >>> 9) % SHAPES.length];

  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={`aspect-video w-full ${className}`} style={{ background }}>
      <defs>
        <linearGradient id={`cover-${seed}`} x1="0" y1="0" x2="320" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#cover-${seed})`} strokeLinecap="round">
        {Array.from({ length: 9 }, (_, i) => {
          const { d, dot, wide } = shape(i, seed);
          return (
            <g key={i} strokeWidth={wide ? 9 : 2.5} opacity={wide ? 1 : 1 - i * 0.075}>
              <path d={d} />
              {dot && <circle cx={dot[0]} cy={dot[1]} r="4" />}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
