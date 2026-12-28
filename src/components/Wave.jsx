/** The wave that runs through the company's logo. Decoration only. */
export default function Wave({ className = "" }) {
  return (
    <svg className={`wave ${className}`} viewBox="0 0 64 12" fill="none" aria-hidden="true">
      <path d="M1 7c7-7 14-7 21 0s14 7 21 0 14-7 20-1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
