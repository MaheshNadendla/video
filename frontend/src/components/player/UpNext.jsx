import { useEffect, useState } from 'react';

const SECONDS = 6;

/** Covers the player when a lecture ends, then opens the next one unless it's cancelled. */
export default function UpNext({ lecture, onPlay, onCancel }) {
  const [left, setLeft] = useState(SECONDS);

  useEffect(() => {
    const timer = setTimeout(() => (left > 1 ? setLeft(left - 1) : onPlay()), 1000);
    return () => clearTimeout(timer);
  }, [left, onPlay]);

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 px-6 text-center">
      <p className="text-sm text-white/75" aria-live="polite">Next lecture in {left}</p>
      <p className="mt-1.5 line-clamp-2 max-w-md text-lg font-bold sm:text-2xl">{lecture.title}</p>
      <div className="mt-5 flex gap-3">
        <button type="button" onClick={onCancel} className="h-11 rounded-lg border border-white/40 px-5 text-sm font-semibold hover:bg-white/10">Cancel</button>
        <button type="button" onClick={onPlay} className="h-11 rounded-lg bg-[#5fe0d2] px-5 text-sm font-semibold text-[#05211e] hover:bg-[#86ebe0]">Play now</button>
      </div>
    </div>
  );
}
