import React from 'react';

const baseProps = {
  'aria-hidden': true,
};

export function FlowerIcon({ size = 22, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <path d="M12 13v8" stroke="#98a376" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M12 18c-3 0-4.5-1.6-4.5-1.6s1.5-1.6 4.5-.8" fill="#98a376" />
      <path d="M12 19c3 0 4.5-1.6 4.5-1.6s-1.5-1.6-4.5-.8" fill="#98a376" />
      <circle cx="12" cy="6.5" r="3" fill="#deb3b3" />
      <circle cx="8.2" cy="9.4" r="3" fill="#deb3b3" />
      <circle cx="15.8" cy="9.4" r="3" fill="#deb3b3" />
      <circle cx="9.6" cy="13" r="2.8" fill="#e8c5c5" />
      <circle cx="14.4" cy="13" r="2.8" fill="#e8c5c5" />
      <circle cx="12" cy="10" r="2.4" fill="#f2c94c" />
    </svg>
  );
}

export function WaterCanIcon({ size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <path
        d="M8 9V6.5a3.5 3.5 0 0 1 7 0V9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="6" y="9" width="10" height="9" rx="3" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.9" />
      <path d="M16 14l4.5-3.5M19.5 9.5l2 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M21 15.5c0 1.1-.8 2-1.5 2s-1.5-.9-1.5-2c0-.9 1.5-2.5 1.5-2.5s1.5 1.6 1.5 2.5z" fill="#bac9cf" />
    </svg>
  );
}

export function HeartIcon({ size = 18, color = 'currentColor', className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <path
        d="M12 20.2s-7-4.5-8.8-8.7C1.9 8.4 3.8 5 7.2 5c2 0 3.7 1.1 4.8 2.7C13.1 6.1 14.8 5 16.8 5c3.4 0 5.3 3.4 4 6.5-1.8 4.2-8.8 8.7-8.8 8.7z"
        fill={color}
      />
    </svg>
  );
}

export function SparkleIcon({ size = 18, color = '#f2c94c', className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <path
        d="M12 2.5c.6 4.8 4.2 8.4 9 9-4.8.6-8.4 4.2-9 9-.6-4.8-4.2-8.4-9-9 4.8-.6 8.4-4.2 9-9z"
        fill={color}
      />
    </svg>
  );
}

export function NoteIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <rect x="4" y="3.5" width="16" height="17" rx="3.5" stroke="currentColor" strokeWidth="1.9" />
      <path d="M8 9h8M8 13h8M8 17h5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function SoundOnIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <path
        d="M4 9.5h3.5L12 5.5v13l-4.5-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"
        fill="currentColor"
      />
      <path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4M18.3 6.2a8.2 8.2 0 0 1 0 11.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function SoundOffIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <path
        d="M4 9.5h3.5L12 5.5v13l-4.5-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"
        fill="currentColor"
      />
      <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function ShareIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <path d="M12 15V4m0 0l-4 4m4-4l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function KeyIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <circle cx="8" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
      <path d="M12 12h9m-3 0v3m3-3v2.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function CloseIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function CheckIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LeafIcon({ size = 16, color = '#98a376', className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...baseProps}>
      <path d="M19 5c-6.5 0-12 4.2-12 11.5 5.8 0 12-4 12-11.5z" fill={color} />
      <path d="M5 19c2.5-3 6-6.5 11-9.5" stroke="#1b1826" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function SeedPreviewSprite({ plantType, size = 46 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      {/* Cozy rounded pot */}
      <path d="M15 32h18l-2 10a2 2 0 0 1-2 1.6H19a2 2 0 0 1-2-1.6L15 32z" fill="#8f5d49" />
      <rect x="13" y="29" width="22" height="4" rx="2" fill="#a87059" />

      {plantType === 'cactus' ? (
        <>
          <rect x="20" y="13" width="8" height="17" rx="4" fill="#6b8f5e" />
          <path d="M20 22h-3a2.5 2.5 0 0 1-2.5-2.5V18" stroke="#6b8f5e" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M28 20h3a2.5 2.5 0 0 0 2.5-2.5V16" stroke="#6b8f5e" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="24" cy="11" r="3" fill="#e89098" />
        </>
      ) : plantType === 'bonsai' ? (
        <>
          <path d="M24 30c0-5-3-7-2-11" stroke="#6d4a3a" strokeWidth="3.6" strokeLinecap="round" />
          <ellipse cx="18" cy="18" rx="7" ry="4.5" fill="#7c945c" />
          <ellipse cx="28" cy="16" rx="7.5" ry="5" fill="#95ad73" />
          <ellipse cx="23" cy="13" rx="6" ry="4" fill="#a6bd84" />
        </>
      ) : plantType === 'sunflower' ? (
        <>
          <path d="M24 29V18" stroke="#7d8c5d" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="24" cy="14" r="8" fill="#f2c94c" />
          <circle cx="24" cy="14" r="4" fill="#5c3823" />
        </>
      ) : plantType === 'tulip' ? (
        <>
          <path d="M24 29V19" stroke="#6b8550" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M18 14c0 4.5 2.5 7 6 7s6-2.5 6-7c0-2-1.5-4-2-4l-2 2.5L24 9l-2 3.5L20 10c-.5 0-2 2-2 4z" fill="#d97b86" />
        </>
      ) : (
        <>
          <path d="M24 29V18" stroke="#7d8c5d" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="24" cy="11" r="4" fill="#deb3b3" />
          <circle cx="19" cy="15" r="4" fill="#deb3b3" />
          <circle cx="29" cy="15" r="4" fill="#deb3b3" />
          <circle cx="21" cy="19" r="3.6" fill="#edd0d0" />
          <circle cx="27" cy="19" r="3.6" fill="#edd0d0" />
          <circle cx="24" cy="15.5" r="2.8" fill="#f2c94c" />
        </>
      )}
    </svg>
  );
}
