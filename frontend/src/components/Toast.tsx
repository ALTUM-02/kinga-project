import { useEffect, useState } from "react";

export default function Toast() {
  const [msg, setMsg] = useState("");
  const [on, setOn] = useState(false);
  useEffect(() => {
    let t = 0;
    const handler = (e: Event) => {
      setMsg((e as CustomEvent<string>).detail);
      setOn(true);
      window.clearTimeout(t);
      t = window.setTimeout(() => setOn(false), 2400);
    };
    window.addEventListener("kinga-toast", handler);
    return () => {
      window.removeEventListener("kinga-toast", handler);
      window.clearTimeout(t);
    };
  }, []);
  return <div className={"toast" + (on ? " on" : "")} role="status">{msg}</div>;
}
