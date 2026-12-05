import {useMutation} from '@tanstack/react-query';
import {useAppContext} from '@/app.context';
import {openBlankShortcut} from '@/lib/open-blank-shortcut';
import {useNavigationType, NavigationType} from 'react-router';
import {useVirtualizer, VirtualItem} from '@tanstack/react-virtual';
import {activity} from '@/services/activity-service';
import {users} from '@/services/users-service';
import {cn, createFileLink} from '@/lib/utils';
import {communityPosts} from '@/services/community-posts-service';
import {useNavigate} from 'react-router';
import {useState, useEffect, ReactElement, useRef, useMemo, lazy} from 'react';
import {StyledAvatar} from '@/components/styled-avatar';
import {forceUnwrap} from '@/network/result';
import {Button} from '@/components/ui/button';
import {
    Loader2,
    AlertCircle,
    Inbox,
    Clock,
    Radio,
    User,
    Reply,
    AtSign,
    Lock,
} from 'lucide-react';
import {useTranslations} from 'use-intl';
import {
    ActivityDetails,
    ActivityDetailsNewReply,
    ActivityDetailsNewRequest,
    ActivityDetailsIndirectReplies,
    ActivityId,
    CommunityPostDetailsPlain,
    ActivityDetailsMention,
} from '@/network/friendly-client';
import {Tooltip, TooltipContent, TooltipTrigger} from '@/components/ui/tooltip';

const MarkdownSpan = lazy(() =>
    import('@/components/ui/markdown-span').then(m => ({
        default: m.MarkdownSpan,
    })),
);

export function ActivityPage() {
    const t = useTranslations('activity');
    const app = useAppContext();
    const activityQuery = activity.useCachedQuery(app);

    useAcknowledgeUnreads(activityQuery.data?.pages?.[0]?.data?.[0]?.id);

    if (activityQuery.isPending) {
        return (
            <div className="flex h-full w-full items-center justify-center">
                <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
            </div>
        );
    } else if (activityQuery.isError) {
        return (
            <div className="flex flex-col h-full gap-4 w-full items-center justify-center">
                <AlertCircle className="h-10 w-10 animate-pulse text-foreground/80" />
                <p className="text-center">
                    {activityQuery.error?.message ?? t('unknown-error')}
                </p>
                <Button
                    variant="outline"
                    className="mt-2"
                    onClick={() => void activityQuery.refetch()}
                >
                    {t('retry')}
                </Button>
            </div>
        );
    } else {
        const pages = activityQuery.data?.pages ?? [];
        const activity = pages.flatMap(p => p.data);

        if (activity.length === 0) {
            return (
                <div className="flex flex-col h-full gap-2 w-full items-center justify-center px-6 text-center">
                    <Inbox className="w-12 h-12 text-muted-foreground" />
                    <p className="text-base font-semibold text-foreground">
                        {t('empty-title')}
                    </p>
                    <p className="max-w-xs text-sm text-muted-foreground">
                        {t('empty-desc')}
                    </p>
                </div>
            );
        } else {
            return (
                <ActivityList
                    onFetch={() => void activityQuery.fetchNextPage()}
                    hasNext={activityQuery.hasNextPage}
                    activity={activity}
                />
            );
        }
    }
}

type TimeGroup = 'today' | 'yesterday' | 'older';

interface ActivityListProps {
    activity: ActivityDetails[];
    hasNext: boolean;
    onFetch: () => void;
}

function ActivityList({activity, onFetch, hasNext}: ActivityListProps) {
    const app = useAppContext();

    useEffect(() => {
        let shouldBreak = false;
        void (async () => {
            for (const item of activity) {
                if (shouldBreak) break;
                switch (item.type) {
                    case 'new_reply':
                        await communityPosts.prefetchDetails(
                            app,
                            item.post.id,
                            {staleTime: Infinity},
                        );
                        break;
                    case 'indirect_replies':
                        await communityPosts.prefetchDetails(
                            app,
                            item.commonDenominator.id,
                            {staleTime: Infinity},
                        );
                        break;
                    case 'new_request':
                        await users.prefetchDetails(app, item.from.id, {
                            staleTime: Infinity,
                        });
                        break;
                    case 'mention':
                        await communityPosts.prefetchDetails(
                            app,
                            item.post.id,
                            {staleTime: Infinity},
                        );
                        break;
                    default:
                        item satisfies never;
                }
            }
        })();
        return () => {
            shouldBreak = true;
        };
    }, []);

    const timeGroups = Object.groupBy(activity, activity => {
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const startOfYesterday = new Date();
        startOfYesterday.setDate(startOfToday.getDate() - 1);
        startOfYesterday.setHours(0, 0, 0, 0);

        let group: TimeGroup;
        const postDate = new Date(activity.instant);
        if (postDate > startOfToday) {
            group = 'today';
        } else if (postDate > startOfYesterday) {
            group = 'yesterday';
        } else {
            group = 'older';
        }

        return group;
    });

    const items = Object.entries(timeGroups).flatMap(
        ([timeGroup, activity]) => {
            return [
                {
                    key: timeGroup,
                    Component: (
                        <TimeGroupHeading timeGroup={timeGroup as TimeGroup} />
                    ),
                },
                ...activity.map(details => {
                    return {
                        key: details.id.toString(),
                        Component: (
                            <ActivityCard
                                id={details.id}
                                timeGroup={timeGroup as TimeGroup}
                            />
                        ),
                    };
                }),
            ];
        },
    );

    if (hasNext) {
        items.push({
            key: 'loader',
            Component: <Loader onAppear={onFetch} />,
        });
    }

    return <List items={items} />;
}

interface TimeGroupHeadingProps {
    timeGroup: TimeGroup;
}

function TimeGroupHeading({timeGroup}: TimeGroupHeadingProps) {
    const t = useTranslations('activity');

    let title;
    switch (timeGroup) {
        case 'today':
            title = t('today');
            break;
        case 'yesterday':
            title = t('yesterday');
            break;
        case 'older':
            title = t('older');
            break;
        default:
            timeGroup satisfies never;
    }

    return <p className="text-lg font-semibold">{title}</p>;
}

interface ActivityCardProps {
    id: ActivityId;
    timeGroup: TimeGroup;
}

function ActivityCard({id, timeGroup}: ActivityCardProps) {
    const app = useAppContext();

    const details = activity.useDetails(id).data;
    if (details === undefined) {
        throw new Error('Activity details must be present after loading');
    }

    const readMutation = useMutation({
        mutationKey: ['activityRead', id],
        mutationFn: async () => {
            await activity.setDetails(app, [
                {
                    ...details,
                    isRead: true,
                },
            ]);
            forceUnwrap(await app.backend.activityRead({id}));
        },
    });

    function beforeClick() {
        if (readMutation.isPending) return;
        readMutation.mutate();
    }

    let content;

    switch (details.type) {
        case 'new_reply':
            content = (
                <ReplyActivityCard
                    details={details}
                    timeGroup={timeGroup}
                    beforeClick={beforeClick}
                />
            );
            break;
        case 'indirect_replies':
            content = (
                <IndirectRepliesActivityCard
                    details={details}
                    timeGroup={timeGroup}
                    beforeClick={beforeClick}
                />
            );
            break;
        case 'new_request':
            content = (
                <NewRequestActivityCard
                    details={details}
                    timeGroup={timeGroup}
                    beforeClick={beforeClick}
                />
            );
            break;
        case 'mention':
            content = (
                <MentionActivityCard
                    details={details}
                    timeGroup={timeGroup}
                    beforeClick={beforeClick}
                />
            );
            break;
        default:
            details satisfies never;
    }

    return (
        <div
            className={cn(
                'rounded-xl cursor-pointer border border-border',
                details.isRead ? 'bg-card' : 'bg-primary/10',
            )}
        >
            {content}
        </div>
    );
}

export interface ReplyActivityCardProps {
    details: ActivityDetailsNewReply;
    timeGroup: TimeGroup;
    beforeClick: () => void;
}

function ReplyActivityCard({
    details,
    timeGroup,
    beforeClick,
}: ReplyActivityCardProps) {
    const t = useTranslations('activity');

    const navigate = useNavigate();
    const avatar = details.post.owner.avatar
        ? createFileLink(details.post.owner.avatar)
        : undefined;

    function navigateReplies(event: React.MouseEvent) {
        openBlankShortcut(event, {
            url: `/community/${details.post.id}/replies`,
            onNavigate: url =>
                void navigate(url, {
                    state: {
                        popDepth: 1,
                    },
                }),
        });
    }

    return (
        <div
            className="flex gap-2 items-center m-2"
            onClick={e => {
                if (window.getSelection()?.isCollapsed === false) return;
                beforeClick();
                void navigateReplies(e);
            }}
            onAuxClick={e => {
                beforeClick();
                void navigateReplies(e);
            }}
        >
            <span className="relative pb-2 pe-2">
                <StyledAvatar
                    avatarClassName="w-10 h-10"
                    nickname={details.post.owner.nickname}
                    src={avatar}
                />
                <Reply
                    className={cn(
                        'absolute bottom-0 right-0',
                        'w-6 h-6 bg-card border border-muted-foreground',
                        'rounded-full p-1',
                    )}
                />
            </span>
            <div className="flex flex-col min-w-0">
                <strong className="text-nowrap text-ellipsis overflow-hidden">
                    {details.post.owner.nickname}
                </strong>
                <div className="line-clamp-1 text-foreground break-words">
                    <MarkdownSpan
                        render={{
                            rich: details.post.rich,
                            mention: {onClick: undefined},
                        }}
                        singleLine
                    />
                </div>
            </div>
            <div className="flex-1" />
            <span
                title={details.instant.toLocaleString()}
                className={cn(
                    'flex items-center gap-1 text-sm text-muted-foreground',
                    'whitespace-nowrap',
                    timeGroup !== 'older' && 'hidden sm:inline-flex',
                )}
            >
                <Clock className="h-3 w-3" />
                {formatTimeAgo(t, details.instant)}
            </span>
        </div>
    );
}

export interface IndirectRepliesActivityCardProps {
    details: ActivityDetailsIndirectReplies;
    timeGroup: TimeGroup;
    beforeClick: () => void;
}

function IndirectRepliesActivityCard({
    details,
    timeGroup,
    beforeClick,
}: IndirectRepliesActivityCardProps) {
    const t = useTranslations('activity');

    const navigate = useNavigate();

    function plainPost(): CommunityPostDetailsPlain | null {
        return details.post.type === 'plain' ? details.post : null;
    }

    const avatar = plainPost()?.owner?.avatar
        ? createFileLink(plainPost()!.owner.avatar!)
        : undefined;

    const text = t('indirect_replies');

    function navigateReplies(event: React.MouseEvent) {
        openBlankShortcut(event, {
            url: `/community/${details.commonDenominator.id}/replies`,
            onNavigate: url =>
                void navigate(url, {
                    state: {
                        popDepth: 1,
                    },
                }),
        });
    }

    return (
        <div
            className="flex gap-2 items-center m-2"
            onClick={e => {
                if (window.getSelection()?.isCollapsed === false) return;
                beforeClick();
                void navigateReplies(e);
            }}
            onAuxClick={e => {
                beforeClick();
                void navigateReplies(e);
            }}
        >
            <span className="relative pb-2 pe-2">
                <StyledAvatar
                    avatarClassName="w-10 h-10"
                    nickname={plainPost()?.owner?.nickname ?? '?'}
                    src={avatar}
                />
                <Radio
                    className={cn(
                        'absolute bottom-0 right-0',
                        'w-6 h-6 bg-card border border-muted-foreground',
                        'rounded-full p-1',
                    )}
                />
            </span>
            <div className="flex flex-col min-w-0">
                <strong className="text-nowrap text-ellipsis overflow-hidden">
                    {text}
                </strong>
                <div className="line-clamp-1 text-foreground break-words">
                    {plainPost()?.rich?.markdown ? (
                        <MarkdownSpan
                            render={{
                                rich: plainPost()!.rich,
                                mention: {
                                    onClick: undefined,
                                },
                            }}
                            singleLine
                        />
                    ) : (
                        t('deleted_post')
                    )}
                </div>
            </div>
            <div className="flex-1" />
            <span
                title={details.instant.toLocaleString()}
                className={cn(
                    'flex items-center gap-1 text-sm text-muted-foreground',
                    'whitespace-nowrap',
                    timeGroup !== 'older' && 'hidden sm:inline-flex',
                )}
            >
                <Clock className="h-3 w-3" />
                {formatTimeAgo(t, details.instant)}
            </span>
        </div>
    );
}

export interface NewRequestActivityCardProps {
    details: ActivityDetailsNewRequest;
    timeGroup: TimeGroup;
    beforeClick: () => void;
}

function NewRequestActivityCard({
    details,
    timeGroup,
    beforeClick,
}: NewRequestActivityCardProps) {
    const t = useTranslations('activity');

    const navigate = useNavigate();
    const avatar = details.from.avatar
        ? createFileLink(details.from.avatar)
        : undefined;
    const text = t.rich(details.isMutual ? 'new-friend' : 'new-request', {
        nickname: details.from.nickname,
        b: text => <strong>{text}</strong>,
    });

    function navigateProfile(event: React.MouseEvent) {
        openBlankShortcut(event, {
            url: `/user/${details.from.id}`,
            onNavigate: url =>
                void navigate(url, {
                    state: {
                        popDepth: 1,
                    },
                }),
        });
    }

    return (
        <div
            className="flex gap-2 items-center m-2"
            onClick={e => {
                if (window.getSelection()?.isCollapsed === false) return;
                beforeClick();
                navigateProfile(e);
            }}
            onAuxClick={e => {
                beforeClick();
                navigateProfile(e);
            }}
        >
            <span className="relative pb-2 pe-2">
                <StyledAvatar
                    avatarClassName="w-10 h-10"
                    nickname={details.from.nickname}
                    src={avatar}
                />
                <User
                    className={cn(
                        'absolute bottom-0 right-0',
                        'w-6 h-6 bg-card border border-muted-foreground',
                        'rounded-full p-1',
                    )}
                />
            </span>
            <span className="line-clamp-2 text-foreground break-words">
                {text}
            </span>
            <div className="flex-1" />
            <span
                title={details.instant.toLocaleString()}
                className={cn(
                    'flex items-center gap-1 text-sm text-muted-foreground',
                    'whitespace-nowrap',
                    timeGroup !== 'older' && 'hidden sm:inline-flex',
                )}
            >
                <Clock className="h-3 w-3" />
                {formatTimeAgo(t, details.instant)}
            </span>
        </div>
    );
}

export interface MentionActivityCardProps {
    details: ActivityDetailsMention;
    timeGroup: TimeGroup;
    beforeClick: () => void;
}

function MentionActivityCard({
    details,
    timeGroup,
    beforeClick,
}: MentionActivityCardProps) {
    const t = useTranslations('activity');

    const navigate = useNavigate();
    const avatar = details.post.owner.avatar
        ? createFileLink(details.post.owner.avatar)
        : undefined;

    function navigateReplies(event: React.MouseEvent) {
        openBlankShortcut(event, {
            url: `/community/${details.post.id}/replies`,
            onNavigate: url =>
                void navigate(url, {
                    state: {
                        popDepth: 1,
                    },
                }),
        });
    }

    return (
        <div
            className="flex gap-2 items-center m-2"
            onClick={e => {
                if (window.getSelection()?.isCollapsed === false) return;
                beforeClick();
                void navigateReplies(e);
            }}
            onAuxClick={e => {
                beforeClick();
                void navigateReplies(e);
            }}
        >
            <span className="relative pb-2 pe-2">
                <StyledAvatar
                    avatarClassName="w-10 h-10"
                    nickname={details.post.owner.nickname}
                    src={avatar}
                />
                <AtSign
                    className={cn(
                        'absolute bottom-0 right-0',
                        'w-6 h-6 bg-card border border-muted-foreground',
                        'rounded-full p-1',
                    )}
                />
            </span>
            <div className="flex flex-col min-w-0">
                <strong className="text-nowrap text-ellipsis overflow-hidden">
                    {details.post.private && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Lock className="inline h-[1em] w-[1em] mt-px me-1 align-text-top" />
                            </TooltipTrigger>
                            <TooltipContent>
                                {t('private-tooltip')}
                            </TooltipContent>
                        </Tooltip>
                    )}
                    {details.post.owner.nickname}
                </strong>
                <div className="line-clamp-1 text-foreground break-words">
                    <MarkdownSpan
                        render={{
                            rich: details.post.rich,
                            mention: {onClick: undefined},
                        }}
                        singleLine
                    />
                </div>
            </div>
            <div className="flex-1" />
            <span
                title={details.instant.toLocaleString()}
                className={cn(
                    'flex items-center gap-1 text-sm text-muted-foreground',
                    'whitespace-nowrap',
                    timeGroup !== 'older' && 'hidden sm:inline-flex',
                )}
            >
                <Clock className="h-3 w-3" />
                {formatTimeAgo(t, details.instant)}
            </span>
        </div>
    );
}

interface LoaderProps {
    onAppear: () => void;
}

function Loader({onAppear}: LoaderProps) {
    useEffect(() => {
        onAppear();
    }, []);
    return <Loader2 className="h-4 w-4 animate-spin mx-auto" />;
}

function formatTimeAgo(
    t: ReturnType<typeof useTranslations<'activity'>>,
    iso8601: string,
) {
    const date = new Date(iso8601);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSecs < 60) return t('just_now');
    if (diffMins < 60) return t('minutes_ago', {count: diffMins});
    if (diffHours < 24) return t('hours_ago', {count: diffHours});
    if (diffDays < 7) return t('days_ago', {count: diffDays});
    return date.toLocaleDateString();
}

interface Item {
    key: string;
    Component: ReactElement;
}

interface ListProps {
    items: Item[];
}

interface ScrollState {
    initialOffset: number;
    initialMeasurementsCache: VirtualItem[];
}

function List({items}: ListProps) {
    'use no memo';

    const parentRef = useRef(null);

    const navigationType = useNavigationType();
    const saved = useMemo(() => {
        if (navigationType !== NavigationType.Pop) {
            return null;
        }
        return JSON.parse(
            sessionStorage.getItem('activity.scroll') ?? 'null',
        ) as ScrollState;
    }, [navigationType]);

    // eslint-disable-next-line react-hooks/incompatible-library
    const virtualizer = useVirtualizer({
        count: items.length,
        getItemKey: index => items[index].key,
        getScrollElement: () => parentRef.current,
        estimateSize: () => 1000,
        overscan: useOverscanAnimation(30),
        initialOffset: saved?.initialOffset,
        initialMeasurementsCache: saved?.initialMeasurementsCache,
        onChange: virtualizer => {
            if (virtualizer.isScrolling) return;
            sessionStorage.setItem(
                'activity.scroll',
                JSON.stringify({
                    initialOffset: virtualizer.scrollOffset,
                    initialMeasurementsCache: virtualizer.measurementsCache,
                }),
            );
        },
    });

    virtualizer.shouldAdjustScrollPositionOnItemSizeChange = (
        item,
        _delta,
        instance,
    ) => item.start < (instance.scrollOffset ?? 0);

    return (
        <div
            ref={parentRef}
            className="w-full h-full overflow-y-auto scrollbar-none px-4"
        >
            <div
                className="my-4"
                style={{
                    width: '100%',
                    height: `${virtualizer.getTotalSize()}px`,
                    position: 'relative',
                }}
            >
                {virtualizer.getVirtualItems().map(item => (
                    <div
                        key={item.key}
                        className="max-w-2xl"
                        ref={virtualizer.measureElement}
                        data-index={item.index}
                        style={{
                            position: 'absolute',
                            top: 0,
                            left: '50%',
                            transform: `translate(-50%, ${item.start}px)`,
                            width: '100%',
                        }}
                    >
                        {items[item.index].Component}
                        <div className="h-2" />
                    </div>
                ))}
            </div>
        </div>
    );
}

function useOverscanAnimation(target: number): number {
    const [overscan, setOverscan] = useState(0);
    useEffect(() => {
        if (overscan >= target) return;
        const callback = window.setTimeout(() => {
            setOverscan(value => value + 1);
        }, 100);
        return () => window.clearTimeout(callback);
    }, [overscan]);
    return overscan;
}

function useAcknowledgeUnreads(id: ActivityId | undefined) {
    const app = useAppContext();

    const mutation = useMutation({
        mutationKey: ['activityAcknowledgeUnreads'],
        mutationFn: async () => {
            app.queryClient.setQueryData(['activityNewUnreads'], {
                type: 'none',
            });
            const result = await app.backend.activityAcknowledgeUnreads();
            return forceUnwrap(result);
        },
    });

    useEffect(() => {
        if (!mutation.isPending) {
            mutation.mutate();
        }
    }, [id]);
}
