/** The library's components name an icon for each icon set a site may pick. Its own set-up puts the chosen one in; here it is Lucide's. */
import { icons } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

const OTHER_SETS = ['tabler', 'hugeicons', 'phosphor', 'remixicon'];

export const IconPlaceholder = ({ lucide, ...rest }: { lucide: string } & ComponentProps<'svg'>): ReactNode => {
  const all = icons as Readonly<Record<string, (props: ComponentProps<'svg'>) => ReactNode>>;
  const Icon = all[lucide.replace(/Icon$/, '')];
  if (Icon === undefined) throw new Error(`Lucide has no ${lucide}`);
  return <Icon {...Object.fromEntries(Object.entries(rest).filter(([name]) => !OTHER_SETS.includes(name)))} />;
};
