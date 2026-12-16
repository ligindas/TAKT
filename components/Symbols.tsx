export function Mark() {
  return (
    <svg aria-hidden="true" className="mark" viewBox="0 0 35 26">
      <path d="M4 1H34L31 8H21L15 25H6L12 8H1Z" />
    </svg>
  );
}
export function Arrow({ direction = "up" }: { direction?: string }) {
  return (
    <svg aria-hidden="true" className={direction} viewBox="0 0 24 24">
      <path d="M2 12H21M12 3l9 9-9 9" />
    </svg>
  );
}
export function Label({
  n,
  children,
}: {
  n: string;
  children: React.ReactNode;
}) {
  return (
    <div className="head">
      <b aria-hidden="true">{n}</b>
      <h2>{children}</h2>
    </div>
  );
}
