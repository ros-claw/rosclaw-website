type Layer = "data" | "evolution" | "core";

export function PlatformGlyph({ layer }: { layer: Layer }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.65"
      strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" className="rc-glyph">
      {layer === "data" ? <>
        {[26, 16, 6].map((y, i) => (
          <g transform={`translate(0 ${y})`} key={y} stroke={i === 2 ? "var(--ember)" : "currentColor"}>
            <path d="m32 0 26 13-26 13L6 13z" fill="var(--plate)" />
            <path d="M6 13v5l26 13 26-13v-5M32 26v5" />
          </g>
        ))}
        <path d="m19 19 13-6.5L45 19l-13 6.5z" fill="var(--ember)" stroke="none" />
      </> : layer === "evolution" ? <>
        {[0,60,120].map(angle => <ellipse key={angle} cx="32" cy="32" rx="29" ry="12.5"
          stroke={angle === 120 ? "var(--ember)" : "currentColor"} transform={`rotate(${angle} 32 32)`} />)}
        <circle cx="32" cy="32" r="5" fill="var(--ember)" stroke="none"/>
        <circle cx="58" cy="26.5" r="3.5" fill="var(--ember)" stroke="var(--plate)"/>
      </> : <>
        <path d="m32 13 23 13-23 13L9 26zM9 26v12l23 13 23-13V26M32 39v12" />
        <path d="m19 26 13-7.4L45 26l-13 7.4z" fill="var(--ember)" stroke="var(--ember)" />
        {[0,1,2,3].map(n => <path key={n} d="m0 0-7 4m7-11 0 7" transform={`translate(${13+n*5.2} ${40.5+n*3})`} />)}
        <g transform="translate(64 0) scale(-1 1)">
          {[0,1,2,3].map(n => <path key={n} d="m0 0-7 4m7-11 0 7" transform={`translate(${13+n*5.2} ${40.5+n*3})`} />)}
        </g>
        <path stroke="var(--ember)" d="M32 3v5M20 7v6M44 7v6M9 14v5M55 14v5"/>
      </>}
    </svg>
  );
}
