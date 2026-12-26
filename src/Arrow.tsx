export function Arrow({ up = false }: { up?: boolean }) {
  return (
    <svg className="arrow" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path
        d={up ? 'M4 12 12 4M5.5 4H12v6.5' : 'M1.5 8h13M9.5 3l5 5-5 5'}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
