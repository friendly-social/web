import {cn, createFileLink} from '@/lib/utils';
import {RichEntityDetailsMention} from '@/network/rich-text';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {
    LexicalTypeaheadMenuPlugin,
    MenuOption,
    useBasicTypeaheadTriggerMatch,
} from '@lexical/react/LexicalTypeaheadMenuPlugin';
import {
    $create,
    $getDocument,
    $getState,
    $setState,
    COMMAND_PRIORITY_NORMAL,
    createState,
    DecoratorNode,
    DOMExportOutput,
    TextNode,
    type LexicalNode,
} from 'lexical';
import {
    ReactElement,
    ReactNode,
    RefObject,
    useEffect,
    useMemo,
    useState,
} from 'react';
import {StyledAvatar} from './styled-avatar';
import {UserDetails} from '@/types/user-details';
import {createPortal} from 'react-dom';

const detailsState = createState('details', {
    parse: json => json as RichEntityDetailsMention,
});

export class MentionNode extends DecoratorNode<ReactNode> {
    $config() {
        return this.config('friendly:mention', {
            extends: DecoratorNode,
            stateConfigs: [{flat: true, stateConfig: detailsState}],
        });
    }

    createDOM(): HTMLElement {
        return $getDocument().createElement('span');
    }

    updateDOM(): false {
        return false;
    }

    isInline(): true {
        return true;
    }

    isKeyboardSelectable(): false {
        return false;
    }

    decorate(): ReactNode {
        return (
            <>
                <span
                    className={cn(
                        'bg-primary text-sm rounded-full text-white px-1',
                        'text-nowrap py-0.5 font-bold',
                    )}
                >
                    @{this.$getNickname()}
                </span>
            </>
        );
    }

    exportDOM(): DOMExportOutput {
        const element = $getDocument().createElement('span');
        element.textContent = this.$getNickname();
        return {element};
    }

    $setDetails(value: RichEntityDetailsMention): this {
        return $setState(this, detailsState, value);
    }

    $getDetails(): RichEntityDetailsMention {
        return $getState(this, detailsState);
    }

    $getNickname(): string {
        let nickname = this.$getDetails().user.nickname;
        if (nickname.length > 20) {
            nickname = nickname.substring(0, 20) + '…';
        }
        return nickname;
    }
}

export function $createMentionNode(
    details: RichEntityDetailsMention,
): MentionNode {
    return $setState($create(MentionNode), detailsState, details);
}

export function $isMentionNode(
    node: LexicalNode | null | undefined,
): node is MentionNode {
    return node instanceof MentionNode;
}

export interface MentionsPluginProps {
    networkProvider: () => Promise<UserDetails[]>;
}

export function MentionsPlugin({
    networkProvider,
}: MentionsPluginProps): ReactElement | null {
    const [editor] = useLexicalComposerContext();

    const [query, setQuery] = useState<string | null>(null);
    const [network, setNetwork] = useState<UserDetails[] | null>(null);

    const isShown = query !== null;

    function cancellableNetworkProvider() {
        let cancel = false;
        void (async () => {
            const loaded = await networkProvider();
            if (cancel) return;
            setNetwork(loaded);
        })();
        return () => {
            cancel = true;
        };
    }

    useEffect(() => {
        if (!isShown) return;
        return cancellableNetworkProvider();
    }, [isShown]);

    useEffect(() => {
        return cancellableNetworkProvider();
    }, []);

    const checkForMention = useBasicTypeaheadTriggerMatch('@', {
        minLength: 0,
    });

    const filteredNetwork = useMemo(() => {
        if (network === null) return null;
        return network.filter(user => {
            if (!query) return true;
            return user.nickname.toLowerCase().includes(query.toLowerCase());
        });
    }, [network, query]);

    const networkOptions = useMemo(() => {
        if (filteredNetwork === null) {
            return [];
        }
        return filteredNetwork.map(
            mention => new MentionTypeaheadOption(mention),
        );
    }, [filteredNetwork]);

    const onSelectOption = (
        selectedOption: MentionTypeaheadOption,
        nodeToReplace: TextNode | null,
        closeMenu: () => void,
    ) => {
        editor.update(() => {
            const mentionNode = $createMentionNode({
                type: 'mention',
                user: selectedOption.user,
            });
            if (nodeToReplace) {
                nodeToReplace.replace(mentionNode);
            }
            mentionNode.selectEnd();
            closeMenu();
        });
    };

    return (
        <LexicalTypeaheadMenuPlugin<MentionTypeaheadOption>
            onQueryChange={setQuery}
            onSelectOption={onSelectOption}
            menuRenderFn={RenderMenu}
            triggerFn={checkForMention}
            options={networkOptions}
            commandPriority={COMMAND_PRIORITY_NORMAL}
        />
    );
}

class MentionTypeaheadOption extends MenuOption {
    user: UserDetails;
    content: ReactNode;

    constructor(user: UserDetails) {
        super(user.id.toString());

        let nickname = user.nickname;
        if (nickname.length > 20) {
            nickname = nickname.substring(0, 20) + '…';
        }
        this.user = user;

        const src = user.avatar ? createFileLink(user.avatar) : undefined;
        this.content = (
            <div className="flex items-center gap-1">
                <StyledAvatar
                    avatarClassName="w-7 h-7"
                    fallbackClassName="text-xs"
                    src={src}
                    nickname={user.nickname}
                    isFrozen={user.isFrozen}
                />
                <span>{nickname}</span>
            </div>
        );
    }
}

function RenderMenu(
    anchorElementRef: RefObject<HTMLElement | null>,
    itemProps: {
        selectedIndex: number | null;
        selectOptionAndCleanUp: (option: MentionTypeaheadOption) => void;
        setHighlightedIndex: (index: number) => void;
        options: MentionTypeaheadOption[];
    },
) {
    if (anchorElementRef.current === null) return null;
    return createPortal(
        <div
            className={cn(
                'flex flex-col bg-background w-max gap-2 py-2 rounded-lg',
                'border-border border-1 cursor-pointer overflow-y-auto',
                'max-h-[40dvh] scrollbar-none',
            )}
        >
            {itemProps.options.map((option, i) => (
                <div
                    key={option.key}
                    ref={element => option.setRefElement(element)}
                    onMouseEnter={() => itemProps.setHighlightedIndex(i)}
                    onClick={() => itemProps.selectOptionAndCleanUp(option)}
                    className={cn(
                        'px-2',
                        itemProps.selectedIndex === i && 'bg-accent',
                    )}
                >
                    {option.content}
                </div>
            ))}
        </div>,
        anchorElementRef.current,
    );
}
