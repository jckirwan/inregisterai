/**
 * For a test that runs product code which launches its own browser (`migrate capture`): importing this has Node drive
 * that browser too, as `playwright.ts` says, without a change to the product.
 */
import { chromium as theirs } from 'playwright';
import { chromium } from './playwright.ts';

theirs.launch = chromium.launch;
