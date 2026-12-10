export function Brand() {
  return (
    <div className="brand">
      <svg
        className="brand-mark"
        viewBox="0 0 62 62"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M5 23V5h18M39 5h18v18M57 39v18H39M23 57H5V39"
          stroke="#242923"
          strokeWidth="6"
        />
        <path d="M31 16v30M16 31h30" stroke="#C24D28" strokeWidth="5" />
      </svg>
      <span className="brand-wordmark">
        Construct<span className="brand-wordmark-accent">QA</span>
      </span>
    </div>
  );
}
