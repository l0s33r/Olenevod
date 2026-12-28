/** Original, restrained line icons. No external asset or icon font. */
export function CategoryIcon({ category, className = "" }: { category: string; className?: string }) {
  const shared = { fill: "none", stroke: "currentColor", strokeWidth: 1.45, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const art = category === "steaks" ? <>
    <path d="M8 19C8 10 18 6 28 9c8 2 17 8 18 18 1 9-6 16-16 17-10 1-23-4-22-13 0-4 0-8 0-12Z" />
    <path d="M14 20c2-6 9-8 15-5 5 2 9 7 9 13s-3 10-9 10c-8 0-15-4-15-9" /><path d="m30 16-7 9 6 11M12 32l8-6" />
  </> : category === "ground" ? <>
    <path d="M7 33h40l-4 9H11l-4-9ZM10 31c2-5 6-7 10-6-1-4 5-9 10-6 3-4 10-2 11 5 4-1 7 3 6 7" />
    <path d="m15 28 6 2m5-6 5 5m5-7 5 6M12 42h30" /><path d="M21 17c-3-5-1-9 3-12m9 12c-2-5-1-8 3-12" />
  </> : category === "sausages" ? <>
    <path d="M10 34c-3-3-2-9 2-13l12-12c4-4 10-4 14 0s4 10 0 14L26 35c-4 4-10 4-14 1" /><path d="m24 9 14 14M9 19l17 17m13-28 5-4 2 6M10 35l-5 5 5 2" />
    <circle cx="33" cy="36" r="9" /><path d="m31 32 2 2m3 3 2 2m-8 1-1 1" />
  </> : category === "offal" ? <>
    <path d="M27 12c-5-8-17-5-18 5-2 12 11 20 18 25 7-5 20-13 18-25-1-10-13-13-18-5Z" /><path d="M27 12v17m0-11-6-5m6 10 7-8M16 28l4 4" />
  </> : <>
    <rect x="7" y="20" width="40" height="8" rx="1" /><path d="M10 28v17h34V28M27 20v25M27 20c-9 0-16-3-16-8 0-3 3-5 6-4 5 1 10 7 10 12Zm0 0c9 0 16-3 16-8 0-3-3-5-6-4-5 1-10 7-10 12Z" />
  </>;
  return <svg aria-hidden="true" viewBox="0 0 54 54" className={className} {...shared}>{art}</svg>;
}
