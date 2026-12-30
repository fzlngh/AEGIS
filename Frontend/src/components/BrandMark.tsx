import { useId } from 'react';

export function BrandMark({ size = 34 }: { size?: number }) {
  const gradId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      focusable="false"
      style={{
        flexShrink: 0,
        filter: 'drop-shadow(0 6px 14px rgba(0, 117, 255, 0.34))',
      }}
    >
      <defs>
        <linearGradient id={gradId} x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0075FF" />
          <stop offset="100%" stopColor="#2CD9FF" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="11" fill={`url(#${gradId})`} />
      <rect
        x="0.75"
        y="0.75"
        width="34.5"
        height="34.5"
        rx="10.25"
        stroke="rgba(255, 255, 255, 0.28)"
        strokeWidth="1.25"
      />
      <path
        d="M18 7.8L26.6 11.2V17.4C26.6 22.6 22.9 26.5 18 28.2C13.1 26.5 9.4 22.6 9.4 17.4V11.2L18 7.8Z"
        fill="rgba(6, 11, 38, 0.16)"
        stroke="#FFFFFF"
        strokeWidth="1.95"
        strokeLinejoin="round"
      />
      <path
        d="M14.1 17.8L16.8 20.5L22.2 15.1"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
