/** A row of admin figures in one bordered strip, divided by hairlines. */
export function StatStrip({
  items,
  className,
}: {
  items: { label: string; value: string | number; sub?: string }[];
  className?: string;
}) {
  return (
    <dl className={className ? `ax-strip ${className}` : "ax-strip"}>
      {items.map((item) => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
          {item.sub && <dd className="ax-strip__sub">{item.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}
