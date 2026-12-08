import {useImagePreviewerController} from '@/components/image-previewer';
import {cn} from '@/lib/utils';
import {forceUnwrap} from '@/network/result';
import {users} from '@/services/users-service';
import {useAppContext} from '@/app.context';
import {
    useMemo,
    useCallback,
    useEffect,
    useRef,
    useState,
    RefObject,
    ReactElement,
} from 'react';
import {Badge} from '@/components/ui/badge';
import {Activity, Loader2, LogOut, Pencil, QrCodeIcon} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {
    useNavigate,
    useLocation,
    useNavigationType,
    NavigationType,
} from 'react-router';
import {useBackend} from '@/backend.context';
import {createFileLink} from '@/lib/utils';
import {
    InfiniteData,
    UseInfiniteQueryResult,
    useQuery,
    useQueryClient,
    UseQueryResult,
} from '@tanstack/react-query';
import {useSession} from '@/components/session-provider';
import {useTranslations} from 'use-intl';
import {EditProfileDialog, useEditDialogController} from '@/app/edit/dialog';
import {LogoutDialog, useLogoutDialogController} from '@/app/log-out-dialog';
import {ProfileDescription} from '@/components/profile-description';
import {FriendsBlock} from '@/app/profile/friends-block';
import {QrCodeDialog, useQrCodeDialogController} from '@/app/qr-code-dialog';
import {StyledAvatar} from '@/components/styled-avatar';
import {
    CommunityFromResponse,
    NetworkDetailsResponse,
    UserDetailsResponse,
} from '@/network/friendly-client';
import {communityPosts} from '@/services/community-posts-service';
import * as authService from '@/services/auth-service';
import {
    useVirtualizer,
    VirtualItem,
    Virtualizer,
} from '@tanstack/react-virtual';
import {Resource} from '@/network/resource';
import {createPostsBlock} from './posts-block';

type ProfileLocationState = {
    edit: boolean;
} | null;

function ProfileHeader({logOut}: {logOut: () => void}) {
    const t = useTranslations('profile');
    const app = useAppContext();
    const userDetails = users.self(app).data!.user;

    const avatarUrl = useMemo(
        () => (userDetails?.avatar ? createFileLink(userDetails.avatar) : ''),
        [userDetails],
    );

    const logout = useLogoutDialogController();
    const edit = useEditDialogController();
    const qrCode = useQrCodeDialogController();

    const onEditClick = useCallback(() => void edit.setOpen(true), []);

    const imagePreviewer = useImagePreviewerController();

    const navigate = useNavigate();
    const location = useLocation();
    const state = location.state as ProfileLocationState;
    const fired = useRef(false);

    useEffect(() => {
        if (fired.current) return;
        fired.current = true;
        if (!state?.edit) return;
        void (async () => {
            await navigate(location, {
                state: {...state, edit: undefined},
                replace: true,
            });
            onEditClick();
        })();
    }, [state?.edit]);

    return (
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 w-full">
            {userDetails && <EditProfileDialog />}
            <QrCodeDialog />
            <LogoutDialog
                suggestBindEmail={!userDetails?.email}
                onLogout={logOut}
                onBindEmail={() => {
                    void logout.setOpen(false).then(() => {
                        void edit.setOpen(true);
                    });
                }}
            />

            <div className="flex flex-row sm:flex-col items-center sm:items-start gap-4">
                <StyledAvatar
                    avatarClassName="w-20 h-20 ring-2 ring-background shadow-sm"
                    onImageClick={e => {
                        e.stopPropagation();
                        void imagePreviewer.setPayload({
                            type: 'open',
                            src: e.currentTarget.src,
                        });
                    }}
                    src={avatarUrl}
                    nickname={userDetails?.nickname}
                    isFrozen={userDetails?.isFrozen ?? false}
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

            <div className="flex sm:flex-col gap-2 sm:ml-auto w-full sm:w-auto">
                <Button
                    className="cursor-pointer flex-1 sm:flex-none"
                    variant="secondary"
                    onClick={() => void qrCode.setOpen(true)}
                >
                    <QrCodeIcon className="w-4 h-4" />
                    <p className="hidden sm:block">{t('qr.title')}</p>
                </Button>

                <Button
                    className="cursor-pointer flex-1 sm:flex-none"
                    variant="secondary"
                    onClick={onEditClick}
                >
                    <Pencil className="w-4 h-4" />
                    <p className="hidden sm:block">{t('edit_profile')}</p>
                </Button>

                <Button
                    className="cursor-pointer flex-1 sm:flex-none"
                    variant="secondary"
                    onClick={() => void logout.setOpen(true)}
                >
                    <LogOut className="w-4 h-4" />
                    <p className="hidden sm:block">{t('log_out')}</p>
                </Button>
            </div>
        </div>
    );
}

function InterestsBlock({interests}: {interests: string[]}) {
    const t = useTranslations('profile');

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

export function ProfilePage() {
    const t = useTranslations('profile');

    const app = useAppContext();
    const navigate = useNavigate();
    const backend = useBackend();
    const session = useSession();
    const queryClient = useQueryClient();

    const logOut = () => {
        queryClient.clear();
        session.logOut();
        void navigate('/sign-up');
    };

    const userQuery = users.useSelf(app);

    const networkQuery = useQuery({
        queryKey: ['networkDetails'],
        queryFn: async () => forceUnwrap(await backend.getNetworkDetails()),
    });

    const postsQuery = communityPosts.useFrom({
        app,
        user: authService.get(app)!,
    });

    const pending =
        userQuery.cache === 'empty' ||
        networkQuery.isPending ||
        postsQuery.isPending;

    const error =
        userQuery.data === undefined ||
        networkQuery.data === undefined ||
        postsQuery.data === undefined;

    let content;

    if (pending) {
        content = (
            <div className="md:m-8 md:mt-4">
                <div
                    className={cn(
                        'md:bg-card md:rounded-xl md:border md:border-border',
                        'transition-colors max-w-2xl mx-auto',
                    )}
                >
                    <div className="flex h-[50vh] w-full items-center justify-center">
                        <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
                    </div>
                </div>
            </div>
        );
    } else if (error) {
        content = (
            <div className="md:m-8 md:mt-4">
                <div
                    className={cn(
                        'md:bg-card md:rounded-xl md:border md:border-border',
                        'transition-colors max-w-2xl mx-auto',
                    )}
                >
                    <div className="flex flex-col h-[50vh] gap-4 w-full items-center justify-center">
                        <Activity className="h-10 w-10 animate-pulse text-foreground/80" />
                        <p>{t('unknown_error')}</p>
                    </div>
                </div>
            </div>
        );
    } else {
        content = (
            <ProfilePageLoaded
                user={userQuery}
                network={networkQuery}
                posts={postsQuery}
                logOut={logOut}
            />
        );
    }

    return content;
}

// todo: make /details also return posts
interface ProfilePageLoadedProps {
    user: Resource<UserDetailsResponse>;
    network: UseQueryResult<NetworkDetailsResponse>;
    posts: UseInfiniteQueryResult<InfiniteData<CommunityFromResponse>>;
    logOut: () => void;
}

function ProfilePageLoaded({
    user,
    network,
    posts,
    logOut,
}: ProfilePageLoadedProps) {
    'use no memo';

    const t = useTranslations('profile');
    const parentRef = useRef<HTMLDivElement | null>(null);
    const items: Item[] = [];

    items.push({
        key: 'header',
        Component: (
            <div className="px-4 pt-4 sm:px-8 sm:pt-8 md:px-8 md:pt-0">
                <div
                    className={cn(
                        'flex flex-col md:pb-12 md:p-8 gap-4',
                        'transition-colors',
                        'md:bg-card md:rounded-xl md:border md:border-border',
                        'md:max-w-2xl mx-auto',
                    )}
                >
                    <ProfileHeader logOut={logOut} />
                    <InterestsBlock interests={user.data!.user.interests} />
                    <FriendsBlock friends={network.data!.friends} />
                    <span
                        className={cn(
                            'flex-1 text-sm font-semibold',
                            'uppercase text-foreground',
                            'md:hidden',
                        )}
                    >
                        {t('community')}
                    </span>
                </div>
            </div>
        ),
    });

    items.push(...createPostsBlock({posts}));

    const virtualizer = useListVirtualizer({items, parentRef});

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
    items: Item[];
    parentRef: React.RefObject<HTMLDivElement | null>;
}

export function useListVirtualizer({items, parentRef}: ListVirtualizerProps) {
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
                'profile.scroll',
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
