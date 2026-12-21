import 'katex/dist/katex.min.css';
import React from 'react';
import ReactMarkdown from 'react-markdown';
import {cn} from '@/lib/utils';
import remarkBreaks from 'remark-breaks';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkGemoji from 'remark-gemoji';
import * as entity from '@/components/ui/entity';
import { createRichEntityId, RichDetails } from '@/network/rich-text';
import { UserDetails } from '@/types/user-details';
import { VFile } from 'vfile';
import { visit } from 'unist-util-visit';
import { Root } from 'mdast';

const linkClass = cn(
    'font-medium text-primary underline underline-offset-4',
    'decoration-primary/30 transition-colors hover:decoration-primary',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
);

const sanitizeSchema = {
    ...defaultSchema,
    protocols: {
        ...defaultSchema.protocols,
        src: ['http', 'https', 'friendly'],
    },
};

export interface MarkdownSpanProps {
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
    singleLine: boolean;
}

function MarkdownSpanComponent({render, singleLine}: MarkdownSpanProps) {

    function Br() {
        if (singleLine) return;
        return <br className="last:hidden" />;
    }

    return (
        <span className="align-baseline">
            <ReactMarkdown
                remarkPlugins={[remarkBreaks, remarkGfm, remarkGemoji, avoidEmptyLists, remarkMath]}
                rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema], rehypeKatex]}
                // url sanitization happens in rehypeSanitize
                urlTransform={url => url}
                components={{
                    a: ({children}) => (
                        <span className={linkClass}>
                            {children}
                        </span>
                    ),
                    p: ({ children }) => <><span>{children}</span><Br /></>,
                    h1: ({ children }) => <><b>{children}</b><Br /></>,
                    h2: ({ children }) => <><b>{children}</b><Br /></>,
                    h3: ({ children }) => <><b>{children}</b><Br /></>,
                    h4: ({ children }) => <><b>{children}</b><Br /></>,
                    h5: ({ children }) => <><b>{children}</b><Br /></>,
                    h6: ({ children }) => <><b>{children}</b><Br /></>,
                    img: (props) => (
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
                                    className={cn(
                                        "inline h-[1em] w-[1em] align-baseline rounded-sm",
                                    )}
                                    {...props} />
                            )
                    ),
                    ol: ({children}) => <ol className="list-decimal list-inside">
                        {children}
                    </ol>,
                    ul: ({children}) => <ul className={cn(
                        "list-disc list-inside marker:content-['•']",
                        "[&_li]:before:inline-block",
                        "[&_li]:before:pr-2",
                    )}>
                        {children}
                    </ul>,
                    blockquote: ({children}) => (
                        <span className={cn(
                            "text-muted-foreground bg-muted",
                            "border-s-muted-foreground border-1 border-s-4",
                            "rounded-sm px-1",
                        )}>
                            {children}
                        </span>
                    ),
                    br: () => singleLine ? <></> : <br />,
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
        </span>
    );
}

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

export const MarkdownSpan = React.memo(MarkdownSpanComponent);
