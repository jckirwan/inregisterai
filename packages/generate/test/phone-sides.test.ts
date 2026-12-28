// A brand's dark side in the phone outputs (0130, step 5).
import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition, Tokens } from '@inregister/definition';
import { phoneFiles } from '../src/phones.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const PLAIN: Definition = { ...SAMPLE, sides: {} };
const sided = (tokens: Tokens): Definition => ({ ...SAMPLE, sides: { dark: { a: tokens } } });
const file = (definition: Definition, path: string): string => String(phoneFiles(definition).find(made => made.path === path)?.content ?? '');
const swift = (definition: Definition): string => file(definition, 'swift/BrandA.swift');
const maui = (definition: Definition): string => file(definition, 'maui/Brand.a.xaml');

describe('a brand with a dark side, on phones', () => {
  test('a Swift colour that differs follows the appearance, and one that does not stays as it was', () => {
    const made = swift(SAMPLE);
    expect(made).toContain('public static let colorSurface = followingAppearance(light: (1.0000, 1.0000, 1.0000), dark: (0.0588, 0.0588, 0.0667))');
    expect(made).toContain('private static func followingAppearance(');
    expect(made).toContain('import UIKit');
    expect(made).toContain('import AppKit');
    const same = swift(PLAIN).split('\n').find(line => line.includes(' colorOnAction ') || line.includes(' paletteWhite '));
    expect(same).toBeDefined();
    expect(made).toContain(same as string);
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
      if (made.path === 'swift/BrandA.swift' || made.path === 'maui/Brand.a.xaml') continue;
      expect(made.content).toBe(before.get(made.path) as string);
    }
    expect(swift(PLAIN)).not.toContain('followingAppearance');
    expect(maui(PLAIN)).not.toContain('Dark.');
    expect(swift(sided({}))).toBe(swift(PLAIN));
  });
});
