export function Logo({ size = "1.5rem" }: { size?: string }) {
  return (
    <span className="logo" style={{ fontSize: size }}>
      DB<span>STYLE</span>
    </span>
  );
}
