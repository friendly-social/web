import {$createImageNode, $isImageNode} from '@/components/lexical-image-node';
import {
    $createMentionNode,
    $isMentionNode,
} from '@/components/lexical-mention-node';
import {UserDetails, UserId} from '@/types/user-details';
import {
    $createLineBreakNode,
    $createParagraphNode,
    $createTextNode,
    $isLineBreakNode,
    $isParagraphNode,
    $isRootNode,
    $isTextNode,
    ElementNode,
    type LexicalNode,
} from 'lexical';
import * as mdast from 'mdast';
import remarkParse from 'remark-parse';
import {unified} from 'unified';

/*
 * Custom entities can be embedded in 2 formats:
 *
 * Markdown: ![](friendly://entity?id=0)
 * HTML: <friendly-entity id="0"></friendly-entity>
 */
export interface RichPayload {
    markdown: string;
    entities: Record<RichEntityId, RichEntityPayload>;
}

export const EmptyRichPayload: RichPayload = {markdown: '', entities: {}};
export const EmptyRichDetails: RichDetails = {markdown: '', entities: {}};

export type RichEntityId = number & {readonly __brand: unique symbol};

export function createRichEntityId(number: number): RichEntityId {
    return number as RichEntityId;
}

export interface RichEntityPayload {
    type: 'mention';
    userId: UserId;
}

export interface RichDetails {
    markdown: string;
    entities: Record<RichEntityId, RichEntityDetails>;
}

export type RichEntityDetails = RichEntityDetailsMention | {type: never};

export interface RichEntityDetailsMention {
    type: 'mention';
    user: UserDetails;
}

export const richPayloadParser = unified().use(remarkParse);

export function $appendFromRichDetails(
    node: ElementNode,
    rich: RichDetails,
    parsed: mdast.Root,
) {
    const paragraph = $createParagraphNode();
    const nodes = [...findNodes(parsed, rich.entities), null];
    for (const [i, next] of nodes.entries()) {
        const previous = nodes[i - 1];
        const startIndex = previous?.end ?? 0;
        const endIndex = next?.start ?? rich.markdown.length;
        const textBefore = rich.markdown.substring(startIndex, endIndex);
        $importText(paragraph, textBefore);
        if (next !== null) {
            paragraph.append(next.node);
        }
    }
    node.append(paragraph);
}

interface InsertNode {
    node: LexicalNode;
    start: number;
    end: number;
}

function findNodes(
    node: mdast.Parent,
    entities: Record<RichEntityId, RichEntityDetails>,
): InsertNode[] {
    return node.children.flatMap(node => {
        if ('children' in node) {
            return findNodes(node, entities);
        }
        if (node.type === 'image') {
            const start = node.position?.start?.offset;
            const end = node.position?.end?.offset;
            if (start === undefined || end === undefined) return [];
            const entity = tryEntity(node.url, entities);
            if (entity !== null) {
                return [
                    {
                        node: entity,
                        start,
                        end,
                    },
                ];
            }
            const image = $createImageNode(node.url);
            return [{node: image, start, end}];
        }
        return [];
    });
}

function tryEntity(
    url: string,
    entities: Record<RichEntityId, RichEntityDetails>,
): LexicalNode | null {
    const prefix = 'friendly://entity?id=';
    if (!url.startsWith(prefix)) return null;
    const idString = url.substring(prefix.length);
    const idInt = parseInt(idString);
    const id = createRichEntityId(idInt);
    if (!(id in entities)) return null;
    const entity = entities[id];
    switch (entity.type) {
        case 'mention':
            return $createMentionNode(entity);
        default:
            return entity satisfies never;
    }
}

function $importText(node: ElementNode, text: string) {
    const lines = text.split('\n');
    let first = true;
    for (const line of lines) {
        if (first) {
            first = false;
        } else {
            node.append($createLineBreakNode());
        }
        node.append($createTextNode(line));
    }
}

export function convertToRichPayload({
    markdown,
    entities,
}: RichDetails): RichPayload {
    const payloads: Record<RichEntityId, RichEntityPayload> = {};
    for (const [id, entity] of Object.entries(entities)) {
        let payload: RichEntityPayload;
        switch (entity.type) {
            case 'mention':
                payload = {
                    type: 'mention',
                    userId: entity.user.id,
                };
                break;
            default:
                entity satisfies never;
                continue;
        }
        payloads[id as unknown as RichEntityId] = payload;
    }
    return {
        markdown,
        entities: payloads,
    };
}

export function convertToRichDetails(node: LexicalNode): RichDetails {
    const {markdown, entities} = convertToRichDetailsRecursion(node, 0);
    return {
        markdown: markdown.trim(),
        entities,
    };
}

function convertToRichDetailsRecursion(
    node: LexicalNode,

    nonce: number,
): RichDetails {
    if ($isRootNode(node)) {
        return node.getChildren().reduce(
            (acc, node) => {
                let markdown = acc.markdown;
                if (acc.markdown.length !== 0) {
                    markdown = markdown + '\n';
                }
                const richDetails = convertToRichDetailsRecursion(node, nonce);
                nonce += Object.keys(richDetails.entities).length;
                return {
                    markdown: markdown + richDetails.markdown,
                    entities: Object.assign(acc.entities, richDetails.entities),
                };
            },
            {markdown: '', entities: {}},
        );
    }
    if ($isParagraphNode(node)) {
        return node.getChildren().reduce(
            (acc, node) => {
                const richDetails = convertToRichDetailsRecursion(node, nonce);
                nonce += Object.keys(richDetails.entities).length;
                return {
                    markdown: acc.markdown + richDetails.markdown,
                    entities: Object.assign(acc.entities, richDetails.entities),
                };
            },
            {markdown: '', entities: {}},
        );
    }
    if ($isImageNode(node)) {
        return {
            markdown: `![](${node.$getSrc()})`,
            entities: {},
        };
    }
    if ($isMentionNode(node)) {
        return {
            markdown: `![](friendly://entity?id=${nonce})`,
            entities: {
                [nonce]: node.$getDetails(),
            },
        };
    }
    if ($isTextNode(node)) {
        return {
            markdown: node.getTextContent(),
            entities: {},
        };
    }
    if ($isLineBreakNode(node)) {
        return {
            markdown: '\n',
            entities: {},
        };
    }
    console.error('Unknown node', node.getType());
    return {
        markdown: '',
        entities: {},
    };
}
