import { SOURCES } from '../engine';

export function SrcTags({ src }: { src: string[] }) {
  return (
    <>
      {src.map((s) => (
        <a
          key={s}
          className="hs-src"
          href={SOURCES[s].url}
          target="_blank"
          rel="noopener noreferrer"
          title={SOURCES[s].label}
        >
          {s}
        </a>
      ))}
    </>
  );
}
