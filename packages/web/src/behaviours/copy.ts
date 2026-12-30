/** Puts words on the clipboard, and says whether they are there. A browser that refuses, or has no clipboard, is an answer and no error. */
export async function copyWords(words: string): Promise<boolean> {
  const clipboard = globalThis.navigator?.clipboard as Clipboard | undefined;
  if (words === '' || typeof clipboard?.writeText !== 'function') return false;
  try {
    await clipboard.writeText(words);
    return true;
  } catch {
    return false;
  }
}
