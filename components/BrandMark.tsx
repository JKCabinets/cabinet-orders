import { BRAND } from "@/lib/brand";
import { MONOGRAM } from "@/lib/brandLogo";

/**
 * The SB seal, for the OMS's own screens (2026-12-31, the rebrand). Under 40 px its two
 * rings close up and the letters go: there it is the disc, one ring and larger letters.
 */
export function BrandMark({ size, className }: { size: number; className?: string }) {
  const small = size < 40;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={BRAND.name} className={className}>
      <circle cx="50" cy="50" r="50" fill="#3a4239" />
      {small ? <circle cx="50" cy="50" r="47.5" fill="none" stroke="#f0ece4" strokeWidth="3.4" />
        : <><circle cx="50" cy="50" r="46" fill="none" stroke="#f0ece4" strokeWidth="2" /><circle cx="50" cy="50" r="41.6" fill="none" stroke="#f0ece4" strokeWidth="0.9" /></>}
      <g transform={small ? "translate(50 50) scale(1.14) translate(-50 -50)" : undefined}>
        {MONOGRAM.map((d, i) => <path key={i} d={d} fill="#ffffff" />)}
      </g>
    </svg>
  );
}
