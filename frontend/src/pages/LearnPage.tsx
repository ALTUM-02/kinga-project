import { useState } from "react";
import { LEARN, QUIZ } from "../lib/content";

export default function LearnPage() {
  const [answers, setAnswers] = useState<Record<number, "scam" | "legit">>({});
  const n = Object.keys(answers).length;
  const right = Object.entries(answers).filter(([i, a]) => QUIZ[Number(i)][1] === a).length;
  return (
    <section>
      <div className="vh">
        <h1>Learn the scams</h1>
        <p>The tricks seen most often in Tanzania and East Africa: how to spot each one and what to do.</p>
      </div>
      <div className="learn">
        {LEARN.map(([t, a, s, d]) => (
          <div className="card" key={t}>
            <h3>{t}</h3>
            <p>{a}</p>
            <p><b>Spot it:</b> {s}</p>
            <p style={{ margin: 0 }}><b>Do this:</b> {d}</p>
          </div>
        ))}
      </div>
      <div className="card quiz">
        <h2>Test yourself: scam or legit?</h2>
        <p className="sub" style={{ marginBottom: 6 }}>Five real-world-style examples. {n > 0 && <span className="score">Score: {right} / {n}</span>}</p>
        {QUIZ.map(([m, ans, why], i) => (
          <div className="q" key={i}>
            <blockquote>{m}</blockquote>
            <div className="actions" style={{ marginTop: 0 }}>
              {(["scam", "legit"] as const).map((a) => (
                <button key={a} type="button" className={"btn" + (answers[i] === a ? "" : " ghost")} onClick={() => setAnswers({ ...answers, [i]: a })}>
                  {a === "scam" ? "Scam" : "Legit"}
                </button>
              ))}
            </div>
            {answers[i] && (
              <p className="fb">
                <b style={{ color: answers[i] === ans ? "var(--safe)" : "var(--pink)" }}>{answers[i] === ans ? "Correct." : `Not quite — it's ${ans}.`}</b> {why}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
