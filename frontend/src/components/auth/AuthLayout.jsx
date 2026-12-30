import { BRAND } from '../../config/brand';
import Brand from '../layout/Brand';
import ThemeToggle from '../ui/ThemeToggle';

// The lines from the logo, drawn large.
function BrandLines() {
  return (
    <svg viewBox="0 0 720 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
      <defs>
        <linearGradient id="brand-lines" x1="0" y1="900" x2="720" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2f8fe6" />
          <stop offset="0.6" stopColor="#5fe0d2" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#brand-lines)" strokeWidth="3" strokeLinecap="round">
        {Array.from({ length: 15 }, (_, i) => {
          const x = -160 + i * 26;
          const top = 300 + i * 13;
          const end = i % 4 === 1 ? top - 110 - i * 8 : -20;
          return (
            <g key={i} opacity={0.3 + i * 0.045}>
              <path d={`M ${x} 920 C ${x} ${top + 330}, ${x + 330} ${top + 330}, ${x + 330} ${top} V ${end}`} />
              {end > 0 && <circle cx={x + 330} cy={end - 7} r="6" />}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col px-5 py-5 sm:px-10">
        <div className="flex items-center justify-between"><Brand /><ThemeToggle /></div>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="mt-2 text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </main>
      </div>
      <div className="relative hidden overflow-hidden bg-[#0b2a2e] lg:block" aria-hidden="true">
        <BrandLines />
        <p className="absolute right-10 bottom-10 max-w-52 text-right text-2xl leading-snug font-bold text-[#e9f0f2]">{BRAND.tagline}</p>
      </div>
    </div>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return <p role="alert" className="mb-5 rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{children}</p>;
}
