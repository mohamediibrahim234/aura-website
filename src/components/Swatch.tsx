'use client';

/**
 * Colour swatch. Uses a real background plus an inset hairline so near-black colourways
 * stay visible against the near-black page — a bare fill would disappear entirely.
 */
export default function Swatch({
  hex,
  label,
  selected,
  soldOut = false,
  size = 'sm',
  onClick,
}: {
  hex: string;
  label: string;
  selected: boolean;
  soldOut?: boolean;
  size?: 'sm' | 'lg';
  onClick: () => void;
}) {
  const dim = size === 'lg' ? 'h-6 w-6' : 'h-3.5 w-3.5';
  const gap = size === 'lg' ? 'p-[3px]' : 'p-[2px]';

  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={selected}
      className={`${gap} rounded-full border transition-colors duration-300 ${
        selected ? 'border-brass' : 'border-bone/20 hover:border-bone/45'
      } ${soldOut ? 'opacity-40' : ''}`}
    >
      <span
        className={`${dim} block rounded-full`}
        style={{
          backgroundColor: hex,
          // hairline keeps dark fills legible on the dark shell
          boxShadow: 'inset 0 0 0 1px rgba(233,229,221,0.22)',
        }}
      />
    </button>
  );
}
