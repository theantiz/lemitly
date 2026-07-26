import type { SVGProps } from 'react';

/** Official Antigravity logo (ring + planet motif, single-color). */
export function AntigravityLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      role="img"
      aria-label="Antigravity"
      {...props}
    >
      <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 18.13A8.13 8.13 0 1 1 20.13 12 8.13 8.13 0 0 1 12 20.13Z" />
      <path d="M12 7.5a4.5 4.5 0 1 0 4.5 4.5 4.5 4.5 0 0 0-4.5-4.5Zm0 7.13A2.63 2.63 0 1 1 14.63 12 2.63 2.63 0 0 1 12 14.63Z" />
      <path d="M12 9.8a2.2 2.2 0 1 0 2.2 2.2A2.2 2.2 0 0 0 12 9.8Z" opacity="0.55" />
    </svg>
  );
}
