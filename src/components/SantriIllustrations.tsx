import React from 'react';

interface MiniPutraProps {
  x: number;
  y: number;
  scale?: number;
  kokoColor: string;
  sarungColor: string;
  kitabColor: string;
  stepClass: string;
}

const MiniSantriPutra: React.FC<MiniPutraProps> = ({
  x,
  y,
  scale = 1,
  kokoColor,
  sarungColor,
  kitabColor,
  stepClass,
}) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    <g className={stepClass}>
      {/* Ground shadow */}
      <ellipse cx="32" cy="112" rx="18" ry="4" fill="#022C22" opacity="0.28" />
      {/* Feet / Sandal */}
      <ellipse cx="24" cy="109" rx="6" ry="3" fill="#451A03" />
      <ellipse cx="40" cy="109" rx="6" ry="3" fill="#451A03" />
      {/* Sarung */}
      <path d="M16 74H48L51 106H13L16 74Z" fill={sarungColor} />
      <path d="M15 84H49" stroke="#FDE68A" strokeWidth="1.8" />
      <path d="M14 95H50" stroke="#FDE68A" strokeWidth="1.3" strokeDasharray="4 3" />
      {/* Baju Koko */}
      <path d="M14 78C14 57 21 48 32 48C43 48 50 57 50 78Z" fill={kokoColor} />
      <path d="M26 49L32 58L38 49" fill="none" stroke="#FBBF24" strokeWidth="1.8" />
      {/* Neck & Head */}
      <rect x="27" y="42" width="10" height="8" rx="4" fill="#F6C8A4" />
      <rect x="17" y="16" width="30" height="29" rx="14.5" fill="#FAD4B4" />
      {/* Peci Hitam-Emas */}
      <path d="M17 22C17 11 22 6 32 6C42 6 47 11 47 22L46 25C36 22 28 22 18 25Z" fill="#111827" />
      <path d="M18 22C28 19 36 19 46 22" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
      {/* Eyes + Smile */}
      <g className="animate-santri-blink">
        <circle cx="26" cy="30" r="2.2" fill="#1F2937" />
        <circle cx="38" cy="30" r="2.2" fill="#1F2937" />
        <circle cx="26.7" cy="29.3" r="0.8" fill="#FFFFFF" />
        <circle cx="38.7" cy="29.3" r="0.8" fill="#FFFFFF" />
      </g>
      <ellipse cx="22" cy="34" rx="2.6" ry="1.4" fill="#FB7185" opacity="0.55" />
      <ellipse cx="42" cy="34" rx="2.6" ry="1.4" fill="#FB7185" opacity="0.55" />
      <path d="M27 37C30 41 34 41 37 37" stroke="#991B1B" strokeWidth="1.9" strokeLinecap="round" fill="none" />
      {/* Waving / Walking Arm + Kitab */}
      <path d="M48 59C55 56 58 49 56 42" stroke={kokoColor} strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="56" cy="40" r="3.5" fill="#FAD4B4" />
      {/* Kitab */}
      <g transform="translate(4, 52) rotate(-8)">
        <rect x="0" y="0" width="16" height="20" rx="2.5" fill={kitabColor} stroke="#FEF08A" strokeWidth="1.4" />
        <rect x="2.5" y="2.5" width="11" height="15" rx="1.5" fill="#FFFBEB" />
        <line x1="5" y1="7" x2="11" y2="7" stroke="#059669" strokeWidth="1.4" strokeLinecap="round" />
        <line x1="5" y1="11" x2="10" y2="11" stroke="#F59E0B" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="2" cy="10" r="3" fill="#FAD4B4" />
      </g>
    </g>
  </g>
);

interface MiniPutriProps {
  x: number;
  y: number;
  scale?: number;
  hijabColor: string;
  gamisColor: string;
  kitabColor: string;
  stepClass: string;
}

const MiniSantriPutri: React.FC<MiniPutriProps> = ({
  x,
  y,
  scale = 1,
  hijabColor,
  gamisColor,
  kitabColor,
  stepClass,
}) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    <g className={stepClass}>
      {/* Ground shadow */}
      <ellipse cx="32" cy="112" rx="18" ry="4" fill="#022C22" opacity="0.28" />
      {/* Shoes */}
      <ellipse cx="24" cy="109" rx="5.5" ry="2.8" fill="#374151" />
      <ellipse cx="40" cy="109" rx="5.5" ry="2.8" fill="#374151" />
      {/* Gamis */}
      <path d="M16 58C16 50 23 46 32 46C41 46 48 50 48 58L52 106H12L16 58Z" fill={gamisColor} />
      <path d="M14 94C24 98 40 98 50 94" stroke="#FDE68A" strokeWidth="1.6" />
      {/* Hijab Drape */}
      <path d="M13 30C13 13 21 6 32 6C43 6 51 13 51 30L54 62C46 68 39 71 32 71C25 71 18 68 10 62Z" fill={hijabColor} />
      <path d="M18 29C18 18 23 12 32 12C41 12 46 18 46 29C46 40 41 46 32 46C23 46 18 40 18 29Z" fill="#065F46" stroke="#FBBF24" strokeWidth="1.6" />
      {/* Face */}
      <ellipse cx="32" cy="29" rx="12.5" ry="13.5" fill="#FAD4B4" />
      {/* Eyes + Smile */}
      <g className="animate-santri-blink">
        <circle cx="27" cy="28" r="2.1" fill="#1F2937" />
        <circle cx="37" cy="28" r="2.1" fill="#1F2937" />
        <circle cx="27.6" cy="27.4" r="0.75" fill="#FFFFFF" />
        <circle cx="37.6" cy="27.4" r="0.75" fill="#FFFFFF" />
      </g>
      <ellipse cx="23" cy="32.5" rx="2.5" ry="1.4" fill="#FB7185" opacity="0.6" />
      <ellipse cx="41" cy="32.5" rx="2.5" ry="1.4" fill="#FB7185" opacity="0.6" />
      <path d="M27.5 36C30 39.5 34 39.5 36.5 36" stroke="#991B1B" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      {/* Brooch */}
      <circle cx="32" cy="54" r="2.3" fill="#FDE047" stroke="#B45309" strokeWidth="0.9" />
      {/* Arm & Kitab */}
      <path d="M48 60C54 57 57 51 55 44" stroke={gamisColor} strokeWidth="5" strokeLinecap="round" />
      <circle cx="55" cy="42" r="3.2" fill="#FAD4B4" />
      <g transform="translate(5, 53) rotate(-8)">
        <rect x="0" y="0" width="16" height="20" rx="2.5" fill={kitabColor} stroke="#FEF08A" strokeWidth="1.4" />
        <rect x="2.5" y="2.5" width="11" height="15" rx="1.5" fill="#FFFBEB" />
        <path d="M8 6L9.5 9L12.5 9.4L10.2 11.4L10.8 14.3L8 12.8L5.2 14.3L5.8 11.4L3.5 9.4L6.5 9Z" fill="#F59E0B" />
        <circle cx="2" cy="10" r="2.8" fill="#FAD4B4" />
      </g>
    </g>
  </g>
);

export const SantriPutraGroupSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 320 155"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Animasi rombongan santri putra berjalan beriringan menuju madrasah untuk belajar"
  >
    <defs>
      <linearGradient id="putraSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#065F46" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#022C22" stopOpacity="0.85" />
      </linearGradient>
    </defs>

    {/* Backdrop */}
    <rect x="2" y="2" width="316" height="151" rx="14" fill="url(#putraSky)" stroke="#FBBF24" strokeOpacity="0.35" strokeWidth="1.5" />

    {/* Madrasah Dome Silhouette at Destination (Right) */}
    <g opacity="0.9">
      <path d="M276 34C276 23 288 18 288 12C288 18 300 23 300 34Z" fill="#FBBF24" />
      <rect x="266" y="34" width="44" height="82" rx="3" fill="#064E3B" stroke="#FDE68A" strokeWidth="1.2" />
      <path d="M280 116V84C280 78 296 78 296 84V116Z" fill="#FDE68A" opacity="0.85" />
      <circle cx="274" cy="52" r="3" fill="#FBBF24" />
      <circle cx="302" cy="52" r="3" fill="#FBBF24" />
    </g>

    {/* Sparkles */}
    <path className="animate-santri-twinkle" d="M26 22L28.5 27.5L34 30L28.5 32.5L26 38L23.5 32.5L18 30L23.5 27.5Z" fill="#FDE047" />
    <path className="animate-santri-twinkle-delay" d="M168 16L170 20.5L174.5 22.5L170 24.5L168 29L166 24.5L161.5 22.5L166 20.5Z" fill="#FBBF24" />
    <circle className="animate-santri-twinkle" cx="238" cy="24" r="2.5" fill="#6EE7B7" />

    {/* Ground & Animated Walking Path */}
    <rect x="8" y="114" width="304" height="32" rx="6" fill="#064E3B" opacity="0.7" />
    <line
      x1="14"
      y1="130"
      x2="306"
      y2="130"
      stroke="#FBBF24"
      strokeOpacity="0.6"
      strokeWidth="2.2"
      strokeDasharray="10 8"
      className="animate-santri-path"
    />

    {/* Rombongan 4 Santri Putra Berjalan Bersama */}
    <g className="animate-santri-march">
      <MiniSantriPutra
        x={12}
        y={28}
        scale={0.78}
        kokoColor="#059669"
        sarungColor="#92400E"
        kitabColor="#D97706"
        stepClass="animate-santri-step-1"
      />
      <MiniSantriPutra
        x={68}
        y={22}
        scale={0.85}
        kokoColor="#0D9488"
        sarungColor="#B45309"
        kitabColor="#047857"
        stepClass="animate-santri-step-2"
      />
      <MiniSantriPutra
        x={126}
        y={25}
        scale={0.82}
        kokoColor="#10B981"
        sarungColor="#78350F"
        kitabColor="#B45309"
        stepClass="animate-santri-step-3"
      />
      <MiniSantriPutra
        x={186}
        y={18}
        scale={0.9}
        kokoColor="#047857"
        sarungColor="#D97706"
        kitabColor="#065F46"
        stepClass="animate-santri-step-4"
      />
    </g>
  </svg>
);

export const SantriPutriGroupSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 320 155"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Animasi rombongan santri putri berjalan beriringan menuju madrasah untuk belajar"
  >
    <defs>
      <linearGradient id="putriSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#065F46" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#022C22" stopOpacity="0.85" />
      </linearGradient>
    </defs>

    {/* Backdrop */}
    <rect x="2" y="2" width="316" height="151" rx="14" fill="url(#putriSky)" stroke="#FBBF24" strokeOpacity="0.35" strokeWidth="1.5" />

    {/* Madrasah Dome Silhouette at Destination (Right) */}
    <g opacity="0.9">
      <path d="M276 34C276 23 288 18 288 12C288 18 300 23 300 34Z" fill="#FBBF24" />
      <rect x="266" y="34" width="44" height="82" rx="3" fill="#064E3B" stroke="#FDE68A" strokeWidth="1.2" />
      <path d="M280 116V84C280 78 296 78 296 84V116Z" fill="#FDE68A" opacity="0.85" />
      <circle cx="274" cy="52" r="3" fill="#FBBF24" />
      <circle cx="302" cy="52" r="3" fill="#FBBF24" />
    </g>

    {/* Sparkles */}
    <path className="animate-santri-twinkle-delay" d="M28 20L30.5 25.5L36 28L30.5 30.5L28 36L25.5 30.5L20 28L25.5 25.5Z" fill="#FBBF24" />
    <path className="animate-santri-twinkle" d="M174 17L176 21.5L180.5 23.5L176 25.5L174 30L172 25.5L167.5 23.5L172 21.5Z" fill="#FDE047" />
    <circle className="animate-santri-twinkle-delay" cx="236" cy="25" r="2.5" fill="#FCD34D" />

    {/* Ground & Animated Walking Path */}
    <rect x="8" y="114" width="304" height="32" rx="6" fill="#064E3B" opacity="0.7" />
    <line
      x1="14"
      y1="130"
      x2="306"
      y2="130"
      stroke="#FBBF24"
      strokeOpacity="0.6"
      strokeWidth="2.2"
      strokeDasharray="10 8"
      className="animate-santri-path"
    />

    {/* Rombongan 4 Santri Putri Berjalan Bersama */}
    <g className="animate-santri-march">
      <MiniSantriPutri
        x={12}
        y={28}
        scale={0.78}
        hijabColor="#10B981"
        gamisColor="#064E3B"
        kitabColor="#D97706"
        stepClass="animate-santri-step-2"
      />
      <MiniSantriPutri
        x={68}
        y={22}
        scale={0.85}
        hijabColor="#D97706"
        gamisColor="#065F46"
        kitabColor="#059669"
        stepClass="animate-santri-step-4"
      />
      <MiniSantriPutri
        x={126}
        y={25}
        scale={0.82}
        hijabColor="#0D9488"
        gamisColor="#047857"
        kitabColor="#B45309"
        stepClass="animate-santri-step-1"
      />
      <MiniSantriPutri
        x={186}
        y={18}
        scale={0.9}
        hijabColor="#059669"
        gamisColor="#064E3B"
        kitabColor="#D97706"
        stepClass="animate-santri-step-3"
      />
    </g>
  </svg>
);
