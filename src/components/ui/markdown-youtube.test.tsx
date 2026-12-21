import { test, expect } from 'vitest';
import { parseYouTube } from './markdown-youtube';

const commonYouTubeHosts = [
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'youtube-nocookie.com',
];

const youtubeFactories = [
    (host: string) => `https://${host}/watch?v=ID&si=test`,
    (host: string) => `https://${host}/watch?v=ID`,
    (host: string) => `https://${host}/shorts/ID`,
    (host: string) => `https://${host}/live/ID`,
    (host: string) => `https://${host}/embed/ID`,
];

const belgium = 'https://youtu.be/ID';

test('youtube link', () => {
    for (const commonHost of commonYouTubeHosts) {
        for (const factory of youtubeFactories) {
            const url = factory(commonHost);
            expect(parseYouTube(url)).toStrictEqual({ videoId: 'ID' });
        }
    }
    expect(parseYouTube(belgium)).toStrictEqual({ videoId: 'ID' });
    expect(parseYouTube("throwaway")).toBe(undefined);
});

