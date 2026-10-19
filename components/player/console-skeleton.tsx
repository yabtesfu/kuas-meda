// ---------------------------------------------------------------------------
// Instant loading frames. Next streams these the moment a link is clicked,
// before any data query runs, which is what makes navigation feel immediate.
//
// ConsoleSkeleton draws the player console's own bones (rail, title row, tiles)
// for routes only a player can reach. PageGhost is the neutral version for
// URLs guests share, where guessing at chrome would flash the wrong one.
// ---------------------------------------------------------------------------

function Ghost({
  w,
  h,
  r = "1rem",
  className = "",
}: {
  w: string;
  h: string;
  r?: string;
  className?: string;
}) {
  return <span className={`pk-ghost ${className}`} style={{ width: w, height: h, borderRadius: r }} />;
}

export function ConsoleSkeleton() {
  return (
    <div className="pk pk-skel" aria-busy="true">
      <div className="pk-sidewrap">
        <div className="pk-brand">
          <Ghost w="34px" h="34px" r="50%" />
          <Ghost w="120px" h="22px" r="0.5rem" />
        </div>
        <aside className="pk-side">
          <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            {Array.from({ length: 7 }).map((_, i) => (
              <Ghost key={i} w="100%" h="46px" r="14px" />
            ))}
          </div>
          <div className="pk-side__foot" style={{ gap: "0.25rem" }}>
            {Array.from({ length: 3 }).map((_, i) => (
              <Ghost key={i} w="100%" h="46px" r="14px" />
            ))}
          </div>
        </aside>
      </div>
      <div className="pk-body">
        <main className="pk-main">
          <div className="pk-pagehead">
            <Ghost w="min(420px, 60%)" h="54px" r="0.6rem" />
            <div className="pk-pagehead__actions">
              <Ghost w="150px" h="48px" r="999px" />
              <Ghost w="48px" h="48px" r="50%" />
              <Ghost w="48px" h="48px" r="50%" />
            </div>
          </div>
          <div className="pk-tiles">
            {Array.from({ length: 4 }).map((_, i) => (
              <Ghost key={i} w="100%" h="146px" r="1.25rem" />
            ))}
          </div>
          <Ghost w="100%" h="300px" r="1.25rem" />
        </main>
      </div>
    </div>
  );
}

export function PageGhost() {
  return (
    <div
      aria-busy="true"
      style={{
        maxWidth: 1240,
        margin: "0 auto",
        padding: "2rem clamp(16px, 3vw, 36px) 4rem",
        display: "flex",
        flexDirection: "column",
        gap: "1.25rem",
        minHeight: "70vh",
      }}
    >
      <Ghost w="min(380px, 55%)" h="40px" r="0.6rem" />
      <Ghost w="100%" h="220px" r="1.25rem" />
      <div style={{ display: "grid", gap: "1.25rem", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
        <Ghost w="100%" h="180px" r="1.25rem" />
        <Ghost w="100%" h="180px" r="1.25rem" />
        <Ghost w="100%" h="180px" r="1.25rem" />
      </div>
    </div>
  );
}
