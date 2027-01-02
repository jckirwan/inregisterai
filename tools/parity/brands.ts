/**
 * The two brands `bun run parity` measures with. Each is the product's neutral brand with the look of a library's default
 * theme laid over it, so what is left between the two pictures is what a setting, a step or a recipe cannot say.
 *
 * Where a readability floor refuses the library's own value, the nearest one that passes is here, with the library's beside
 * it. That difference is one the product keeps on purpose (docs/recipes.md).
 */
export type Settings = Readonly<Record<string, string>>;

const INK = '#0A0A0A';
const GREY = '#F5F5F5';
const EDGE = '#949494'; // The library draws #E5E5E5, 1.3 to 1 on white. An edge needs 3 to 1.

export const SHADCN: Settings = {
  '--font-body': "'Geist Variable', sans-serif", '--font-heading': "'Geist Variable', sans-serif",
  '--color-surface': '#FFFFFF', '--color-text': INK, '--color-muted': '#737373', '--color-secondary': '#171717',
  '--color-line': '#E5E5E5', '--color-line-strong': EDGE, '--color-action': '#171717', '--color-action-hover': '#454545',
  '--color-accent': '#171717', '--color-danger': '#C20009', '--color-disabled': EDGE, '--highlight-surface': GREY,
  '--space-1': '4px', '--space-2': '8px', '--space-3': '12px', '--space-4': '16px', '--space-5': '24px', '--space-6': '32px',
  '--text-small': '0.75rem', '--text-body': '0.875rem', '--text-lede': '1rem', '--text-title': '1.125rem', '--heading-size': '1.5rem',
  '--heading-weight': '600', '--weight-regular': '400', '--weight-medium': '500', '--weight-bold': '600',
  '--leading-tight': '1', '--leading-snug': '1.25', '--leading-normal': '1.4286', '--leading-loose': '1.625', '--body-leading': '1.4286',
  '--radius-control': '10px', '--radius-card': '14px', '--panel-radius': '14px', '--rule-width': '1px', '--tier-border-width': '1px',
  '--card-border-width': '1px', '--card-top-width': '1px', '--card-top-color': 'var(--color-line)', '--card-shadow': 'none',
  '--button-size': '0.875rem', '--button-weight': '500', '--button-shadow': 'none', '--button-border-width': '1px', '--button-height': '32px',
  '--button-padding-block': '0px', '--button-padding-inline': '10px', '--button-surface': '#171717', '--button-text': '#FAFAFA', '--button-border-color': '#171717',
  '--button-secondary-surface': '#FFFFFF', '--button-secondary-text': INK, '--button-secondary-border-color': EDGE, '--button-secondary-border-width': '1px',
  '--button-quiet-surface': 'transparent', '--button-quiet-text': INK, '--button-quiet-border-color': 'transparent',
  '--button-secondary-hover-surface': GREY, '--button-quiet-hover-surface': GREY, '--button-hover-surface': '#454545', '--button-hover-text': '#FAFAFA', '--button-press-text': '#FAFAFA', '--tag-height': '20px',
  '--field-surface': 'transparent', '--field-line': EDGE, '--field-border-width': '1px', '--field-height': '32px', '--field-padding-inline': '10px',
  '--pick-surface': '#FFFFFF', '--pick-line': EDGE, '--tick-size': '16px', '--tick-radius': '4px',
  '--tap-min': '32px', '--tap-compact': '24px', '--tap-roomy': '36px', '--control-height': '32px', '--control-height-compact': '28px', '--control-height-roomy': '36px',
  '--switch-width': '32px', '--switch-height': '18px', '--switch-thumb': '16px',
  '--badge-height': '20px', '--badge-surface': '#171717', '--badge-text': '#FAFAFA', '--badge-border-color': 'transparent',
  '--wash-muted': GREY, '--wash-muted-text': INK, '--wash-danger': '#FDE6E7', '--wash-danger-text': '#C20009', '--wash-clear': 'transparent', '--wash-clear-text': INK,
  '--edge-none': 'transparent', '--edge-faint': EDGE, '--edge-strong': EDGE,
  '--tab-height': '26px', '--tab-padding-inline': '7px', '--tab-padding-block': '0px', '--tab-leading': '1.4286', '--pages-size': '32px', '--pages-gap': '2px', '--pages-radius': '10px', '--pages-current-weight': '500', '--pages-padding-inline': '7px', '--pages-current-edge': EDGE, '--tab-weight-selected': '500', '--icon-size': '16px', '--icon-set': 'lucide',
  '--tip-surface': INK, '--tip-text': '#FFFFFF', '--tip-size': '0.75rem', '--tip-padding-inline': '12px', '--tip-padding-block': '6px', '--tip-radius': '8px', '--tip-arrow-size': 'var(--space-2-5)',
  '--dialog-backdrop': '#000000', '--dialog-backdrop-cover': '10%', '--panel-small': '384px', '--footer-surface': '#FAFAFA',
  '--overlay-shadow': '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)', '--menu-width-min': '128px',
  '--max-width-narrow': '180px', '--max-width-wide': '384px',
  '--menu-row-size': '0.875rem', '--popover-padding': '10px', '--panel-offset': '4px', '--disclosure-weight': '500', '--disclosure-summary-height': '42px', '--disclosure-leading': '1.4286', '--disclosure-padding-inline': '1px', '--disclosure-last-rule-width': '0px',
  '--ring-thin': '0 0 0 1px #A1A1A1', '--ring-thick': '0 0 0 3px rgb(161 161 161 / 0.5)', '--page-padding': '0px', '--motion-rise': '0px',
};

const BLUE = '#1976D2';
const WORDS = '#212121'; // The library's black at 87%, on white.
const HAIR = '#949494'; // The library draws its field edge in black at 23%, 1.6 to 1. An edge needs 3 to 1.

export const MUI: Settings = {
  '--font-body': "'Roboto', sans-serif", '--font-heading': "'Roboto', sans-serif",
  '--color-surface': '#FFFFFF', '--color-text': WORDS, '--color-muted': '#666666', '--color-secondary': '#9C27B0',
  '--color-line': '#E0E0E0', '--color-line-strong': HAIR, '--color-action': BLUE, '--color-action-hover': '#1565C0',
  '--color-accent': BLUE, '--color-danger': '#D32F2F', '--color-disabled': HAIR, '--highlight-surface': GREY,
  '--space-1': '4px', '--space-2': '8px', '--space-3': '12px', '--space-4': '16px', '--space-5': '24px', '--space-6': '32px',
  '--text-small': '0.875rem', '--text-body': '1rem', '--text-lede': '1.25rem', '--text-title': '1.5rem', '--heading-size': '2.125rem',
  '--heading-weight': '500', '--weight-regular': '400', '--weight-medium': '500', '--weight-bold': '700',
  '--leading-tight': '1.2', '--leading-snug': '1.43', '--leading-normal': '1.5', '--leading-loose': '1.75', '--body-leading': '1.5',
  '--tracking-normal': '0.0094em', '--tracking-wide': '0.0286em',
  '--radius-control': '4px', '--radius-card': '4px', '--panel-radius': '4px', '--rule-width': '1px', '--tier-border-width': '1px',
  '--card-border-width': '0px', '--card-top-width': '0px', '--card-shadow': '0 2px 1px -1px rgb(0 0 0 / 0.2), 0 1px 1px 0 rgb(0 0 0 / 0.14), 0 1px 3px 0 rgb(0 0 0 / 0.12)',
  '--button-size': '0.875rem', '--button-weight': '500', '--button-case': 'uppercase', '--button-tracking': '0.0286em', '--button-height': '36px',
  '--button-padding-block': '6px', '--button-padding-inline': '16px', '--button-quiet-padding-inline': '8px', '--button-min-width': '64px',
  '--button-shadow': '0 3px 1px -2px rgb(0 0 0 / 0.2), 0 2px 2px 0 rgb(0 0 0 / 0.14), 0 1px 5px 0 rgb(0 0 0 / 0.12)',
  '--button-surface': BLUE, '--button-text': '#FFFFFF', '--button-border-color': BLUE, '--button-hover-surface': '#1565C0', '--button-hover-text': '#FFFFFF', '--button-press-text': '#FFFFFF', '--badge-height': '20px', '--footer-surface': '#FFFFFF', '--button-border-width': '0px',
  '--button-secondary-surface': 'transparent', '--button-secondary-text': BLUE, '--button-secondary-border-color': BLUE, '--button-secondary-border-width': '1px',
  '--button-quiet-surface': 'transparent', '--button-quiet-text': BLUE, '--button-quiet-border-color': 'transparent',
  '--button-bare-text': '#1565C0', '--button-secondary-hover-text': '#1565C0', '--button-quiet-hover-text': '#1565C0',
  '--field-surface': 'transparent', '--field-line': HAIR, '--field-border-width': '1px', '--field-height': '56px', '--field-padding-inline': '13px',
  '--pick-surface': '#FFFFFF', '--pick-line': '#666666', '--tick-size': '18px', '--tick-radius': '2px',
  '--tap-min': '36px', '--tap-compact': '30px', '--tap-roomy': '42px', '--control-height': '36px', '--control-height-compact': '30px', '--control-height-roomy': '42px',
  '--switch-width': '34px', '--switch-height': '14px', '--switch-thumb': '20px', '--switch-thumb-on': BLUE, '--switch-track-on-mix': '50%',
  '--shadow-low': '0 2px 1px -1px rgb(0 0 0 / 0.2), 0 1px 1px 0 rgb(0 0 0 / 0.14), 0 1px 3px 0 rgb(0 0 0 / 0.12)', '--switch-thumb-shadow': 'var(--shadow-low)',
  '--badge-surface': BLUE, '--badge-text': '#FFFFFF', '--badge-border-color': 'transparent', '--tag-height': '32px', '--text-tag': '0.8125rem',
  '--wash-muted': '#EBEBEB', '--wash-muted-text': WORDS, '--wash-clear': 'transparent', '--wash-clear-text': WORDS,
  '--edge-none': 'transparent', '--edge-faint': HAIR, '--edge-strong': HAIR,
  '--avatar-surface': '#757575', '--avatar-text': '#FFFFFF',
  '--body-tracking': '0.0094em', '--control-gap': '12px', '--tab-height': '48px', '--tab-padding-inline': '16px', '--tab-leading': '1.25', '--pages-size': '32px', '--pages-gap': '6px', '--pages-radius': '16px', '--pages-weight': '400', '--pages-current-weight': '400', '--pages-current-edge': HAIR, '--pages-current-surface': '#EBEBEB', '--pages-icon-size': '20px', '--shadow-floating': '0 5px 5px -3px rgb(0 0 0 / 0.2), 0 8px 10px 1px rgb(0 0 0 / 0.14), 0 3px 14px 2px rgb(0 0 0 / 0.12)', '--dialog-shadow': 'var(--shadow-floating)', '--tab-weight-selected': '500', '--tab-selected-text': '#1565C0', '--icon-size': '24px', '--icon-set': 'material',
  '--tip-surface': '#616161', '--tip-text': '#FFFFFF', '--tip-size': '0.75rem', '--tip-padding-inline': '8px', '--tip-padding-block': '4px', '--tip-radius': '4px',
  '--dialog-backdrop': '#000000', '--dialog-backdrop-cover': '50%', '--panel-regular': '600px', '--menu-width-min': '112px',
  '--overlay-shadow': '0 5px 5px -3px rgb(0 0 0 / 0.2), 0 8px 10px 1px rgb(0 0 0 / 0.14), 0 3px 14px 2px rgb(0 0 0 / 0.12)',
  '--menu-row-size': '1rem', '--menu-padding-block': '8px', '--menu-padding-inline': '0px', '--row-padding-inline': '16px', '--panel-offset': '0px', '--disclosure-surface': '#FFFFFF', '--disclosure-filled-surface': '#FFFFFF', '--disclosure-nested-surface': '#FFFFFF', '--disclosure-shadow': 'var(--shadow-low)', '--disclosure-radius': '4px', '--disclosure-rule-width': '0px', '--disclosure-last-rule-width': '0px', '--disclosure-summary-height': '48px', '--disclosure-padding-inline': '16px', '--disclosure-body-inline': '16px',
  '--max-width-narrow': '195px', '--ring-thin': `0 0 0 1px ${BLUE}`, '--ring-thick': `0 0 0 2px ${BLUE}`, '--page-padding': '0px', '--motion-rise': '0px',
};

/** The neutral brand's file with these settings in place of its own, and the rest of them after it. */
export function brandFile(neutral: string, settings: Settings): string {
  const left = new Map(Object.entries(settings));
  const kept = neutral.split('\n').map(line => {
    const name = /^(--[\w-]+):/.exec(line)?.[1];
    if (name === undefined || !left.has(name)) return line;
    const value = left.get(name);
    left.delete(name);
    return `${name}: ${value};`;
  });
  return `${kept.join('\n')}\n${[...left].map(([name, value]) => `${name}: ${value};`).join('\n')}\n`;
}
