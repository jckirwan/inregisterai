import { describe, expect, test } from 'bun:test';
import type { Definition } from '@inregister/definition';
import { phoneFiles } from '../src/phones.ts';
import { brandStylesheet, fontPreload } from '../src/web.ts';
import { SAMPLE } from '../../check/test/helpers.ts';

/** The sample with brand a's two fonts set to the device's own. */
function device(body: string, heading = 'var(--font-body)'): Definition {
  const definition = structuredClone(SAMPLE) as Definition;
  Object.assign(definition.brands['a'] as object, { '--font-body': body, '--font-heading': heading });
  return definition;
}

const file = (definition: Definition, path: string): string => String(phoneFiles(definition).find(one => one.path === path)?.content);

describe("a brand on the device's own font (#339)", () => {
  test('the web stylesheet writes the stack as the brand wrote it, with no face, fallback or preload', () => {
    const definition = device('system-ui, sans-serif', 'system-ui, sans-serif');
    const css = brandStylesheet(definition);
    expect(css).toContain('--ir-font-body: system-ui, sans-serif;');
    expect(css).not.toContain('font-family: "system-ui');
    expect(fontPreload(definition)['a']).toEqual([]);
  });

  test('iPhone gets the font design SwiftUI draws the system font in', () => {
    const swift = file(device('system-ui, sans-serif'), 'swift/BrandA.swift');
    expect(swift).toContain('public static let fontBody: Font.Design = .default');
    expect(swift).toContain('public static let fontHeading: Font.Design = .default');
    expect(file(device('ui-serif, serif'), 'swift/BrandA.swift')).toContain('fontBody: Font.Design = .serif');
    expect(file(device('ui-rounded, sans-serif'), 'swift/BrandA.swift')).toContain('fontBody: Font.Design = .rounded');
    expect(file(device('ui-monospace, monospace'), 'swift/BrandA.swift')).toContain('fontBody: Font.Design = .monospaced');
  });

  test('MAUI gets an empty font family, which is the platform default', () => {
    const xaml = file(device('system-ui, sans-serif'), 'maui/Brand.a.xaml');
    expect(xaml).toContain('<x:String x:Key="FontBody"></x:String>');
    expect(xaml).toContain('<x:String x:Key="FontHeading"></x:String>');
  });

  test('MAUI has no name for the device serif or monospace, so those keep the stack', () => {
    expect(file(device('ui-serif, serif'), 'maui/Brand.a.xaml')).toContain('<x:String x:Key="FontBody">ui-serif, serif</x:String>');
  });

  test('a brand with registered fonts gets the phone files it got before', () => {
    expect(file(SAMPLE, 'swift/BrandA.swift')).toContain('public static let fontBody = "\\"Figtree\\", system-ui, sans-serif"');
    expect(file(SAMPLE, 'maui/Brand.a.xaml')).toContain('<x:String x:Key="FontBody">&quot;Figtree&quot;, system-ui, sans-serif</x:String>');
  });
});
