const isHeading = (paragraph: string) => /^\d+\.\s/.test(paragraph) || (paragraph.length < 90 && paragraph === paragraph.toUpperCase());

/** The document's own words, as signed. Its first line repeats the title already shown above. */
export function LegalDocumentBody({ content }: { content: string }) {
  const paragraphs = content.split("\n").map((paragraph) => paragraph.trim()).filter(Boolean);
  const body = paragraphs[0] && isHeading(paragraphs[0]) ? paragraphs.slice(1) : paragraphs;

  return body.map((paragraph, index) =>
    isHeading(paragraph) ? (
      <h3 key={index} className="mt-8 text-base font-bold leading-6 text-foreground first:mt-0">{paragraph}</h3>
    ) : (
      <p key={index} className="mt-4 text-base leading-7 text-muted-foreground wrap-anywhere first:mt-0">{paragraph}</p>
    ),
  );
}
