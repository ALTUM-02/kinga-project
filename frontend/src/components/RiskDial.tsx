import { useEffect, useState } from "react";

const C = 2 * Math.PI * 84;

/** Ring gauge. risk=null -> empty ring, busy -> spinning arc. */
export default function RiskDial({ risk, busy, label }: { risk: number | null; busy?: boolean; label: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (risk == null) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(risk);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 800);
      setShown(risk * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [risk]);

  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={busy ? "Analyzing" : risk == null ? label : `Risk ${risk} percent`}>
      <defs>
        <linearGradient id="kinga-dial" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="var(--safe)" />
          <stop offset="1" stopColor="var(--pink)" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="84" fill="none" stroke="var(--line)" strokeWidth="16" />
      {busy ? (
        <circle className="spin" cx="100" cy="100" r="84" fill="none" stroke="var(--pink)" strokeWidth="16" strokeLinecap="round" strokeDasharray={`${C * 0.25} ${C}`} />
      ) : risk != null ? (
        <circle cx="100" cy="100" r="84" fill="none" stroke="url(#kinga-dial)" strokeWidth="16" strokeLinecap="round" strokeDasharray={C}
          strokeDashoffset={C * (1 - shown / 100)} transform="rotate(-90 100 100)" />
      ) : null}
      <text x="100" y="107" textAnchor="middle" fontSize="16" fill="var(--mute)" fontFamily="Inter,sans-serif">{busy ? "analyzing" : label}</text>
    </svg>
  );
}

export function useCountUp(target: number) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setV(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 800);
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}
