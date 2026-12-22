/**
 * Text for a log. What a caller, a registry or a page gave may hold characters that start a new line, move the cursor or
 * turn the text round, and so could make a line the service never said. Each becomes a space, and a very long line is cut.
 */
const UNSEEN = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu;
const MOST = 2000;

export function logLine(text: string): string {
  const plain = text.slice(0, MOST * 2).replace(UNSEEN, ' ');
  return plain.length > MOST ? `${plain.slice(0, MOST)}...` : plain;
}

/** A log that only ever says plain lines. */
export const plainLog = (log: (line: string) => void): ((line: string) => void) => line => log(logLine(line));
