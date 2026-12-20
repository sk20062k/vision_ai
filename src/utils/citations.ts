export type AnswerPart = { text: string } | { cite: number };

/** Split "a bus [1, 3] left" into text and citation numbers. */
export function splitCitations(answer: string): AnswerPart[] {
  const parts: AnswerPart[] = [];
  let last = 0;
  for (const match of answer.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)) {
    if (match.index > last) parts.push({ text: answer.slice(last, match.index) });
    for (const number of match[1]!.split(",")) parts.push({ cite: Number(number) });
    last = match.index + match[0].length;
  }
  if (last < answer.length) parts.push({ text: answer.slice(last) });
  return parts;
}
