import React from 'react';

interface LogoProps {
  size?: number;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ size = 32, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="16" fill="#0F172A" />
    <rect x="8" y="8" width="48" height="48" rx="11" fill="#10B981" fillOpacity="0.16" />
    <rect x="17" y="16.5" width="30" height="5.5" rx="2.75" fill="#10B981" />
    <rect x="17" y="29.25" width="23" height="5.5" rx="2.75" fill="#FFFFFF" />
    <rect x="17" y="42" width="30" height="5.5" rx="2.75" fill="#10B981" />
    <circle cx="44.75" cy="32" r="2.75" fill="#10B981" />
  </svg>
);
