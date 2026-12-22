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

/** A table of 350 rows by 20 columns as the table atom draws one with heads that stay and tinted rows (issue 354). */
function longTable(): string {
  const columns = Array.from({ length: 20 }, (_, column) => column);
  const head = columns.map(column => `<th scope="col" class="ir:font-ir-body ir:text-ir-ink ir:sticky ir:top-(--ir-table-top) ir:ir-layer-sticky ir:bg-ir-surface ir:px-ir-3 ir:py-ir-2 ir:text-start"><ir-text><p class="ir:text-ir-ink">column ${column}</p></ir-text></th>`).join('');
  const row = (index: number): string => `<tr class="${index % 2 === 0 ? 'ir:bg-[color-mix(in_srgb,var(--color-warning)_var(--row-tint),transparent)]' : 'ir:hover:bg-[color-mix(in_srgb,var(--color-text)_var(--row-hover-tint),transparent)]'}">${columns.map(() => '<td class="ir:border-ir-line ir:font-ir-body ir:text-ir-ink ir:px-ir-3 ir:py-ir-2 ir:text-start"><ir-text><p class="ir:text-ir-ink">words</p></ir-text></td>').join('')}</tr>`;
  return `<div data-ir-page="table"><ir-table class="ir:block ir:min-w-0"><div class="ir:ir-focus ir:block ir:isolate ir:overflow-visible ir:w-full" style="--ir-table-top:0px;--ir-table-head:40px"><table class="ir:w-full ir:border-separate ir:border-spacing-0 ir:[&_tbody_:is(a,button,input,select,textarea,summary,[tabindex])]:[scroll-margin-block-start:var(--ir-table-head,0px)]"><thead><tr>${head}</tr></thead><tbody>${Array.from({ length: 350 }, (_, index) => row(index)).join('')}</tbody></table></div></ir-table></div>`;
}

/** The atoms' mark, which each puts on itself when it goes on a page (record 0076). These pages run no script, so it is written in. */
const marked = (html: string): string => html.replace(/<ir-[a-z-]+(?=[ >])/g, '$& data-ir-atom');

export const PAGES: Readonly<Record<'host' | 'list' | 'table', string>> = { host: marked(`${hostElements()}${DRAWN_PART}`), list: marked(atomList()), table: marked(longTable()) };
