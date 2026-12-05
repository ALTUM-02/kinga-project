/* Lets the Password / Pattern pages hand their secret to the game without storing it anywhere. */
let pending: { mode: "password" | "pattern"; value: string } | null = null;
export const sendToGame = (mode: "password" | "pattern", value: string) => {
  pending = { mode, value };
};
export const takeForGame = () => {
  const p = pending;
  pending = null;
  return p;
};
