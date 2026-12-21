import { cn } from "cn";
import { Check, ExternalLink, Link, Play } from "lucide-react";
import { ComponentProps, useState } from "react";
import * as hast from 'hast';
import { visit } from "unist-util-visit";

export function YouTubeEmbed(
    props: ComponentProps<'iframe'>,
) {
    const youtubeId = (props as { 'data-youtube-id': string })["data-youtube-id"];
    const url = `https://youtu.be/${youtubeId}`;
    const [playing, setPlaying] = useState(false);
    const [linkCopied, setLinkCopied] = useState(false);

    function copy() {
        if (linkCopied) return;
        void navigator.clipboard.writeText(url);
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 500);
    }

    function open() {
        window.open(url, '_blank');
    }

    if (!playing) {
        return (
            <span className="relative cursor-pointer block">
                <img
                    className="aspect-video object-cover w-full rounded-lg"
                    src={`https://i.ytimg.com/vi/${youtubeId}/maxresdefault.jpg`}
                    onClick={e => {
                        setPlaying(true);
                        e.stopPropagation();
                    }} />
                {linkCopied
                    ? (
                        <Check
                            stroke="#ffffff"
                            className={cn(
                                "absolute w-12 h-12",
                                "mr-16",
                                "right-1/2 top-1/2 translate-x-1/2 -translate-y-1/2",
                                "p-3",
                                "bg-[#00000088] rounded-full",
                            )}/>
                    ) : (
                        <Link
                            onClick={(e) => {
                                copy();
                                e.stopPropagation();
                            }}
                            stroke="#ffffff"
                            className={cn(
                                "absolute w-12 h-12",
                                "mr-16",
                                "right-1/2 top-1/2 translate-x-1/2 -translate-y-1/2",
                                "p-3",
                                "bg-[#00000088] rounded-full",
                            )}/>
                    )}
                <Play
                    fill="#ffffff"
                    stroke="#ffffff"
                    className={cn(
                        "absolute w-16 h-16",
                        "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
                        "p-4",
                        "bg-[#00000088] rounded-full",
                        "pointer-events-none",
                    )} />
                <ExternalLink
                    onClick={(e) => {
                        open();
                        e.stopPropagation();
                    }}
                    stroke="#ffffff"
                    className={cn(
                        "absolute w-12 h-12",
                        "ml-16",
                        "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
                        "p-3",
                        "bg-[#00000088] rounded-full",
                        "overflow-visible",
                    )}/>
            </span>
        );
    }

    const {className, ...iframeProps} = props;
    return (
        <iframe
            className={cn("w-full rounded-lg aspect-video", className)}
            allow="autoplay; fullscreen"
            {...iframeProps}/>
    );
}

export const showYouTubeIFrames = () => (tree: hast.Root) => {
    visit(tree, 'element', (node, index, parent) => {
        if (index === undefined) return;
        if (parent === undefined) return;
        if (parent.type !== 'element') return;
        if (parent.tagName !== "p") return;
        if (parent.children.length > 1) return;
        if (node.tagName !== "a") return;
        const href = node.properties.href;
        if (href === undefined) return;
        const youtube = parseYouTube(href);
        if (youtube === undefined) return;
        parent.children[index] = {
            type: 'element',
            tagName: 'iframe',
            properties: {
                src: `https://www.youtube.com/embed/${youtube.videoId}?autoplay=1`,
                dataYoutubeId: youtube.videoId,
            },
            children: [],
        }
    });
};

const commonYouTubeHosts = [
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'youtube-nocookie.com',
];

const commonYouTubePaths = [
    'shorts/',
    'live/',
    'embed/',
];

const queryYouTubePath = 'watch';
const belgiumYouTube = 'youtu.be/';

export interface ParseYouTube {
    videoId: string;
}

export function parseYouTube(url: string): ParseYouTube | undefined {
    const prefix = "https://";
    if (!url.startsWith(prefix)) return;
    url = url.substring(prefix.length);

    function checkId(string: string): string | undefined {
        if (string.length === 0) return;
        for (const char of string) {
            if (char >= '0' && char <= '9') continue
            if (char >= 'a' && char <= 'z') continue
            if (char >= 'A' && char <= 'Z') continue
            if (char === '-') continue
            if (char === '_') continue
            return;
        }
        return string;
    }

    function stripCommonHost(url: string): string | undefined {
        for (const commonHost of commonYouTubeHosts) {
            if (url.startsWith(commonHost)) {
                return url.substring(commonHost.length);
            }
        }
        return;
    }

    function stripCommonPath(url: string): string | undefined {
        for (const commonPath of commonYouTubePaths) {
            if (url.startsWith(commonPath)) {
                return url.substring(commonPath.length)
            }
        }
        return;
    }

    function parseQuery(url: string): ParseYouTube | undefined {
        if (!url.startsWith(queryYouTubePath)) return;
        url = url.substring(queryYouTubePath.length);
        if (url.startsWith("/")) {
            url = url.substring(1);
        }
        if (url.startsWith("?")) {
            url = url.substring(1);
        }
        const params = new URLSearchParams(url);
        if (!params.has("v")) return;
        return {
            videoId: params.get("v")!,
        };
    }

    const withoutCommonHost = stripCommonHost(url);
    if (withoutCommonHost !== undefined) {
        url = withoutCommonHost;

        if (!url.startsWith("/")) return;
        url = url.substring(1);

        const withoutCommonPath = stripCommonPath(url);
        if (withoutCommonPath === undefined) {
            return parseQuery(url);
        }
        url = withoutCommonPath;

        const videoId = checkId(url);
        if (videoId === undefined) return;

        return { videoId };
    }

    if (url.startsWith(belgiumYouTube)) {
        url = url.substring(belgiumYouTube.length);
        const videoId = checkId(url);
        if (videoId === undefined) return;
        return { videoId };
    }

    return;
}
