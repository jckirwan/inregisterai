/** The two pages the sheet's cost is measured on: a host's own large page, and a long list drawn by atoms. About 19,000 elements each. */
const SIZE = 19_000;

/** A host page of plain elements, several deep, with classes of its own and none of the product's. */
function hostElements(): string {
  let out = '<main class="app"><div class="shell"><div class="content">';
  let count = 3;
  while (count < SIZE) {
    out += '<section class="s"><div class="row"><ul class="l">';
    count += 3;
    for (let row = 0; row < 8 && count < SIZE; row += 1) {
      out += '<li class="item"><a href="#item"><span>item</span></a><button type="button">b</button><p>t <b>x</b></p></li>';
      count += 6;
    }
    out += '</ul></div></section>';
  }
  return `${out}</div></div></main>`;
}

/** One small drawn part, as the page drawer leaves it. */
const DRAWN_PART = '<div data-ir-page="part"><ir-card><h2 class="ir:ir-type-heading-2">Title</h2><ir-text><p class="ir:text-ir-muted">Words</p></ir-text><ir-button><button type="button" class="ir:flex ir:ir-focus">Go</button></ir-button></ir-card></div>';

/** A long list drawn by atoms: every element is an atom or inside one. */
function atomList(): string {
  let out = '<div data-ir-page="list"><ir-stack><ir-list><ul class="ir:flex ir:flex-col">';
  for (let count = 5; count < SIZE; count += 8) {
    out += '<li class="ir:flex ir:gap-ir-2"><ir-row><div class="ir:flex"><ir-text><p class="ir:text-ir-muted">words</p></ir-text><ir-button><button type="button" class="ir:flex ir:ir-focus"><span>Go</span></button></ir-button></div></ir-row></li>';
  }
  return `${out}</ul></ir-list></ir-stack></div>`;
}

export const PAGES: Readonly<Record<'host' | 'list', string>> = { host: `${hostElements()}${DRAWN_PART}`, list: atomList() };
