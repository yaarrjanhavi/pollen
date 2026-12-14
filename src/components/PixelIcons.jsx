import React from 'react';

const baseProps = {
  shapeRendering: 'crispEdges',
  'aria-hidden': true,
};

export function FlowerIcon({ size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
      <rect x="7" y="9" width="2" height="6" fill="#5c5530" />
      <rect x="5" y="11" width="2" height="2" fill="#5c5530" />
      <rect x="9" y="12" width="2" height="2" fill="#5c5530" />
      <rect x="6" y="2" width="4" height="2" fill="#deb3b3" />
      <rect x="6" y="7" width="4" height="2" fill="#deb3b3" />
      <rect x="3" y="4" width="3" height="3" fill="#deb3b3" />
      <rect x="10" y="4" width="3" height="3" fill="#deb3b3" />
      <rect x="5" y="3" width="6" height="5" fill="#deb3b3" />
      <rect x="6" y="1" width="4" height="1" fill="#4f0816" />
      <rect x="2" y="4" width="1" height="3" fill="#4f0816" />
      <rect x="13" y="4" width="1" height="3" fill="#4f0816" />
      <rect x="7" y="4" width="2" height="3" fill="#f2c94c" />
      <rect x="6" y="5" width="4" height="1" fill="#f2c94c" />
    </svg>
  );
}

// Exact watering can icon from sample HTML
export function WaterCanIcon({ size = 24, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} {...baseProps}>
      <rect x="4" y="10" width="12" height="9" />
      <rect x="16" y="12" width="2" height="2" />
      <rect x="18" y="10" width="2" height="2" />
      <rect x="20" y="8" width="2" height="2" />
      <rect x="2" y="11" width="2" height="6" />
      <rect x="6" y="7" width="8" height="2" />
      <rect x="5" y="8" width="2" height="2" />
      <rect x="13" y="8" width="2" height="2" />
    </svg>
  );
}

// Exact pixel checkmark from sample HTML
export function CheckIcon({ size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor" className={className} {...baseProps}>
      <rect x="3" y="10" width="3" height="3" />
      <rect x="6" y="13" width="3" height="3" />
      <rect x="9" y="10" width="3" height="3" />
      <rect x="12" y="7" width="3" height="3" />
      <rect x="15" y="4" width="3" height="3" />
    </svg>
  );
}

export function HeartIcon({ size = 18, color = 'currentColor', className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
      <rect x="3" y="3" width="3" height="2" fill={color} />
      <rect x="10" y="3" width="3" height="2" fill={color} />
      <rect x="2" y="4" width="5" height="4" fill={color} />
      <rect x="9" y="4" width="5" height="4" fill={color} />
      <rect x="6" y="5" width="4" height="4" fill={color} />
      <rect x="3" y="8" width="10" height="2" fill={color} />
      <rect x="5" y="10" width="6" height="2" fill={color} />
      <rect x="7" y="12" width="2" height="2" fill={color} />
    </svg>
  );
}

export function SparkleIcon({ size = 18, color = '#f2c94c', className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
      <rect x="7" y="1" width="2" height="14" fill={color} />
      <rect x="1" y="7" width="14" height="2" fill={color} />
      <rect x="5" y="5" width="6" height="6" fill={color} />
      <rect x="7" y="7" width="2" height="2" fill="#ebe1d8" />
    </svg>
  );
}

export function NoteIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
      <rect x="2" y="2" width="12" height="12" fill="currentColor" />
      <rect x="3" y="3" width="10" height="10" fill="#ebe1d8" />
      <rect x="5" y="5" width="6" height="1" fill="currentColor" />
      <rect x="5" y="7" width="6" height="1" fill="currentColor" />
      <rect x="5" y="9" width="4" height="1" fill="currentColor" />
    </svg>
  );
}

// Sound icon matching sample HTML
export function SoundOnIcon({ size = 22, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 9v6h4l5 4V5L8 9z" />
      <path d="M16 9a4 4 0 0 1 0 6" />
      <path d="M19 6a8 8 0 0 1 0 12" />
    </svg>
  );
}

export function SoundOffIcon({ size = 22, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 9v6h4l5 4V5L8 9z" />
      <path d="M17 9l4 6M21 9l-4 6" />
    </svg>
  );
}

export function ShareIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
      <rect x="7" y="2" width="2" height="8" fill="currentColor" />
      <rect x="5" y="4" width="2" height="2" fill="currentColor" />
      <rect x="9" y="4" width="2" height="2" fill="currentColor" />
      <rect x="3" y="9" width="2" height="4" fill="currentColor" />
      <rect x="11" y="9" width="2" height="4" fill="currentColor" />
      <rect x="3" y="12" width="10" height="2" fill="currentColor" />
    </svg>
  );
}

export function KeyIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
      <rect x="2" y="5" width="5" height="6" fill="currentColor" />
      <rect x="3" y="6" width="3" height="4" fill="#ebe1d8" />
      <rect x="7" y="7" width="7" height="2" fill="currentColor" />
      <rect x="10" y="9" width="2" height="2" fill="currentColor" />
      <rect x="13" y="9" width="1" height="3" fill="currentColor" />
    </svg>
  );
}

export function CloseIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
      <rect x="3" y="3" width="2" height="2" fill="currentColor" />
      <rect x="11" y="3" width="2" height="2" fill="currentColor" />
      <rect x="5" y="5" width="2" height="2" fill="currentColor" />
      <rect x="9" y="5" width="2" height="2" fill="currentColor" />
      <rect x="7" y="7" width="2" height="2" fill="currentColor" />
      <rect x="5" y="9" width="2" height="2" fill="currentColor" />
      <rect x="9" y="9" width="2" height="2" fill="currentColor" />
      <rect x="3" y="11" width="2" height="2" fill="currentColor" />
      <rect x="11" y="11" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

export function LeafIcon({ size = 16, color = '#5c5530', className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
      <rect x="8" y="2" width="5" height="2" fill={color} />
      <rect x="6" y="4" width="7" height="4" fill={color} />
      <rect x="4" y="6" width="7" height="4" fill={color} />
      <rect x="3" y="10" width="4" height="2" fill={color} />
      <rect x="2" y="12" width="2" height="2" fill="#4f0816" />
    </svg>
  );
}

export function WeatherIcon({ condition = 'clear', size = 14, className = '' }) {
  if (condition === 'rain' || condition === 'thunder') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
        <rect x="4" y="3" width="7" height="4" fill="#6e2b3a" />
        <rect x="2" y="5" width="11" height="4" fill="#6e2b3a" />
        <rect x="4" y="11" width="2" height="3" fill={condition === 'thunder' ? '#f2c94c' : '#5c5530'} />
        <rect x="8" y="10" width="2" height="3" fill="#5c5530" />
        <rect x="11" y="11" width="2" height="3" fill={condition === 'thunder' ? '#f2c94c' : '#5c5530'} />
      </svg>
    );
  }
  if (condition === 'snow') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
        <rect x="7" y="2" width="2" height="12" fill="#4f0816" />
        <rect x="2" y="7" width="12" height="2" fill="#4f0816" />
        <rect x="4" y="4" width="2" height="2" fill="#5c5530" />
        <rect x="10" y="4" width="2" height="2" fill="#5c5530" />
        <rect x="4" y="10" width="2" height="2" fill="#5c5530" />
        <rect x="10" y="10" width="2" height="2" fill="#5c5530" />
      </svg>
    );
  }
  if (condition === 'cloudy' || condition === 'mist') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
        <rect x="5" y="4" width="6" height="4" fill="#5c5530" />
        <rect x="2" y="6" width="12" height="5" fill="#5c5530" />
        <rect x="4" y="12" width="8" height="2" fill="#6e2b3a" />
      </svg>
    );
  }
  // Clear / Auto sun
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} {...baseProps}>
      <rect x="5" y="5" width="6" height="6" fill="#f2c94c" />
      <rect x="7" y="2" width="2" height="2" fill="#4f0816" />
      <rect x="7" y="12" width="2" height="2" fill="#4f0816" />
      <rect x="2" y="7" width="2" height="2" fill="#4f0816" />
      <rect x="12" y="7" width="2" height="2" fill="#4f0816" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 14, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="currentColor" className={className} {...baseProps}>
      <rect x="2" y="4" width="2" height="2" />
      <rect x="4" y="6" width="2" height="2" />
      <rect x="6" y="8" width="2" height="2" />
      <rect x="8" y="6" width="2" height="2" />
      <rect x="10" y="4" width="2" height="2" />
    </svg>
  );
}

export function ChevronUpIcon({ size = 14, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="currentColor" className={className} {...baseProps}>
      <rect x="2" y="8" width="2" height="2" />
      <rect x="4" y="6" width="2" height="2" />
      <rect x="6" y="4" width="2" height="2" />
      <rect x="8" y="6" width="2" height="2" />
      <rect x="10" y="8" width="2" height="2" />
    </svg>
  );
}

export function SeedPreviewSprite({ plantType, size = 40 }) {
  const palettes = {
    cherry_blossom: { pot: '#9b6b56', main: '#deb3b3', hi: '#fff0f3', stem: '#5c5530' },
    sunflower: { pot: '#a66d46', main: '#f2c94c', hi: '#fae38c', stem: '#5c5530' },
    tulip: { pot: '#8d715c', main: '#d97b86', hi: '#f2bfc4', stem: '#536136' },
    cactus: { pot: '#b87654', main: '#556e43', hi: '#e89098', stem: '#769160' },
    bonsai: { pot: '#5c666b', main: '#768c54', hi: '#9eb376', stem: '#4f2f24' },
  };
  const p = palettes[plantType] || palettes.cherry_blossom;

  return (
    <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="11" width="8" height="4" fill={p.pot} />
      <rect x="3" y="10" width="10" height="1" fill={p.pot} />
      {plantType === 'cactus' ? (
        <>
          <rect x="6" y="4" width="4" height="6" fill={p.main} />
          <rect x="4" y="6" width="2" height="2" fill={p.main} />
          <rect x="10" y="5" width="2" height="2" fill={p.main} />
          <rect x="7" y="2" width="2" height="2" fill={p.hi} />
        </>
      ) : plantType === 'bonsai' ? (
        <>
          <rect x="7" y="7" width="2" height="3" fill={p.stem} />
          <rect x="6" y="6" width="2" height="2" fill={p.stem} />
          <rect x="4" y="3" width="6" height="3" fill={p.main} />
          <rect x="8" y="4" width="4" height="2" fill={p.hi} />
        </>
      ) : (
        <>
          <rect x="7" y="6" width="2" height="4" fill={p.stem} />
          <rect x="5" y="7" width="2" height="2" fill={p.stem} />
          <rect x="9" y="8" width="2" height="2" fill={p.stem} />
          <rect x="5" y="2" width="6" height="5" fill={p.main} />
          <rect x="6" y="3" width="4" height="3" fill={p.hi} />
          <rect x="7" y="4" width="2" height="2" fill="#f2c94c" />
        </>
      )}
    </svg>
  );
}
