const paths: Record<string, string> = {
  equipment: 'M4 3h16v18H4z M8 7h8 M8 11h4 M8 16h.01 M16 16h.01',
  maintenance: 'M14 6a5 5 0 0 0-6 6L3 17l4 4 5-5a5 5 0 0 0 6-6l-4 4-4-4z',
  calibration: 'M12 3v18 M3 12h18 M5 5l14 14 M19 5 5 19 M8 3h8 M8 21h8',
  stock: 'm3 7 9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10 M7 5l10 4',
  document: 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',
  notification: 'M5 16h14l-2-3V9a5 5 0 0 0-10 0v4z M10 20h4',
  health: 'M3 12h4l3-7 4 14 3-7h4',
  shield: 'm12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M8 12l3 3 5-6',
  arrow: 'M5 12h14 M14 7l5 5-5 5',
};

export function Icon({ name }: { name: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] ?? paths.equipment} />
    </svg>
  );
}
