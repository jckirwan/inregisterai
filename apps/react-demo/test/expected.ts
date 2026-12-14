/**
 * What the page looks like after React has added, removed, reordered and re-rendered the children of the blocks (see `scenario.ts`).
 * One list for both runners, so a fake DOM and a real browser are held to the same promises.
 */
const same = 'd,a,c,b';

export const EXPECTED: Readonly<Record<string, unknown>> = {
  classNameKeepsLook: true,
  listOrder: 'd,c,a,e',
  listRoles: true,
  listLabelKept: true,
  termListPairs: 'Name b,Value b,Name c,Value c,Name a,Value a,Name d,Value d',
  trailLinks: 'home,x,y,z',
  trailSeparators: '1,1,1,0',
  trailRoles: true,
  pagesChevrons: 'back,-,-,-,next',
  'free:ir-row': same,
  'free:ir-stack': same,
  'free:ir-card': same,
  'free:ir-columns': same,
  'free:ir-masonry': same,
  'free:ir-container': same,
  selectOptions: 'b,c,a',
  // The overlay asks the tab list inside for its first tab each time it opens: twice.
  dialogTabsFirst: 2,
  'stable:ir-disclosure': same,
  'stable:ir-overlay': same,
  'stable:ir-form': same,
  'stable:ir-field-group': same,
  'stable:ir-figure': same,
  'stable:ir-region': same,
  stableNewKey: 'b,c,a',
  stableWarns: true,
  disclosureControlled: 'true,false',
  disclosureChange: '[{"open":true}]',
  disclosureReflects: 'true',
  fieldValueFollows: 'Grace',
  tapFollowsReact: 'ir-tap-roomy|ir-tap-roomy|ir-tap-compact|-',
  newTabFollowsReact: '_blank,noopener noreferrer,Profile opens in a new window|-,-,Profile',
  bareCloseInReact: 'Close,true',
};
