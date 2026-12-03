import {cn} from '@/lib/utils';
import {RefCallback, RefObject, useLayoutEffect} from 'react';
import {ContentEditable} from '@lexical/react/LexicalContentEditable';
import {HistoryExtension} from '@lexical/history';
import {LexicalExtensionComposer} from '@lexical/react/LexicalExtensionComposer';
import {
    defineExtension,
    $createParagraphNode,
    $createTextNode,
    $getRoot,
    type LexicalEditor,
    $isParagraphNode,
    $insertNodes,
    COMMAND_PRIORITY_HIGH,
    PASTE_COMMAND,
    $getSelection,
    type LexicalNode,
    $createLineBreakNode,
} from 'lexical';
import {PlainTextExtension} from '@lexical/plain-text';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {ImageNode} from './lexical-image-node';
import {$generateNodesFromDOM} from '@lexical/html';
import {MentionNode, MentionsPlugin} from './lexical-mention-node';
import {UserDetails} from '@/types/user-details';

export function clearText(editor: LexicalEditor) {
    editor.update(() => {
        $getRoot().clear();
        $getRoot().append($createParagraphNode());
    });
}

export function appendText(editor: LexicalEditor, text: string) {
    editor.update(() => {
        const paragraph = $getRoot().getChildAtIndex(0);
        if (!$isParagraphNode(paragraph)) {
            console.error('Cannot append text');
            return;
        }
        const node = $createTextNode(text);
        node.selectEnd();
        paragraph.append(node);
    });
}

function $initialState() {
    $getRoot().append($createParagraphNode());
}

export interface ContentProps {
    ref: RefObject<HTMLDivElement | null>;
    editorRef: RefObject<LexicalEditor | null>;
    contentClassName: string;
    placeholderClassName?: string;
    placeholder: string;
    onPaste: (event: ClipboardEvent) => boolean;
    mentions?: {
        networkProvider: () => Promise<UserDetails[]>;
    };
}

export function Content({
    ref,
    editorRef,
    contentClassName,
    placeholderClassName,
    placeholder,
    onPaste: onUserPaste,
    mentions,
}: ContentProps) {
    function onPaste(event: ClipboardEvent): boolean {
        const files = event.clipboardData?.files?.length ?? 0;
        if (files > 0) {
            return onUserPaste(event);
        }
        const html = event.clipboardData?.getData('text/html');
        if (!html) {
            return onUserPaste(event);
        }
        const editor = editorRef.current;
        if (!editor) {
            return false;
        }
        editor.update(() => {
            const parser = new DOMParser();
            const dom = parser.parseFromString(html, 'text/html');
            const nodes = $generateNodesFromDOM(editor, dom);
            const transformed = transformDOM(nodes);
            const paragraph = $getRoot().getChildAtIndex(0);
            if (!paragraph || !$isParagraphNode(paragraph)) {
                throw new Error('Should always have a single root paragraph');
            }
            if (!$getSelection()) {
                paragraph.select();
            }
            $insertNodes(transformed);
        });
        return true;
    }

    useLayoutEffect(() => {
        const editor = editorRef.current;
        if (!editor) throw new Error('Cannot access editor');
        return editor.registerCommand(
            PASTE_COMMAND,
            event => {
                event.preventDefault();
                if ('clipboardData' in event) {
                    return onPaste(event);
                }
                return false;
            },
            COMMAND_PRIORITY_HIGH,
        );
    }, []);

    return (
        <div className="relative">
            <LexicalExtensionComposer
                extension={appExtension}
                contentEditable={null}
            >
                <ContentEditable
                    ref={ref}
                    className={contentClassName}
                    aria-placeholder={placeholder}
                    placeholder={
                        <div
                            className={cn(
                                'absolute top-0 left-0 right-0 mt-1.5',
                                'pointer-events-none text-foreground opacity-50',
                                placeholderClassName,
                            )}
                        >
                            {placeholder}
                        </div>
                    }
                />
                <EditorRefPlugin editorRef={editorRef} />
                {mentions && (
                    <MentionsPlugin
                        networkProvider={mentions.networkProvider}
                    />
                )}
            </LexicalExtensionComposer>
        </div>
    );
}

export function EditorRefPlugin({
    editorRef,
}: {
    editorRef:
        | RefCallback<LexicalEditor>
        | RefObject<LexicalEditor | null | undefined>;
}): null {
    const [editor] = useLexicalComposerContext();

    useLayoutEffect(() => {
        let cleanup: (() => void) | undefined;
        if (typeof editorRef === 'function') {
            const editorRefCleanup = editorRef(editor);
            if (typeof editorRefCleanup === 'function') {
                cleanup = editorRefCleanup;
            } else {
                cleanup = () => editorRef(null);
            }
        } else if (typeof editorRef === 'object' && editorRef !== null) {
            // eslint-disable-next-line react-hooks/immutability
            editorRef.current = editor;
            cleanup = () => {
                editorRef.current = null;
            };
        }
        return cleanup;
    }, [editor, editorRef]);

    return null;
}

// Mostly just flattens paragraphs
function transformDOM(nodes: LexicalNode[]) {
    let first = true;
    return nodes.flatMap(node => {
        const transformed = transformDOMNode(node);
        if (first) {
            first = false;
            return transformed;
        } else {
            return [$createLineBreakNode(), ...transformed];
        }
    });
}

function transformDOMNode(node: LexicalNode): LexicalNode[] {
    if ($isParagraphNode(node)) {
        return node.getChildren().flatMap(node => transformDOMNode(node));
    }
    return [node];
}

const appExtension = defineExtension({
    name: '[root]',
    nodes: () => [ImageNode, MentionNode],
    onError: (error: unknown) => console.error(error),
    $initialEditorState: $initialState,
    dependencies: [HistoryExtension, PlainTextExtension],
});
