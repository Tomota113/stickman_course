import type { TrapKind, WeaponKind } from '../game/types';

export function StickRushLogo({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 380 124"
      className={className}
      role="img"
      aria-label="Stick Rush"
    >
      {/* Dynamic Flash-animation ink slash behind lettering */}
      <path
        d="M14 94 C 95 72, 210 66, 366 78 L 352 94 C 224 85, 114 91, 22 108 Z"
        fill="#E11D48"
      />
      {/* Sprinting & kicking stickman emblem integrated with the logo */}
      <g transform="translate(26, 16)" stroke="#141418" strokeLinecap="round" strokeLinejoin="round">
        {/* Flowing crimson scarf */}
        <path d="M22 28 Q 4 24 -8 32" stroke="#E11D48" strokeWidth="5" fill="none" />
        <path d="M22 28 Q 2 34 -12 40" stroke="#E11D48" strokeWidth="3.5" fill="none" />
        {/* Head */}
        <circle cx="30" cy="14" r="10" fill="#141418" />
        {/* Torso & flying kick pose */}
        <path d="M27 24 L 18 48" strokeWidth="5.2" />
        {/* Kicking leg */}
        <path d="M18 48 L 36 44 L 54 34" strokeWidth="5" fill="none" />
        {/* Trailing leg */}
        <path d="M18 48 L 8 62 L 0 74" strokeWidth="4.6" fill="none" />
        {/* Arms */}
        <path d="M24 30 L 42 26" strokeWidth="4.5" fill="none" />
        <path d="M24 30 L 10 40" strokeWidth="4.5" fill="none" />
        {/* Impact smear crescent */}
        <path
          d="M48 16 Q 64 32 48 52"
          stroke="#E11D48"
          strokeWidth="4.5"
          fill="none"
        />
      </g>

      {/* Bold hand-inked kinetic title lockup */}
      <text
        x="96"
        y="56"
        fill="#141418"
        stroke="#FAF7F0"
        strokeWidth="6"
        paintOrder="stroke fill"
        fontFamily="'Bricolage Grotesque', sans-serif"
        fontWeight="800"
        fontSize="50"
        letterSpacing="-1.5"
      >
        STICK
      </text>
      <text
        x="114"
        y="102"
        fill="#141418"
        stroke="#FAF7F0"
        strokeWidth="6"
        paintOrder="stroke fill"
        fontFamily="'Bricolage Grotesque', sans-serif"
        fontWeight="800"
        fontSize="52"
        letterSpacing="-1.5"
      >
        RUSH
      </text>
      {/* Impact star spark */}
      <path
        d="M312 24 L317 34 L328 32 L320 40 L326 50 L315 45 L306 53 L309 42 L299 36 L310 35 Z"
        fill="#F59E0B"
        stroke="#141418"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrapIcon({ kind, className = 'w-7 h-7' }: { kind: TrapKind; className?: string }) {
  if (kind === 'bomb') {
    return (
      <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
        <circle cx="13" cy="17" r="8.5" fill="#141418" stroke="#141418" strokeWidth="2" />
        <circle cx="10.5" cy="14.5" r="2.2" fill="#FAF7F0" opacity="0.65" />
        <path d="M16 9 Q 20 4 23 6" stroke="#141418" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <circle cx="23.5" cy="6.5" r="3" fill="#F59E0B" stroke="#141418" strokeWidth="1.2" />
      </svg>
    );
  }
  if (kind === 'bear_trap') {
    return (
      <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
        <rect x="3" y="18" width="22" height="5" rx="1" fill="#B91C1C" stroke="#141418" strokeWidth="2" />
        <path
          d="M4 18 L 8 10 L 11 18 L 14 11 L 17 18 L 20 10 L 24 18"
          fill="none"
          stroke="#141418"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'spring') {
    return (
      <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
        <path
          d="M7 24 L 21 20 L 7 16 L 21 12"
          fill="none"
          stroke="#141418"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="4" y="6" width="20" height="6" rx="1" fill="#2563EB" stroke="#141418" strokeWidth="2" />
      </svg>
    );
  }
  if (kind === 'shuriken') {
    return (
      <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
        <path
          d="M14 2 L17.5 10.5 L26 14 L17.5 17.5 L14 26 L10.5 17.5 L2 14 L10.5 10.5 Z"
          fill="#141418"
          stroke="#141418"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="14" r="3.2" fill="#E11D48" stroke="#FAF7F0" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <ellipse cx="14" cy="18" rx="11" ry="5" fill="#141418" />
      <ellipse cx="10.5" cy="17" rx="3.4" ry="1.3" fill="#FAF7F0" opacity="0.7" />
      <circle cx="19" cy="11" r="2.2" fill="#141418" />
      <circle cx="12" cy="9" r="1.6" fill="#141418" />
    </svg>
  );
}

export function StickmanAvatar({
  bodyColor,
  scarfColor,
  headStyle,
  className = 'w-7 h-7',
}: {
  bodyColor: string;
  scarfColor: string;
  headStyle: 'hollow' | 'solid';
  className?: string;
}) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M12 19 Q 5 18 2 22" stroke={scarfColor} strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle
        cx="17"
        cy="12"
        r="7.5"
        fill={headStyle === 'solid' ? bodyColor : '#FAF7F0'}
        stroke={bodyColor}
        strokeWidth="3"
      />
      <line x1="10" y1="10" x2="24" y2="10" stroke={scarfColor} strokeWidth="2.6" strokeLinecap="round" />
      <line x1="17" y1="19.5" x2="15" y2="29" stroke={bodyColor} strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function WeaponIcon({ kind, className = 'w-6 h-6' }: { kind: WeaponKind; className?: string }) {
  if (kind === 'katana') {
    return (
      <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
        <path d="M5 23 L10 18" stroke="#141418" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M8 16 L12 20" stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M10 18 Q 18 11 24 4" stroke="#E11D48" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <path d="M10.5 17.5 Q 17.5 11.5 23.5 4.5" stroke="#141418" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (kind === 'hammer') {
    return (
      <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
        <line x1="6" y1="23" x2="17" y2="12" stroke="#141418" strokeWidth="3.2" strokeLinecap="round" />
        <g transform="rotate(-45 19 10)">
          <rect x="13" y="4" width="12" height="11" rx="2" fill="#D97706" stroke="#141418" strokeWidth="2.2" />
          <line x1="16" y1="4" x2="16" y2="15" stroke="#FAF7F0" strokeWidth="1.6" />
        </g>
      </svg>
    );
  }
  if (kind === 'cannon') {
    return (
      <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
        <path d="M5 17 L19 11 L21 17 L7 21 Z" fill="#141418" stroke="#141418" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="9" cy="20.5" r="3.5" fill="#B45309" stroke="#141418" strokeWidth="1.8" />
        <circle cx="23.5" cy="11.5" r="2.6" fill="#F59E0B" stroke="#141418" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <line x1="5" y1="22" x2="19" y2="9" stroke="#141418" strokeWidth="2.4" strokeDasharray="3 2" strokeLinecap="round" />
      <path d="M16 6 L23 6 L22 13" fill="none" stroke="#2563EB" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="19" cy="9" r="2.6" fill="#2563EB" stroke="#141418" strokeWidth="1.4" />
    </svg>
  );
}

export function InkCoinIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#F59E0B" stroke="#141418" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="6" fill="#FEF3C7" stroke="#141418" strokeWidth="1.4" />
      <path d="M12 7.5 L13.4 10.6 L16.5 11.2 L14 13.3 L14.7 16.5 L12 14.8 L9.3 16.5 L10 13.3 L7.5 11.2 L10.6 10.6 Z" fill="#E11D48" />
    </svg>
  );
}
