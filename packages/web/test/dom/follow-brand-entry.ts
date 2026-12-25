/** The page of follow-brand.test.ts: a site with its own screens, and the copied brand. */
import { followBrand } from '../../src/follow-brand.ts';
import { followMuiBrand } from '../../src/mui-brand.ts';
import { checkStylesheets, installBlocksStylesheet } from '../../src/stylesheet.ts';

Object.assign(window, { followBrand, followMuiBrand, checkStylesheets, installBlocksStylesheet });
