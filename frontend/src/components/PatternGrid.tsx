import { useRef, useState, type PointerEvent } from "react";
import { addDot, POS } from "../lib/pattern";

/** 3×3 unlock-pattern pad. Drag across dots; onEnd fires when the finger lifts. */
export default function PatternGrid({ value, onChange, onEnd }: { value: number[]; onChange: (seq: number[]) => void; onEnd?: (seq: number[]) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const seqRef = useRef<number[]>(value);
  const [drawing, setDrawing] = useState(false);
  const [cursor, setCursor] = useState<[number, number] | null>(null);
  if (!drawing) seqRef.current = value;

  const pt = (e: PointerEvent): [number, number] => {
    const r = svg.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 300, ((e.clientY - r.top) / r.height) * 300];
  };
  const hit = ([x, y]: [number, number]) => {
    for (let i = 1; i <= 9; i++) {
      const [a, b] = POS(i);
      if ((a - x) ** 2 + (b - y) ** 2 < 36 * 36) return i;
    }
    return 0;
  };
  const extend = (p: [number, number]) => {
    const h = hit(p);
    if (h && !seqRef.current.includes(h)) {
      seqRef.current = addDot(seqRef.current, h);
      onChange(seqRef.current);
    }
    setCursor(p);
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    try {
      svg.current?.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    seqRef.current = [];
    onChange([]);
    setDrawing(true);
    extend(pt(e));
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (drawing) extend(pt(e));
  };
  const up = () => {
    if (!drawing) return;
    setDrawing(false);
    setCursor(null);
    onEnd?.(seqRef.current);
  };

  const seq = drawing ? seqRef.current : value;
  const pts = seq.map(POS);
  const line = pts.map((p) => p.join(",")).join(" ") + (drawing && cursor ? " " + cursor.join(",") : "");
  return (
    <svg ref={svg} className="pgrid" viewBox="0 0 300 300" role="img" aria-label="Pattern grid — drag across the dots to draw"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {seq.length > 0 && <polyline points={line} fill="none" stroke="var(--pink)" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" opacity={0.8} />}
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
        const [x, y] = POS(i);
        const k = seq.indexOf(i);
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={34} fill="transparent" />
            <circle cx={x} cy={y} r={k >= 0 ? 17 : 11} fill={k >= 0 ? "var(--pink)" : "var(--mute)"} />
            {k >= 0 && <text x={x} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={600} fill="#fff" fontFamily="Inter,sans-serif">{k + 1}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function MiniPattern({ value }: { value: string }) {
  const q = value.split("-").map(Number).map(POS);
  return (
    <svg viewBox="0 0 300 300" aria-hidden="true">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
        const [x, y] = POS(i);
        return <circle key={i} cx={x} cy={y} r={16} fill="var(--line)" />;
      })}
      <polyline points={q.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--pink)" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
