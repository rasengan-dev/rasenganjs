/** Bars in place of text, `widths` in characters. */
export function Skeleton({ widths }: { widths: number[] }) {
  return (
    <span className="skeleton" aria-hidden="true">
      {widths.map((width, index) => (
        <i key={index} style={{ width: `${width}ch` }} />
      ))}
    </span>
  );
}
