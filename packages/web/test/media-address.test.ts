import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Drawn {
  addresses: string[];
  words: string;
  warned: boolean;
}
const draw = (asked: readonly { block: string; props: Record<string, string> }[]): Drawn[] => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'media-address.dom.ts'), JSON.stringify(asked)], { stdout: 'pipe', stderr: 'pipe' });
  return JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '[]') as Drawn[];
};

const REFUSED = [
  'javascript:alert(1)',
  ' JavaScript:alert(1)',
  '//other.example/x',
  '/\\other.example/x',
  'https://other.example/x',
  'http://pictures.example.com/x',
  'https://ann@pictures.example.com/x',
  'https://pictures.example.com:8443/x',
  'data:text/html,<script>alert(1)</script>',
  'file:///etc/hosts',
];

describe('the address of an avatar, a video and a recording is held to the rule of a picture (0031)', () => {
  test('one that runs something, or goes to a host the definition does not list, is not drawn, and the console says so', () => {
    const asked = REFUSED.flatMap(src => [
      { block: 'has-avatar', props: { src } },
      { block: 'has-video', props: { src, poster: src, captions: src } },
      { block: 'has-audio', props: { src } },
    ]);
    const drawn = draw(asked);
    expect(drawn).toHaveLength(asked.length);
    for (const [index, one] of drawn.entries()) expect([asked[index], one.addresses, one.warned]).toEqual([asked[index], [], true]);
    // An avatar still says who it is.
    expect(drawn[0]?.words).toBe('AL');
  }, 60_000);

  test('a path on this site, a listed host, and data of the right kind are drawn', () => {
    const drawn = draw([
      { block: 'has-avatar', props: { src: ' /assets/ada.webp' } },
      { block: 'has-avatar', props: { src: 'https://pictures.example.com/ada.webp' } },
      { block: 'has-avatar', props: { src: 'data:image/png;base64,AAAA' } },
      { block: 'has-video', props: { src: '/a.mp4', poster: 'https://pictures.example.com/a.jpg', captions: '/a.vtt' } },
      { block: 'has-video', props: { src: 'data:video/mp4;base64,AAAA', poster: 'data:image/svg+xml,%3Csvg/%3E', captions: 'data:text/vtt,WEBVTT' } },
      { block: 'has-audio', props: { src: 'data:audio/wav;base64,AAAA' } },
      // Data of another kind is not.
      { block: 'has-avatar', props: { src: 'data:audio/wav;base64,AAAA' } },
      { block: 'has-video', props: { src: '/a.mp4', captions: 'data:text/html,x' } },
    ]);
    expect(drawn.map(({ addresses, warned }) => [addresses, warned])).toEqual([
      [['img src /assets/ada.webp'], false],
      [['img src https://pictures.example.com/ada.webp'], false],
      [['img src data:image/png;base64,AAAA'], false],
      [['video src /a.mp4', 'video poster https://pictures.example.com/a.jpg', 'track src /a.vtt'], false],
      [['video src data:video/mp4;base64,AAAA', 'video poster data:image/svg+xml,%3Csvg/%3E', 'track src data:text/vtt,WEBVTT'], false],
      [['audio src data:audio/wav;base64,AAAA'], false],
      [[], true],
      [['video src /a.mp4'], true],
    ]);
  }, 60_000);
});
