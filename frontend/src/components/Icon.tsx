const PATHS: Record<string, string> = {
  overview: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  email: "M3 6h18v12H3z M3 7l9 6 9-6",
  sms: "M4 5h16v11H9l-5 4z",
  link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1 M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18h2",
  app: "M7 2h10v20H7z M11 18h2",
  file: "M6 2h8l4 4v16H6z M14 2v4h4",
  password: "M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  pattern: "M6 6l6 6 6-6v12 M5 5h2v2H5zM11 5h2v2h-2zM17 5h2v2h-2zM5 11h2v2H5zM11 11h2v2h-2zM17 11h2v2h-2zM5 17h2v2H5zM11 17h2v2h-2zM17 17h2v2h-2z",
  game: "M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z",
  history: "M4 12a8 8 0 1 0 2.4-5.7L4 8.5 M4 4v4.5h4.5 M12 8v4l3 2",
  learn: "M3 8l9-4 9 4-9 4z M7 10v5c3 2 7 2 10 0v-5",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6",
};

export default function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={PATHS[name] ?? ""} />
    </svg>
  );
}

export function Logo() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 2 4 6.5v8.2C4 22.5 9.2 28.3 16 30c6.8-1.7 12-7.5 12-15.3V6.5Z" fill="#ff2e7e" />
      <circle cx="15" cy="15" r="5.2" fill="none" stroke="#fff" strokeWidth="2.4" />
      <path d="m19 19 4.2 4.2" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}
