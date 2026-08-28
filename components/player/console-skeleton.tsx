// ---------------------------------------------------------------------------
// Instant loading frames. Next streams these the moment a link is clicked,
// before any data query runs, which is what makes navigation feel immediate.
//
// ConsoleSkeleton draws the player console's own bones (rail, header, tiles)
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
      <aside className="pk-side">
        <Ghost w="38px" h="38px" r="0.7rem" />
        <Ghost w="30px" h="30px" r="50%" />
        <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem", marginTop: "0.5rem" }}>
          {Array.from({ length: 7 }).map((_, i) => (
            <Ghost key={i} w="38px" h="30px" r="0.7rem" />
          ))}
        </div>
      </aside>
      <div className="pk-body">
        <header className="pk-header">
          <Ghost w="130px" h="22px" r="999px" />
          <div className="pk-header__end">
            <Ghost w="120px" h="34px" r="999px" />
            <Ghost w="38px" h="38px" r="50%" />
            <Ghost w="38px" h="38px" r="50%" />
          </div>
        </header>
        <main className="pk-main">
          <Ghost w="min(420px, 60%)" h="44px" r="0.6rem" />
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
