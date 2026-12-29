// A brand's dark side and more contrast sides in the phone outputs (0130, step 5).
import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition, Tokens } from '@inregister/definition';
import { phoneFiles } from '../src/phones.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const PLAIN: Definition = { ...SAMPLE, sides: {} };
const DARK: Definition = { ...SAMPLE, sides: { dark: SAMPLE.sides?.dark ?? {} } };
const sided = (tokens: Tokens): Definition => ({ ...SAMPLE, sides: { dark: { a: tokens } } });
const file = (definition: Definition, path: string): string => String(phoneFiles(definition).find(made => made.path === path)?.content ?? '');
const swift = (definition: Definition): string => file(definition, 'swift/BrandA.swift');
const maui = (definition: Definition): string => file(definition, 'maui/Brand.a.xaml');

describe('a brand with a dark side, on phones', () => {
  test('a Swift colour that differs follows the appearance, and one that does not stays as it was', () => {
    const made = swift(DARK);
    expect(made).toContain('public static let colorSurface = followingAppearance(light: (1.0000, 1.0000, 1.0000), dark: (0.0588, 0.0588, 0.0667))');
    expect(made).toContain('private static func followingAppearance(');
    expect(made).toContain('import UIKit');
    expect(made).toContain('import AppKit');
    const same = swift(PLAIN).split('\n').find(line => line.includes(' colorOnAction ') || line.includes(' paletteWhite '));
    expect(same).toBeDefined();
    expect(made).toContain(same as string);
    expect(made).not.toMatch(/lightMore|accessibilityContrast|HighContrast|MoreContrast/);
  });

  test('a Swift value that is not a solid colour keeps its light value and has the dark one in Dark', () => {
    const made = swift(SAMPLE);
    expect(made).toContain('public static let shadowLow = "0 1px 2px rgb(17 26 51 / 0.05)"');
    expect(made).toMatch(/public enum Dark \{[^}]*public static let shadowLow = "0 1px 2px rgb\(0 0 0 \/ 0\.5\)"/);
  });

  test('a gradient, a shadow and an image a side sets are all in the output', () => {
    const definition = sided({ '--rule-gradient-end': '#8EA2FF', '--card-shadow': '0 0 4px #000000', '--card-border-image': 'linear-gradient(90deg, #8EA2FF, #101522)' });
    const made = swift(definition);
    expect(made).toContain('public static let cardShadow = "0 0 4px #000000"');
    expect(made).toContain('public static let cardBorderImage = "linear-gradient(90deg, #8EA2FF, #101522)"');
    // A colour on one side and a word on the other cannot follow as a Color, so both are kept.
    expect(made).toContain('public static let ruleGradientEnd = "transparent"');
    expect(made).toMatch(/public static let ruleGradientEnd = Color\(red: 0\.5569/);
    expect(maui(definition)).toContain('<Color x:Key="Dark.RuleGradientEnd">#8EA2FF</Color>');
  });

  test('MAUI keeps the light keys, adds the dark ones and says how to bind them', () => {
    const made = maui(SAMPLE);
    const light = maui(PLAIN).split('\n').filter(line => line.includes('x:Key='));
    for (const line of light) expect(made).toContain(line);
    expect(made).toContain('<Color x:Key="Dark.ColorSurface">#0F0F11</Color>');
    expect(made).toContain('{AppThemeBinding Light={StaticResource ColorText}, Dark={StaticResource Dark.ColorText}}');
    expect(made).toContain('UserAppTheme');
  });

  test("a side's own raw values and the scheme are not written again", () => {
    for (const made of [swift(SAMPLE), maui(SAMPLE)]) {
      expect(made).not.toMatch(/paletteNight|PaletteNight/);
      expect(made).not.toMatch(/Dark\.ColorScheme|colorScheme = "dark"/);
    }
  });

  test('a brand with no dark side is written exactly as before, and so is Laravel', () => {
    const before = new Map(phoneFiles(PLAIN).map(made => [made.path, made.content]));
    for (const made of phoneFiles(SAMPLE)) {
      if (made.path === 'swift/BrandA.swift' || made.path.startsWith('maui/Brand.a.')) continue;
      expect(made.content).toBe(before.get(made.path) as string);
    }
    expect(swift(PLAIN)).not.toContain('followingAppearance');
    expect(maui(PLAIN)).not.toContain('Dark.');
    expect(swift(sided({}))).toBe(swift(PLAIN));
  });
});

describe('a brand with more contrast sides, on phones', () => {
  const only = (sides: Definition['sides']): Definition => ({ ...SAMPLE, sides: sides ?? {} });
  const moreFile = (definition: Definition): string => file(definition, 'maui/Brand.a.MoreContrast.xaml');

  test('a solid Swift colour follows the reader who asks for more contrast, in light and in dark', () => {
    const made = swift(SAMPLE);
    expect(made).toContain('public static let colorAction = followingAppearance(light: (0.1412, 0.2784, 0.9765), dark: (0.8824, 0.8902, 0.9020), lightMore: (0.0706, 0.1529, 0.6196), darkMore: (0.9569, 0.9608, 0.9647))');
    // What only the dark more contrast side changes says only that.
    expect(made).toContain('public static let colorSurface = followingAppearance(light: (1.0000, 1.0000, 1.0000), dark: (0.0588, 0.0588, 0.0667), darkMore: (0.0196, 0.0235, 0.0275))');
    expect(made).toContain('traits.accessibilityContrast == .high');
    expect(made).toContain('.accessibilityHighContrastDarkAqua');
  });

  test('a Swift line width and a mixed colour keep the value of the brand, with the others beside it', () => {
    const made = swift(SAMPLE);
    expect(made).toContain('    public static let ruleWidth: CGFloat = 1\n');
    expect(made).toMatch(/public enum MoreContrast \{[^}]*public static let ruleWidth: CGFloat = 2/);
    expect(made).toMatch(/public enum DarkMoreContrast \{[^}]*public static let ruleWidth: CGFloat = 2/);
    expect(made).toMatch(/public enum MoreContrast \{[^}]*public static let washDanger = "color-mix/);
  });

  test('a brand with no dark side shows its more contrast side to every reader who asks, and says it once', () => {
    const made = swift(only({ 'more-contrast': { a: { '--color-warning': '#643806', '--rule-width': '2px' } } }));
    const colour = /colorWarning = followingAppearance\(light: (\([^)]*\)), dark: (\([^)]*\)), lightMore: (\([^)]*\)), darkMore: (\([^)]*\))\)/.exec(made);
    expect(colour?.[1]).toBe(colour?.[2] as string);
    expect(colour?.[3]).toBe('(0.3922, 0.2196, 0.0235)');
    expect(colour?.[4]).toBe('(0.3922, 0.2196, 0.0235)');
    expect(made).toContain('public enum MoreContrast {');
    expect(made).not.toContain('DarkMoreContrast');
    expect(made).not.toContain('public enum Dark {');
  });

  test('a brand whose dark side has no more contrast side shows that reader the dark side, never the light one', () => {
    const definition = only({ dark: SAMPLE.sides?.dark ?? {}, 'more-contrast': { a: { '--color-warning': '#643806', '--rule-width': '2px' } } });
    const line = swift(definition).split('\n').find(one => one.includes(' colorWarning ')) ?? '';
    expect(line).toContain('lightMore: (0.3922, 0.2196, 0.0235)');
    expect(line).not.toContain('darkMore');
    expect(swift(definition)).not.toContain('DarkMoreContrast');
  });

  test('MAUI has a second dictionary under the same keys, with only what differs', () => {
    const more = moreFile(SAMPLE);
    expect(more).toContain('<Color x:Key="ColorAction">#12279E</Color>');
    expect(more).toContain('<Color x:Key="Dark.ColorAction">#F4F5F6</Color>');
    expect(more).toContain('<x:Double x:Key="RuleWidth">2</x:Double>');
    expect(more).not.toContain('x:Key="ColorSurface"');
    expect(more).toContain('<Color x:Key="Dark.ColorSurface">#050607</Color>');
    expect(moreFile(DARK)).toBe('');
    expect(moreFile(PLAIN)).toBe('');
  });

  test("a MAUI setting that differs by scheme only for more contrast has its Dark. key in the brand's dictionary too", () => {
    const definition = only({ dark: { a: { '--color-surface': '#0F0F11' } }, 'more-contrast': { a: { '--rule-width': '2px' } } });
    expect(maui(definition)).toContain('<x:Double x:Key="RuleWidth">1</x:Double>');
    expect(maui(definition)).toContain('<x:Double x:Key="Dark.RuleWidth">1</x:Double>');
    expect(moreFile(definition)).toContain('<x:Double x:Key="RuleWidth">2</x:Double>');
    expect(moreFile(definition)).not.toContain('Dark.RuleWidth');
  });

  test('every key of the more contrast dictionary is a key of the brand', () => {
    const keys = (made: string): string[] => [...made.matchAll(/x:Key="([^"]+)"/g)].map(match => match[1] as string);
    const own = new Set(keys(maui(SAMPLE)));
    expect(keys(moreFile(SAMPLE)).filter(key => !own.has(key))).toEqual([]);
  });
});
