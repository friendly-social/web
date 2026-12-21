/* eslint-disable @typescript-eslint/no-base-to-string */

import 'katex/dist/katex.min.css';
import React from 'react';
import remarkBreaks from 'remark-breaks';
import remarkGemoji from 'remark-gemoji';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';
import rehypeSanitize, {defaultSchema} from 'rehype-sanitize';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import ReactMarkdown from 'react-markdown';
import {useTheme} from '@/components/theme-provider';
import {cn} from '@/lib/utils';
import {Prism as SyntaxHighlighter} from 'react-syntax-highlighter'
import {oneLight} from 'react-syntax-highlighter/dist/esm/styles/prism'
import {oneDark} from 'react-syntax-highlighter/dist/esm/styles/prism'
import type { Root } from 'mdast';
import { visit } from 'unist-util-visit';
import { VFile } from 'vfile';
import { createRichEntityId, RichDetails } from '@/network/rich-text';
import * as entity from '@/components/ui/entity';
import { UserDetails } from '@/types/user-details';
import { showYouTubeIFrames, YouTubeEmbed } from './markdown-youtube';

const linkClass = cn(
    'font-medium text-primary underline underline-offset-4',
    'decoration-primary/30 transition-colors hover:decoration-primary',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
);

const sanitizeSchema = {
    ...defaultSchema,
    tagNames: [...defaultSchema.tagNames || [], 'audio', 'video'],
    protocols: {
        ...defaultSchema.protocols,
        src: ['http', 'https', 'friendly'],
    },
    attributes: {
        ...defaultSchema.attributes,
        audio: ['src'],
        video: ['src'],
    },
}

interface MarkdownAreaProps {
    render: {
        string: string;
    } | {
        rich: RichDetails;
        mention: {
            onClick?: (
                event: React.MouseEvent,
                user: UserDetails,
            ) => void;
        };
    };
    className?: string;
    ref?: React.Ref<HTMLDivElement>;
    onImageClick?: (event: React.MouseEvent<HTMLImageElement>) => void;
}

function MarkdownAreaComponent(
    {render, className, ref, onImageClick}: MarkdownAreaProps,
) {
    const codeStyle = useCodeStyle();

    return (
        <div
            ref={ref}
            className={cn(
                "w-full min-w-0",
                "overflow-x-auto overflow-y-hidden scrollbar-none",
                "break-words space-y-[1em] leading-6 py-1 -my-1",
                className,
            )}>
            <ReactMarkdown
                remarkPlugins={[remarkBreaks, remarkGfm, remarkGemoji, injectPlaintext, avoidEmptyLists, remarkMath]}
                rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema], showYouTubeIFrames, rehypeKatex]}
                // url sanitization happens in rehypeSanitize
                urlTransform={url => url}
                components={{
                    img: ({ node: _, ...props }) => (
                        (
                            props.src?.startsWith(entityPrefix) &&
                                "rich" in render
                        )
                            ? (
                                <EntityGuarded
                                    rich={render.rich}
                                    url={props.src}
                                    mention={render.mention} />
                            ) : (
                                <img
                                    onClick={onImageClick}
                                    className={cn(
                                        "rounded-lg max-h-[50vh]",
                                        onImageClick ? 'cursor-pointer' : '',
                                    )}
                                    {...props} />
                            )
                    ),
                    a: ({href, children}) => (
                        <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={linkClass}
                            onClickCapture={e => e.stopPropagation()}
                            onClick={e => e.stopPropagation()}
                            onAuxClick={event => event.stopPropagation()}
                        >
                            {children}
                        </a>
                    ),
                    blockquote: ({children}) => <blockquote className="text-sm space-y-[1em] leading-5">{children}</blockquote>,
                    ol: ({children}) => <ol className="list-decimal list-inside">
                        {children}
                    </ol>,
                    ul: ({children}) =>
                        <ul className={cn(
                            "list-disc list-inside marker:content-['•']",
                        )}>
                            {children}
                        </ul>,
                    li: ({children}) => (
                        <div className="grid grid-cols-[min-content_minmax(0,1fr)]">
                            <li className="list-item" />
                            <div className="w-full ps-1 space-y-[1em] break-words">
                                {children}
                            </div>
                        </div>
                    ),
                    table: ({children}) => (
                        <div className="overflow-x-auto scrollbar-none">
                            <table>
                                {children}
                            </table>
                        </div>
                    ),
                    audio: ({className, node: _, ...props}) => (
                        <audio className={cn("max-w-full", className)} controls {...props} />
                    ),
                    video: ({className, node: _, ...props}) => (
                        <video
                            className={cn("max-w-full rounded-lg max-h-[50vh]", className)}
                            onClick={e => e.stopPropagation()}
                            controls {...props} />
                    ),
                    code: ({children, className, node: _, ...rest}) => {
                        const match = /language-(\w+)/.exec(className || '')
                        return match ? (
                            <SyntaxHighlighter
                                className={cn(
                                    "overflow-x-auto scrollbar-none text-xs",
                                    className,
                                )}
                                language={match[1]}
                                style={codeStyle}
                                wrapLongLines={true}
                                customStyle={{
                                    backgroundColor: 'var(--color-muted)',
                                    padding: 8,
                                }}
                                lineProps={{
                                    style: {
                                        display: 'block',
                                        padding: 0,
                                    },
                                }}>
                                {String(children ?? "")}
                            </SyntaxHighlighter>
                        ) : (
                            <code {...rest} className={cn(
                                "bg-muted text-muted-foreground p-0.5 px-1 h-full text-xs rounded-lg whitespace-normal",
                                className,
                            )}>
                                {String(children ?? "")}
                            </code>
                        )
                    },
                    sub: ({children}) => (
                        <span className="inline-block mb-1">
                            <sub>{children}</sub>
                        </span>
                    ),
                    iframe: ({node: _, ...props}) => (
                        <YouTubeEmbed {...props} />
                    ),
                    details: ({node: _, ...props}) => (
                        <details
                            onClick={e => e.stopPropagation()}
                            {...props} />
                    ),
                }}
            >
                {("string" in render)
                    ? render.string
                    : render.rich.markdown}
            </ReactMarkdown>
        </div>
    );
}

interface EntityGuardedProps {
    rich: RichDetails;
    url: string;
    mention: {
        onClick?: (
            event: React.MouseEvent,
            user: UserDetails,
        ) => void;
    };
}

const entityPrefix = "friendly://entity?id="

function EntityGuarded({rich, url, mention}: EntityGuardedProps) {
    const idString = url.substring(entityPrefix.length);
    const idInt = parseInt(idString);
    if (Number.isNaN(idInt)) return;
    const id = createRichEntityId(idInt);
    if (!(id in rich.entities)) return;
    const details = rich.entities[id];
    return (
        <entity.Content
            details={details}
            mention={mention} />
    );
}

const injectPlaintext = () => (tree: Root) => {
  visit(tree, 'code', (node) => {
    node.lang = node.lang ?? 'plaintext';
  });
};

// Allows to render '+' or '-' literally, if nothing else is provided 
const avoidEmptyLists = () => (tree: Root, file: VFile) => {
    visit(tree, 'list', (node, index, parent) => {
        if (parent === undefined) return;
        if (index === undefined) return;
        if (node.children.length !== 1) return;
        const start = node?.position?.start?.offset;
        const end = node?.position?.end?.offset;
        if (start === undefined) return;
        if (end === undefined) return;
        const value = file.value.slice(start, end);
        if (typeof value !== "string") return;
        parent.children[index] = {
            type: 'paragraph',
            children: [{ type: 'text', value }],
        };
    })
};

function useCodeStyle() {
    return useTheme().theme === 'light' ? oneLight : oneDark;
}

export const MarkdownArea = React.memo(MarkdownAreaComponent);
