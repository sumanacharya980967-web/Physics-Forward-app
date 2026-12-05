import React from 'react';
import { ToolkitDiagramTemplateKey } from '../../types';

interface ToolkitDiagramSvgProps {
  templateKey?: ToolkitDiagramTemplateKey;
  title: string;
  altText: string;
  highContrast?: boolean;
  className?: string;
}

export const ToolkitDiagramSvg: React.FC<ToolkitDiagramSvgProps> = ({
  templateKey,
  title,
  altText,
  highContrast = false,
  className = 'w-full h-full'
}) => {
  const bg = highContrast ? '#000000' : '#0f172a';
  const strokeMain = highContrast ? '#ffffff' : '#e2e8f0';
  const accent = '#FF9933';
  const raySecondary = highContrast ? '#fde047' : '#38bdf8';
  const muted = highContrast ? '#d4d4d4' : '#94a3b8';

  if (templateKey === 'convex_lens_rays') {
    return (
      <svg viewBox="0 0 600 300" role="img" aria-label={altText} className={className}>
        <title>{title}</title>
        <rect width="600" height="300" rx="16" fill={bg} />
        {/* Principal Axis */}
        <line x1="30" y1="150" x2="570" y2="150" stroke={muted} strokeWidth="1.5" strokeDasharray="6 4" />
        {/* Convex Lens */}
        <path d="M 300 45 Q 325 150 300 255 Q 275 150 300 45 Z" fill="#38bdf8" fillOpacity="0.18" stroke={raySecondary} strokeWidth="2.5" />
        <line x1="300" y1="40" x2="300" y2="260" stroke={raySecondary} strokeWidth="1" strokeDasharray="3 3" />
        {/* Focal Points & 2F */}
        <circle cx="210" cy="150" r="3.5" fill={accent} />
        <text x="204" y="170" fill={accent} fontSize="12" fontWeight="bold">F₁</text>
        <circle cx="120" cy="150" r="3.5" fill={muted} />
        <text x="110" y="170" fill={muted} fontSize="12" fontWeight="bold">2F₁</text>
        <circle cx="390" cy="150" r="3.5" fill={accent} />
        <text x="386" y="170" fill={accent} fontSize="12" fontWeight="bold">F₂</text>
        <circle cx="480" cy="150" r="3.5" fill={muted} />
        <text x="472" y="170" fill={muted} fontSize="12" fontWeight="bold">2F₂</text>
        {/* Object Arrow */}
        <line x1="150" y1="150" x2="150" y2="85" stroke={strokeMain} strokeWidth="3.5" />
        <polygon points="150,78 144,90 156,90" fill={strokeMain} />
        <text x="135" y="70" fill={strokeMain} fontSize="12" fontWeight="bold">Object</text>
        {/* Ray 1: Parallel then through F2 */}
        <polyline points="150,85 300,85 510,237" fill="none" stroke={accent} strokeWidth="2.2" />
        {/* Ray 2: Through Optical Center O */}
        <line x1="150" y1="85" x2="510" y2="241" stroke={raySecondary} strokeWidth="2.2" />
        {/* Inverted Real Image */}
        <line x1="470" y1="150" x2="470" y2="220" stroke="#34d399" strokeWidth="3.5" />
        <polygon points="470,226 464,214 476,214" fill="#34d399" />
        <text x="448" y="246" fill="#34d399" fontSize="12" fontWeight="bold">Real Image</text>
        <text x="295" y="168" fill={strokeMain} fontSize="11" fontWeight="bold">O</text>
      </svg>
    );
  }

  if (templateKey === 'circuit_ohms') {
    return (
      <svg viewBox="0 0 600 300" role="img" aria-label={altText} className={className}>
        <title>{title}</title>
        <rect width="600" height="300" rx="16" fill={bg} />
        {/* Circuit loop */}
        <polyline points="120,130 120,70 250,70" fill="none" stroke={strokeMain} strokeWidth="2.8" />
        <polyline points="350,70 480,70 480,220 120,220 120,170" fill="none" stroke={strokeMain} strokeWidth="2.8" />
        {/* Battery Cell */}
        <line x1="95" y1="130" x2="145" y2="130" stroke={accent} strokeWidth="4" />
        <line x1="108" y1="145" x2="132" y2="145" stroke={strokeMain} strokeWidth="3" />
        <line x1="95" y1="158" x2="145" y2="158" stroke={accent} strokeWidth="4" />
        <line x1="108" y1="170" x2="132" y2="170" stroke={strokeMain} strokeWidth="3" />
        <text x="58" y="155" fill={accent} fontSize="13" fontWeight="bold">V (EMF)</text>
        {/* Resistor zig-zag */}
        <polyline
          points="250,70 262,54 278,86 294,54 310,86 326,54 340,86 350,70"
          fill="none"
          stroke={accent}
          strokeWidth="3"
        />
        <text x="275" y="42" fill={accent} fontSize="13" fontWeight="bold">R (Ω)</text>
        {/* Ammeter in series */}
        <circle cx="480" cy="145" r="22" fill={bg} stroke={raySecondary} strokeWidth="2.5" />
        <text x="474" y="150" fill={raySecondary} fontSize="15" fontWeight="bold">A</text>
        {/* Voltmeter in parallel across R */}
        <polyline points="235,70 235,140 365,140 365,70" fill="none" stroke={muted} strokeWidth="1.8" strokeDasharray="4 3" />
        <circle cx="300" cy="140" r="20" fill={bg} stroke="#34d399" strokeWidth="2.5" />
        <text x="294" y="145" fill="#34d399" fontSize="15" fontWeight="bold">V</text>
        {/* Current Arrow */}
        <polygon points="205,70 192,64 192,76" fill={raySecondary} />
        <text x="175" y="55" fill={raySecondary} fontSize="12" fontWeight="bold">I = V / R</text>
        <text x="235" y="255" fill={muted} fontSize="12">Conventional Current Flow (+ → −)</text>
      </svg>
    );
  }

  if (templateKey === 'projectile_trajectory') {
    return (
      <svg viewBox="0 0 600 300" role="img" aria-label={altText} className={className}>
        <title>{title}</title>
        <rect width="600" height="300" rx="16" fill={bg} />
        {/* Axes */}
        <line x1="70" y1="245" x2="555" y2="245" stroke={strokeMain} strokeWidth="2" />
        <line x1="70" y1="245" x2="70" y2="35" stroke={strokeMain} strokeWidth="2" />
        <text x="545" y="264" fill={muted} fontSize="12">x</text>
        <text x="54" y="42" fill={muted} fontSize="12">y</text>
        {/* Parabolic path */}
        <path d="M 70 245 Q 290 20 510 245" fill="none" stroke={accent} strokeWidth="3" />
        {/* Initial velocity vector */}
        <line x1="70" y1="245" x2="145" y2="155" stroke={raySecondary} strokeWidth="2.8" />
        <polygon points="150,149 138,154 146,162" fill={raySecondary} />
        <text x="115" y="145" fill={raySecondary} fontSize="13" fontWeight="bold">u</text>
        <text x="108" y="232" fill={strokeMain} fontSize="12">θ</text>
        {/* Max height H */}
        <line x1="290" y1="132" x2="290" y2="245" stroke="#34d399" strokeWidth="2" strokeDasharray="5 4" />
        <text x="298" y="185" fill="#34d399" fontSize="12" fontWeight="bold">H = u²sin²θ / 2g</text>
        {/* Top velocity horizontal */}
        <line x1="290" y1="132" x2="350" y2="132" stroke={raySecondary} strokeWidth="2.5" />
        <polygon points="356,132 346,127 346,137" fill={raySecondary} />
        <text x="296" y="118" fill={raySecondary} fontSize="11">vₓ = u cosθ, vᵧ = 0</text>
        {/* Range */}
        <text x="255" y="274" fill={accent} fontSize="12" fontWeight="bold">Range R = u²sin2θ / g</text>
      </svg>
    );
  }

  if (templateKey === 'inclined_plane_fbd') {
    return (
      <svg viewBox="0 0 600 300" role="img" aria-label={altText} className={className}>
        <title>{title}</title>
        <rect width="600" height="300" rx="16" fill={bg} />
        {/* Incline triangle */}
        <polygon points="100,245 500,245 500,90" fill="#1e293b" stroke={strokeMain} strokeWidth="2.5" />
        <text x="165" y="234" fill={accent} fontSize="13" fontWeight="bold">θ</text>
        {/* Block on incline */}
        <g transform="translate(310 163) rotate(-21.2)">
          <rect x="-32" y="-36" width="64" height="36" rx="4" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="2.5" />
          <text x="-8" y="-14" fill={strokeMain} fontSize="13" fontWeight="bold">m</text>
          {/* Normal Force */}
          <line x1="0" y1="-36" x2="0" y2="-102" stroke="#34d399" strokeWidth="2.5" />
          <polygon points="0,-108 -5,-98 5,-98" fill="#34d399" />
          <text x="10" y="-88" fill="#34d399" fontSize="12" fontWeight="bold">N = mg cosθ</text>
          {/* Friction up incline */}
          <line x1="32" y1="-12" x2="95" y2="-12" stroke={raySecondary} strokeWidth="2.5" />
          <polygon points="102,-12 92,-17 92,-7" fill={raySecondary} />
          <text x="65" y="-22" fill={raySecondary} fontSize="12" fontWeight="bold">f</text>
          {/* Component mg sinθ down incline */}
          <line x1="-32" y1="-12" x2="-98" y2="-12" stroke="#f472b6" strokeWidth="2.5" />
          <polygon points="-104,-12 -94,-17 -94,-7" fill="#f472b6" />
          <text x="-148" y="-20" fill="#f472b6" fontSize="12" fontWeight="bold">mg sinθ</text>
        </g>
        {/* Gravity vertically down */}
        <line x1="316" y1="148" x2="316" y2="236" stroke={strokeMain} strokeWidth="2.5" />
        <polygon points="316,242 311,232 321,232" fill={strokeMain} />
        <text x="326" y="218" fill={strokeMain} fontSize="12" fontWeight="bold">mg</text>
      </svg>
    );
  }

  if (templateKey === 'wave_transverse') {
    return (
      <svg viewBox="0 0 600 300" role="img" aria-label={altText} className={className}>
        <title>{title}</title>
        <rect width="600" height="300" rx="16" fill={bg} />
        <line x1="40" y1="150" x2="560" y2="150" stroke={muted} strokeWidth="1.5" strokeDasharray="5 4" />
        <path
          d="M 60 150 Q 115 45 170 150 T 280 150 T 390 150 T 500 150"
          fill="none"
          stroke={accent}
          strokeWidth="3.2"
        />
        {/* Crest & Trough */}
        <circle cx="115" cy="98" r="4" fill="#34d399" />
        <text x="95" y="82" fill="#34d399" fontSize="12" fontWeight="bold">Crest</text>
        <circle cx="225" cy="202" r="4" fill="#f472b6" />
        <text x="202" y="224" fill="#f472b6" fontSize="12" fontWeight="bold">Trough</text>
        {/* Amplitude */}
        <line x1="335" y1="150" x2="335" y2="98" stroke={raySecondary} strokeWidth="2.2" />
        <text x="342" y="130" fill={raySecondary} fontSize="12" fontWeight="bold">Amplitude (A)</text>
        {/* Wavelength */}
        <line x1="115" y1="54" x2="335" y2="54" stroke={strokeMain} strokeWidth="2" />
        <line x1="115" y1="48" x2="115" y2="60" stroke={strokeMain} strokeWidth="2" />
        <line x1="335" y1="48" x2="335" y2="60" stroke={strokeMain} strokeWidth="2" />
        <text x="180" y="42" fill={strokeMain} fontSize="12" fontWeight="bold">Wavelength (λ)</text>
        <text x="215" y="268" fill={muted} fontSize="12">Wave Speed v = f λ</text>
      </svg>
    );
  }

  // Electromagnetic induction or fallback clean schematic
  return (
    <svg viewBox="0 0 600 300" role="img" aria-label={altText} className={className}>
      <title>{title}</title>
      <rect width="600" height="300" rx="16" fill={bg} />
      {/* Magnet */}
      <rect x="75" y="118" width="60" height="64" fill="#dc2626" stroke={strokeMain} strokeWidth="2" />
      <rect x="135" y="118" width="60" height="64" fill="#2563eb" stroke={strokeMain} strokeWidth="2" />
      <text x="98" y="156" fill="#ffffff" fontSize="16" fontWeight="bold">N</text>
      <text x="158" y="156" fill="#ffffff" fontSize="16" fontWeight="bold">S</text>
      <line x1="205" y1="150" x2="265" y2="150" stroke={accent} strokeWidth="3" />
      <polygon points="272,150 260,144 260,156" fill={accent} />
      <text x="208" y="136" fill={accent} fontSize="12" fontWeight="bold">v (Motion)</text>
      {/* Solenoid Coil */}
      {[0, 1, 2, 3, 4].map(i => (
        <ellipse
          key={i}
          cx={330 + i * 24}
          cy={150}
          rx={14}
          ry={58}
          fill="none"
          stroke={raySecondary}
          strokeWidth="3"
        />
      ))}
      <polyline points="330,208 330,250 480,250 480,190" fill="none" stroke={strokeMain} strokeWidth="2" />
      <circle cx="480" cy="175" r="20" fill={bg} stroke="#34d399" strokeWidth="2.5" />
      <text x="473" y="180" fill="#34d399" fontSize="14" fontWeight="bold">G</text>
      <text x="285" y="65" fill={strokeMain} fontSize="13" fontWeight="bold">ε = -N dΦ_B / dt (Faraday-Lenz Law)</text>
    </svg>
  );
};
