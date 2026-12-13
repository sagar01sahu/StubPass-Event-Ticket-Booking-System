export function StubPassLogo({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  const iconClass = size === 'lg' ? 'w-11 h-8' : 'w-6 h-5';
  const textClass =
    size === 'lg'
      ? 'text-4xl sm:text-5xl font-extrabold tracking-tight text-white'
      : 'text-xl font-extrabold tracking-tight text-white';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 36 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={iconClass}
        aria-hidden="true"
      >
        <path
          d="M2 4C2 2.89543 2.89543 2 4 2H32C33.1046 2 34 2.89543 34 4V8.5C32.067 8.5 30.5 10.067 30.5 12C30.5 13.933 32.067 15.5 34 15.5V20C34 21.1046 33.1046 22 32 22H4C2.89543 22 2 21.1046 2 20V15.5C3.933 15.5 5.5 13.933 5.5 12C5.5 10.067 3.933 8.5 2 8.5V4Z"
          fill="currentColor"
          className="text-white"
        />
        <rect x="10.5" y="7" width="15" height="10" rx="1.5" stroke="#1E1242" strokeWidth="2.2" />
        <path d="M18 9.2V14.8" stroke="#1E1242" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className={textClass}>StubPass</span>
    </span>
  );
}
