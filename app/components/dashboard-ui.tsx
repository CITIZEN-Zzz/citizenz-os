export function StatusBadge({ children }: { children: string }) {
  return <span className={`status-badge status-${children}`}>{children}</span>;
}

export function Metric({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="metric">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

export function HighlightText({ text, query }: { text: string; query: string }) {
  const normalizedQuery = query.trim();
  if (!normalizedQuery) return text;

  const matchIndex = text
    .toLocaleLowerCase("zh-CN")
    .indexOf(normalizedQuery.toLocaleLowerCase("zh-CN"));
  if (matchIndex < 0) return text;

  return (
    <>
      {text.slice(0, matchIndex)}
      <mark>{text.slice(matchIndex, matchIndex + normalizedQuery.length)}</mark>
      {text.slice(matchIndex + normalizedQuery.length)}
    </>
  );
}
