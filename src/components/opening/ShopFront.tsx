import { shopSign } from "@/lib/opening/shopSign";

import type { ShopFrontProps } from "@/types/opening";

const INK = "#0f1c33";
const LIGHT = "#ffe3a6";
const scallop = (x: number) => `M${x} 78h46v44a23 23 0 0 1-46 0z`;

/** The owner's shop with its name on the sign: first with the inauguration ribbon, then lit and open. */
export function ShopFront({ name, color, open = false, className = "" }: ShopFrontProps) {
  const sign = shopSign(name);
  const firstLine = sign.lines.length > 1 ? 40 : 45 + sign.size / 3;

  return (
    <svg viewBox="0 0 350 320" role="img" aria-label={open ? `${name}, con el letrero de abierto` : `${name}, con su listón de inauguración`} className={className}>
      {open ? null : <rect y="314" width="350" height="6" rx="3" fill="#ffffff" fillOpacity="0.35" />}
      <rect x="30" y="80" width="290" height={open ? 240 : 236} fill="#ffffff" />
      <rect x="30" y="276" width="290" height={open ? 44 : 40} fill={color} fillOpacity="0.16" />

      <rect x="48" y="156" width="138" height="96" rx="6" fill={open ? LIGHT : "#ffffff"} />
      <rect x="48" y="156" width="138" height="96" rx="6" fill={open ? "none" : color} fillOpacity="0.14" stroke={INK} strokeWidth="5" />
      <path d="M117 156v96" stroke={INK} strokeWidth="4" />
      <rect x="40" y="250" width="154" height="11" rx="4" fill={INK} />

      <path d={`M212 ${open ? 320 : 316}V152a6 6 0 0 1 6-6h76a6 6 0 0 1 6 6v${open ? 168 : 164}z`} fill={INK} />
      {open ? (
        <path d="M220 320V158a4 4 0 0 1 4-4h64a4 4 0 0 1 4 4v162z" fill={LIGHT} />
      ) : (
        <>
          <rect x="224" y="160" width="64" height="92" rx="4" fill={color} fillOpacity="0.5" />
          <circle cx="286" cy="272" r="4.5" fill="#ffffff" />
        </>
      )}

      <path d={[14, 106, 198, 290].map(scallop).join("")} fill={INK} />
      <path d={[60, 152, 244].map(scallop).join("")} fill="#ffffff" stroke={INK} strokeWidth="3" />

      <rect x="34" y="10" width="282" height="70" rx="10" fill="#ffffff" stroke={INK} strokeWidth="4" />
      <text textAnchor="middle" fontSize={sign.size} fontWeight="800" letterSpacing="-0.6" fill={INK}>
        {sign.lines.map((line, index) => (
          <tspan key={line} x="175" y={firstLine + index * 26}>{line}</tspan>
        ))}
      </text>

      {open ? (
        <g className="animate-sign-sway" style={{ transformOrigin: "117px 164px" }}>
          <path d="M117 164l-40 24M117 164l40 24" stroke={INK} strokeWidth="3" />
          <rect x="58" y="186" width="118" height="42" rx="8" fill="#0b7a55" stroke="#ffffff" strokeWidth="3" />
          <text x="117" y="214" textAnchor="middle" fontSize="22" fontWeight="800" letterSpacing="1.2" fill="#ffffff">ABIERTO</text>
        </g>
      ) : (
        <g>
          <path d="M22 210q153 26 306 0v22q-153 26-306 0z" fill="#e8a33d" />
          <path d="M170 238l-26 60 16-6 8 15 16-58zM180 238l26 60-16-6-8 15-16-58z" fill="#c07f22" />
          <path d="M175 232c-24-38-62-34-60-10 2 22 38 24 60 10zM175 232c24-38 62-34 60-10-2 22-38 24-60 10z" fill="#e8a33d" stroke="#c07f22" strokeWidth="3" strokeLinejoin="round" />
          <rect x="163" y="218" width="24" height="26" rx="8" fill="#c07f22" />
        </g>
      )}
    </svg>
  );
}
