const NIGHT = "#24122f";
const FUR = "#ff8330";
const INDIGO = "#4322cf";

function Head() {
  return (
    <g stroke={NIGHT} strokeWidth="8" strokeLinejoin="round" strokeLinecap="round">
      <path fill={FUR} d="M76 112C69 88 70 64 80 56c10-6 32 8 44 20Z" />
      <path fill={FUR} d="M218 112c7-24 6-48-4-56-10-6-32 8-44 20Z" />
      <path fill={FUR} d="M64 142c0-44 34-71 83-71s83 27 83 71v26H64Z" />
      <g stroke="none">
        <path fill="#fff" d="M84 88c-4-10-4-18-1-22 6-1 15 5 22 11-8 2-15 6-21 11ZM210 88c4-10 4-18 1-22-6-1-15 5-22 11 8 2 15 6 21 11Z" />
        <path fill="#fff" d="M68 168v-24c4-24 26-39 47-36 15 2 22 13 32 13s17-11 32-13c21-3 43 12 47 36v24Z" />
        <ellipse cx="111" cy="128" rx="16" ry="20" transform="rotate(32 111 128)" fill={NIGHT} />
        <ellipse cx="183" cy="128" rx="16" ry="20" transform="rotate(-32 183 128)" fill={NIGHT} />
        <circle cx="115" cy="125" r="8" fill="#fff" />
        <circle cx="179" cy="125" r="8" fill="#fff" />
        <circle cx="115.500" cy="127.500" r="5" fill={NIGHT} />
        <circle cx="178.500" cy="127.500" r="5" fill={NIGHT} />
        <path fill={NIGHT} d="M137 132c0-4 20-4 20 0 0 5-6 9-10 9s-10-4-10-9Z" />
      </g>
    </g>
  );
}

/** Just the head, for peeking over things. Its lower edge is flat and meant to be hidden. */
export function MascotHead({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="58 46 178 122" aria-hidden="true">
      <Head />
    </svg>
  );
}

/** The Kitab mark: a red panda reading. Decorative, so always pair it with the name. */
export function Mascot({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="40 46 228 168" aria-hidden="true">
      <Head />
      <g stroke={NIGHT} strokeWidth="8" strokeLinejoin="round" strokeLinecap="round">
        <path fill={INDIGO} d="M46 134c36-3 76 6 101 25 25-19 65-28 101-25l-11 64c-32-4-66 0-90 12-24-12-58-16-90-12Z" />
        <path fill="#fff" d="M46 134c36-3 76 6 101 25 25-19 65-28 101-25l-2.500 14c-34-2-74 7-98.500 25-24.500-18-64.500-27-98.500-25Z" />
        <path fill="none" d="M147 159v51" />
        <path fill={NIGHT} d="M204 203c-8-12-1-35 17-49 17-13 36-13 41 0 6 16-4 39-20 49-14 8-31 9-38 0Z" />
      </g>
      <path d="M233 84l6-17M244 91l14-12M248 103l15-3" stroke={INDIGO} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path fill={FUR} d="M214 162c5 13 12 27 22 41 7-4 13-10 17-17-9-11-16-23-20-37-7 2-14 7-19 13Z" />
    </svg>
  );
}
