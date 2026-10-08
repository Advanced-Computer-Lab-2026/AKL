interface HighlightProps {
  text: string;
  /** Search text; every word is highlighted where it appears (case-insensitive). */
  search: string;
}

/** Marks the parts of `text` that match the search, so it's clear why a row matched. */
export function Highlight({ text, search }: HighlightProps) {
  const words = search
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 0);
  if (words.length === 0) return <>{text}</>;

  const lower = text.toLowerCase();
  const marked = new Array<boolean>(text.length).fill(false);
  for (const word of words) {
    let index = lower.indexOf(word);
    while (index !== -1) {
      marked.fill(true, index, index + word.length);
      index = lower.indexOf(word, index + word.length);
    }
  }

  const parts: Array<{ value: string; isMatch: boolean }> = [];
  for (let i = 0; i < text.length; i += 1) {
    const last = parts[parts.length - 1];
    if (last && last.isMatch === marked[i]) last.value += text[i];
    else parts.push({ value: text[i], isMatch: marked[i] });
  }

  return (
    <>
      {parts.map((part, index) =>
        part.isMatch ? (
          <mark
            key={index}
            className="rounded-sm bg-secondary px-px text-secondary-foreground"
          >
            {part.value}
          </mark>
        ) : (
          <span key={index}>{part.value}</span>
        ),
      )}
    </>
  );
}
