/**
 * What a block holds and has no field for, such as a picked colour, sent with its form. Each is a hidden input: nobody sees it,
 * reaches it or operates it, so it is no control of the block's, and this can make nothing else.
 */
export function sentAs(host: HTMLElement, wanted: readonly (readonly [name: string, value: string])[], disabled: boolean): readonly HTMLInputElement[] {
  // What a server drew is taken over by its place.
  const drawn = [...host.querySelectorAll<HTMLInputElement>(':scope > input[type="hidden"]')];
  for (const left of drawn.slice(wanted.length)) left.remove();
  return wanted.map(([name, value], at) => {
    const input = drawn[at] ?? host.ownerDocument.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    input.disabled = disabled;
    if (input.parentNode !== host) host.append(input);
    return input;
  });
}
