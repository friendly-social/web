import {useImagePreviewerController} from '@/components/image-previewer';
import {useScaffoldContext} from '@/app/scaffold';
import {useAppRouter} from '@/components/app-router-provider';
import {useBackend} from '@/backend.context';
import * as authService from '@/services/auth-service';
import {useAppContext} from '@/app.context';
import {
    InfiniteData,
    UseInfiniteQueryResult,
    useQueryClient,
    UseQueryResult,
} from '@tanstack/react-query';
import {FriendsBlock} from './friends-block';
import {forceUnwrap} from '@/network/result';
import {cn} from '@/lib/utils';
import {createFileLink} from '@/lib/utils';
import {useMutation, useQuery} from '@tanstack/react-query';
import {
    Activity,
    Loader2,
    UserXIcon,
    ChevronLeft,
    Ellipsis,
} from 'lucide-react';
import {useTranslations} from 'use-intl';
import {
    useMemo,
    useLayoutEffect,
    useEffect,
    ReactElement,
    useRef,
    useState,
    RefObject,
} from 'react';
import {UserDetails, UserId} from '@/types/user-details';
import {Badge} from '@/components/ui/badge';
import {
    useNavigate,
    useParams,
    useLocation,
    useNavigationType,
    NavigationType,
} from 'react-router';
import {useFriendlyStorage} from '@/components/friendly-storage-provider';
import {ProfileDescription} from '@/components/profile-description';
import {Button} from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {ConfirmationDialog} from '@/components/confirmation-dialog';
import {StyledAvatar} from '@/components/styled-avatar';
import {
    CommunityFromResponse,
    UserDetailsResponse,
} from '@/network/friendly-client';
import {createPostsBlock} from './posts-block';
import {
    useVirtualizer,
    VirtualItem,
    Virtualizer,
} from '@tanstack/react-virtual';
import {communityPosts} from '@/services/community-posts-service';

interface ProfileHeaderProps {
    userDetails: UserDetails;
    onRequest: () => void;
    onDecline: () => void;
}

function ProfileHeader({
    userDetails,
    onRequest,
    onDecline,
}: ProfileHeaderProps) {
    const avatarUrl = useMemo(
        () => (userDetails?.avatar ? createFileLink(userDetails.avatar) : ''),
        [userDetails],
    );

    const imagePreviewer = useImagePreviewerController();

    return (
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 w-full">
            <div className="flex flex-row sm:flex-col items-center sm:items-start gap-4">
                <StyledAvatar
                    avatarClassName="w-20 h-20 ring-2 ring-background shadow-sm"
                    src={avatarUrl}
                    nickname={userDetails?.nickname}
                    isFrozen={userDetails?.isFrozen ?? false}
                    onImageClick={e => {
                        e.stopPropagation();
                        void imagePreviewer.setPayload({
                            type: 'open',
                            src: e.currentTarget.src,
                        });
                    }}
                />
            </div>

            <div
                className={cn(
                    'flex flex-1 flex-col gap-1 items-center w-full',
                    'sm:items-start sm:min-w-0',
                )}
            >
                <p className="font-bold text-xl text-foreground truncate md:w-full max-w-full">
                    {userDetails?.nickname}
                </p>

                <ProfileDescription
                    description={userDetails.description}
                    socialLink={userDetails.socialLink}
                />
            </div>

            <div
                className={cn(
                    'flex sm:flex-col gap-2 sm:ml-auto w-full sm:w-auto',
                    userDetails.friendship === 'friends'
                        ? 'hidden md:flex'
                        : '',
                )}
            >
                <ProfileDropdown
                    onDecline={onDecline}
                    showDecline={userDetails.friendship === 'friends'}
                />
                <ActionButton userDetails={userDetails} onRequest={onRequest} />
            </div>
        </div>
    );
}

function InterestsBlock({interests}: {interests: string[]}) {
    const t = useTranslations('profile');

    if (interests.length === 0) return;

    return (
        <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold uppercase text-foreground">
                {t('interests')}
            </p>
            <div className="flex flex-row gap-2 flex-wrap">
                {interests.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        {t('no_interests')}
                    </p>
                ) : (
                    interests.map(interest => (
                        <Badge key={interest} variant="secondary">
                            {interest}
                        </Badge>
                    ))
                )}
            </div>
        </div>
    );
}

export default function UserPage() {
    const navigate = useNavigate();
    const app = useAppContext();

    const {id} = useParams();
    const userId = Number(id);
    const selfId = authService.get(app)?.id;

    useEffect(() => {
        if (userId === selfId) {
            void navigate('/profile', {replace: true});
        }
    }, [userId, selfId]);

    if (userId === selfId) {
        return;
    }

    return <UserPageGuarded userId={userId} />;
}

interface UserPageGuardedProps {
    userId: number;
}

function UserPageGuarded({userId}: UserPageGuardedProps) {
    'use no memo';

    const t = useTranslations('profile');
    const backend = useBackend();
    const storage = useFriendlyStorage();
    const queryClient = useQueryClient();

    const userKey = ['user', userId];

    const {mutate: declineFriend, isPending: isDeclinePending} = useMutation({
        mutationFn: async () => {
            forceUnwrap(
                await backend.declineFriendRequest({
                    userId: userId,
                    userAccessHash: (await storage.userAccessHashes.get(userId))
                        .accessHash,
                }),
            );
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: userKey,
            });
            void queryClient.invalidateQueries({
                queryKey: ['activityNewUnreads'],
            });
        },
    });
    const {mutate: requestFriend, isPending: isRequestPending} = useMutation({
        mutationFn: async () => {
            forceUnwrap(
                await backend.sendFriendRequest({
                    userId: userId,
                    userAccessHash: (await storage.userAccessHashes.get(userId))
                        .accessHash,
                }),
            );
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: userKey,
            });
            void queryClient.invalidateQueries({
                queryKey: ['activityNewUnreads'],
            });
        },
    });

    const userQuery = useQuery({
        queryKey: userKey,
        queryFn: async () => {
            const userPair = await storage.userAccessHashes.get(userId);
            const accessHash = userPair.accessHash;
            const result = await backend.getUserDetailsById2(
                userId,
                accessHash,
            );
            return forceUnwrap(result);
        },
    });

    const pending = userQuery.isPending || isDeclinePending || isRequestPending;
    const error = userQuery.data === undefined;

    let content;

    if (pending) {
        content = (
            <div className="px-4 sm:px-8">
                <div className="mx-auto max-w-2xl">
                    <BackChevron />
                    <div
                        className={cn(
                            'md:bg-card md:rounded-xl md:border md:border-border',
                            'overflow-hidden transition-colors',
                            'flex h-[50vh] items-center justify-center',
                        )}
                    >
                        <Loader2
                            className={cn(
                                'h-10 w-10 animate-spin text-muted-foreground',
                            )}
                        />
                    </div>
                </div>
            </div>
        );
    } else if (error) {
        content = (
            <div className="px-4 sm:px-8">
                <div className="mx-auto max-w-2xl">
                    <BackChevron />
                    <div
                        className={cn(
                            'md:bg-card md:rounded-xl md:border md:border-border',
                            'overflow-hidden transition-colors mx-auto max-w-2xl',
                            'flex flex-col h-[50vh] items-center justify-center',
                        )}
                    >
                        <Activity
                            className={cn(
                                'h-10 w-10 animate-pulse text-foreground/80',
                            )}
                        />
                        <p>{userQuery.error?.message ?? t('unknown_error')}</p>
                    </div>
                </div>
            </div>
        );
    } else {
        content =
            userQuery.data?.user?.friendship === 'friends' ? (
                <LoadPostsIfFriends
                    user={userQuery}
                    onRequest={() => requestFriend()}
                    onDecline={() => declineFriend()}
                />
            ) : (
                <ProfilePageLoaded
                    user={userQuery}
                    onRequest={() => requestFriend()}
                    onDecline={() => declineFriend()}
                />
            );
    }

    return content;
}

interface BackChevronProps {
    className?: string;
}

function BackChevron({className}: BackChevronProps) {
    const t = useTranslations('profile');
    return (
        <a
            className={cn(
                'block p-2 w-full md:bg-card',
                'md:bg-transparent',
                'text-muted-foreground',
                className,
            )}
            onClick={() => history.back()}
        >
            <span className="flex items-center cursor-pointer hover:underline">
                <ChevronLeft className="inline" />
                {t('go-back')}
            </span>
        </a>
    );
}

interface ActionButtonProps {
    userDetails: UserDetails;
    onRequest: () => void;
}

// key is used in buttons, because there was a bug reported by Yura which
// left 2 states at the same time and that _might_ be fixed by adding key here.
//
// The bug was that you click send request and it leaves both texts overlapping,
// one being Send request and another being Request sent.
function ActionButton({userDetails, onRequest}: ActionButtonProps) {
    const t = useTranslations('profile');
    if (userDetails.friendship === 'friends') {
        return;
    } else if (userDetails.friendship === 'incomingRequest') {
        return (
            <Button
                key="incomingRequest"
                variant="secondary"
                onClick={() => onRequest()}
                className="grow-1 sm:grow-0 cursor-pointer"
            >
                {t('accept-request')}
            </Button>
        );
    } else if (userDetails.friendship === 'outgoingRequest') {
        return (
            <Button
                disabled
                key="outgoingRequest"
                variant="secondary"
                className="grow-1 sm:grow-0 cursor-pointer"
            >
                {t('request-sent')}
            </Button>
        );
    } else {
        return (
            <Button
                variant="secondary"
                key="sendRequest"
                onClick={() => onRequest()}
                className="grow-1 sm:grow-0 cursor-pointer"
            >
                {t('send-request')}
            </Button>
        );
    }
}

interface ProfileDropdownProps {
    showDecline: boolean;
    onDecline: () => void;
}

function ProfileDropdown({onDecline, showDecline}: ProfileDropdownProps) {
    const tProfile = useTranslations('profile');
    const tRemoveFriendDialog = useTranslations('remove-friend-dialog');

    const removeFriendDialog = useRemoveFriendDialogController();
    const topBar = useScaffoldContext().topBar;

    // some other props in the future?
    const showMenu = showDecline;

    let dropdownContent = null;

    if (showMenu) {
        dropdownContent = (
            <DropdownMenuGroup>
                <DropdownMenuItem
                    variant="destructive"
                    onClick={() => void removeFriendDialog.setOpen(true)}
                >
                    <UserXIcon className="size-4" />
                    {tProfile('dropdown.remove_friend')}
                </DropdownMenuItem>
            </DropdownMenuGroup>
        );
    }

    useLayoutEffect(() => {
        if (dropdownContent === null) return;
        topBar.setDropdownMenu({
            showDesktop: false,
            Content: dropdownContent,
        });
        return () => topBar.setDropdownMenu(null);
    }, [dropdownContent]);

    if (!showMenu) {
        return;
    }

    return (
        <div className="hidden md:block">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="secondary" className="cursor-pointer">
                        <Ellipsis />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>{dropdownContent}</DropdownMenuContent>
            </DropdownMenu>

            <ConfirmationDialog
                variant="default"
                icon={<UserXIcon />}
                title={tRemoveFriendDialog('title')}
                description={tRemoveFriendDialog('description')}
                actionLabel={tRemoveFriendDialog('action')}
                cancelLabel={tRemoveFriendDialog('cancel')}
                onAction={onDecline}
                open={removeFriendDialog.open}
                onOpenChange={value => void removeFriendDialog.setOpen(value)}
            />
        </div>
    );
}

interface LoadPostsIfFriendsProps {
    user: UseQueryResult<UserDetailsResponse>;
    onRequest: () => void;
    onDecline: () => void;
}

function LoadPostsIfFriends({
    user,
    onRequest,
    onDecline,
}: LoadPostsIfFriendsProps) {
    const app = useAppContext();
    const posts = communityPosts.useFrom({app, user: user.data!.user});
    return (
        <ProfilePageLoaded
            user={user}
            posts={posts}
            onRequest={onRequest}
            onDecline={onDecline}
        />
    );
}

// todo: make /details also return posts
interface ProfilePageLoadedProps {
    user: UseQueryResult<UserDetailsResponse>;
    posts?: UseInfiniteQueryResult<InfiniteData<CommunityFromResponse>>;
    onRequest: () => void;
    onDecline: () => void;
}

function ProfilePageLoaded({
    user,
    posts,
    onRequest,
    onDecline,
}: ProfilePageLoadedProps) {
    'use no memo';

    const showPosts = posts?.data && posts.data.pages[0].data.length > 0;

    const t = useTranslations('profile');
    const parentRef = useRef<HTMLDivElement | null>(null);
    const items: Item[] = [];

    items.push({
        key: 'header',
        Component: (
            <>
                <div className="px-4 sm:px-8">
                    <div className="max-w-2xl mx-auto">
                        <BackChevron className="px-0" />
                        <div
                            className={cn(
                                'flex flex-col gap-4',
                                'pt-8 md:px-8 md:pb-12',
                                'transition-colors',
                                'md:bg-card md:rounded-xl md:border',
                                'md:border-border',
                            )}
                        >
                            <ProfileHeader
                                userDetails={user.data!.user}
                                onRequest={onRequest}
                                onDecline={onDecline}
                            />
                            <InterestsBlock
                                interests={user.data!.user.interests}
                            />
                            {user.data!.commonFriends!.length > 0 && (
                                <FriendsBlock
                                    friends={user.data!.commonFriends!}
                                    id={user.data!.user.id}
                                />
                            )}
                            {showPosts && (
                                <span
                                    className={cn(
                                        'flex-1 text-sm font-semibold',
                                        'uppercase text-foreground',
                                        'md:hidden',
                                    )}
                                >
                                    {t('community')}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </>
        ),
    });

    if (showPosts) {
        items.push(...createPostsBlock({posts: posts}));
    }

    const virtualizer = useListVirtualizer({
        items,
        parentRef,
        id: user.data!.user.id,
    });

    return (
        <List virtualizer={virtualizer} parentRef={parentRef} items={items} />
    );
}

export interface Item {
    key: string;
    Component: ReactElement;
}

interface ScrollState {
    initialOffset: number;
    initialMeasurementsCache: VirtualItem[];
}

export interface ListVirtualizerProps {
    id: UserId;
    items: Item[];
    parentRef: React.RefObject<HTMLDivElement | null>;
}

export function useListVirtualizer({
    items,
    parentRef,
    id,
}: ListVirtualizerProps) {
    const navigationType = useNavigationType();
    const saved = useMemo(() => {
        if (navigationType !== NavigationType.Pop) {
            return null;
        }
        return JSON.parse(
            sessionStorage.getItem('profile.scroll') ?? 'null',
        ) as ScrollState;
    }, [navigationType]);

    // eslint-disable-next-line react-hooks/incompatible-library
    const virtualizer = useVirtualizer({
        count: items.length,
        getItemKey: index => items[index].key,
        getScrollElement: () => parentRef.current,
        estimateSize: () => 1000,
        overscan: useOverscanAnimation(10),
        initialOffset: saved?.initialOffset,
        initialMeasurementsCache: saved?.initialMeasurementsCache,
        onChange: virtualizer => {
            if (virtualizer.isScrolling) return;
            sessionStorage.setItem(
                `user.${id}.scroll`,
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

    return virtualizer;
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

interface ListProps {
    virtualizer: Virtualizer<HTMLDivElement, Element>;
    parentRef: RefObject<HTMLDivElement | null>;
    items: Item[];
}

// PARENT CONTAINER SHOULD 'use no memo';
function List({virtualizer, parentRef, items}: ListProps) {
    'use no memo';
    return (
        <div
            ref={parentRef}
            className="w-full h-full overflow-y-auto scrollbar-none"
        >
            <div
                className="mb-4"
                style={{
                    width: '100%',
                    height: `${virtualizer.getTotalSize()}px`,
                    position: 'relative',
                }}
            >
                {virtualizer.getVirtualItems().map(item => (
                    <div
                        key={item.key}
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
                        <div className="h-4" />
                    </div>
                ))}
            </div>
        </div>
    );
}

type RemoveFriendDialogState = {removeFriendDialog?: true} | null;

export interface RemoveFriendDialogController {
    open: boolean;
    setOpen: (open: boolean) => Promise<void>;
}

export function useRemoveFriendDialogController(): RemoveFriendDialogController {
    const router = useAppRouter();
    const location = useLocation();
    const navigate = useNavigate();

    const open = !!(location.state as RemoveFriendDialogState)
        ?.removeFriendDialog;

    function setOpen(value: boolean) {
        const location = router.location();
        if (value) {
            return navigate(location, {
                state: {
                    ...(location.state as object),
                    removeFriendDialog: true,
                },
            }) as Promise<void>;
        } else {
            return navigate(-1) as Promise<void>;
        }
    }

    return {
        open,
        setOpen,
    };
}
