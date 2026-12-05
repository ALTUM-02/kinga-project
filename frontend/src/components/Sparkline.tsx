import { useEffect, useRef, useState } from "react";
import { col } from "../lib/format";

export default function Sparkline({ values }: { values: number[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { w: W, h: H } = size;
  const pad = 14;
  const x = (i: number) => (values.length === 1 ? W / 2 : pad + (i * (W - 2 * pad)) / (values.length - 1));
  const y = (p: number) => H - pad - (p / 100) * (H - 2 * pad);
  return (
    <div className="fig" ref={box}>
      {W > 0 && (
        <svg role="img" aria-label="Risk of your recent checks">
          <defs>
            <linearGradient id="kinga-spark" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="var(--safe)" />
              <stop offset="1" stopColor="var(--pink)" />
            </linearGradient>
          </defs>
          <line x1={0} y1={y(70)} x2={W} y2={y(70)} stroke="var(--line)" strokeDasharray="4 6" />
          {W > 420 && <text x={W - 4} y={y(70) - 6} textAnchor="end" fontSize={12} fill="var(--mute)">high risk</text>}
          {values.length > 0 && (
            <>
              <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="url(#kinga-spark)" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
              {values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={5} fill={col(v)} stroke="var(--card)" strokeWidth={2} />)}
            </>
          )}
        </svg>
      )}
    </div>
  );
}
