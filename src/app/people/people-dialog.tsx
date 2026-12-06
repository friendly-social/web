import {Badge} from '@/components/ui/badge';
import {useImagePreviewerController} from '@/components/image-previewer';
import {Button} from '@/components/ui/button';
import {useFriendlyStorage} from '@/components/friendly-storage-provider';
import {cn, createFileLink} from '@/lib/utils';
import {FeedItem} from '@/network/friendly-client';
import {UserDetails} from '@/types/user-details';
import {Check, Heart, X} from 'lucide-react';
import {useNavigate} from 'react-router';
import {useTranslations} from 'use-intl';
import {StyledAvatar} from '@/components/styled-avatar';
import {AvatarGroup, AvatarGroupCount} from '@/components/ui/avatar';
import {
    AllFriendsList,
    useAllFriendsDialogController,
} from '@/app/profile/all-friends-list';
import {lazy} from 'react';

const MarkdownArea = lazy(() =>
    import('@/components/ui/markdown-area').then(m => ({
        default: m.MarkdownArea,
    })),
);

interface PeopleDialogProps {
    selectedCard: FeedItem;
    loading: boolean;
    handleReview: (direction: SwipeDirection) => void;
}

export type SwipeDirection = 'left' | 'right';

export function PeopleDialog({
    selectedCard,
    loading,
    handleReview,
}: PeopleDialogProps) {
    const t = useTranslations('profile.people');
    const storage = useFriendlyStorage();
    const navigate = useNavigate();
    const allFriends = useAllFriendsDialogController();

    const imagePreviewer = useImagePreviewerController();

    async function routeToUser(friend: UserDetails) {
        await storage.userAccessHashes.save([
            {
                id: friend.id,
                accessHash: friend.accessHash,
            },
        ]);
        await navigate(`/user/${friend.id}`);
    }

    return (
        <div
            key={selectedCard.details.id}
            className={cn(
                'w-full h-full sm:h-fit',
                'flex flex-col animate-fade-in',
            )}
        >
            <div className="relative w-full aspect-square overflow-hidden">
                <div className="absolute top-4 left-4 right-4 z-10 flex justify-between items-center gap-2">
                    <div className="flex justify-between flex-1">
                        <AvatarGroup className="space-x-2 ms-4">
                            {selectedCard.commonFriends
                                .slice(0, 5)
                                .map(friend => {
                                    return (
                                        <StyledAvatar
                                            avatarClassName={cn(
                                                'w-8 h-8 -ms-4',
                                                'cursor-pointer',
                                            )}
                                            key={friend.id}
                                            src={
                                                friend.avatar
                                                    ? createFileLink(
                                                          friend.avatar,
                                                      )
                                                    : undefined
                                            }
                                            nickname={friend.nickname}
                                            isFrozen={friend.isFrozen}
                                            onClick={() =>
                                                void routeToUser(friend)
                                            }
                                        />
                                    );
                                })}
                            {selectedCard.commonFriends.length > 5 && (
                                <AvatarGroupCount
                                    className="w-8 h-8 -ms-4 cursor-pointer"
                                    onClick={() =>
                                        void allFriends.setOpen(true)
                                    }
                                >
                                    +{selectedCard.commonFriends.length - 5}
                                </AvatarGroupCount>
                            )}
                        </AvatarGroup>
                        {(selectedCard.isRequest ||
                            selectedCard.isExtendedNetwork) && (
                            <Badge
                                variant="secondary"
                                className={cn(
                                    'bg-secondary/50',
                                    'backdrop-blur-md border rounded-md',
                                    'text-sm px-3 py-1',
                                )}
                            >
                                {selectedCard.isRequest
                                    ? t('requests_badge')
                                    : selectedCard.isExtendedNetwork
                                      ? t('extended_network')
                                      : null}
                            </Badge>
                        )}
                        <AllFriendsList friends={selectedCard.commonFriends} />
                    </div>
                </div>

                <StyledAvatar
                    avatarClassName="w-full h-full rounded-none object-cover"
                    src={
                        selectedCard.details.avatar
                            ? createFileLink(selectedCard.details.avatar)
                            : undefined
                    }
                    nickname={selectedCard.details.nickname}
                    onImageClick={e => {
                        e.stopPropagation();
                        void imagePreviewer.setPayload({
                            type: 'open',
                            src: e.currentTarget.src,
                        });
                    }}
                    avatarImageClassName="object-cover w-full h-full sm:rounded-tl-2xl sm:rounded-tr-2xl"
                    fallbackClassName={cn(
                        'text-6xl font-semibold',
                        'w-full h-full flex items-center justify-center',
                        'rounded-none sm:rounded-tl-2xl sm:rounded-tr-2xl',
                        'bg-muted',
                    )}
                    isFrozen={selectedCard.details.isFrozen}
                />

                <div
                    className={cn(
                        'absolute bottom-0 left-0 right-0 px-2',
                        'overflow-x-auto scrollbar-none flex gap-2',
                    )}
                >
                    {selectedCard.details.interests.map(interest => (
                        <Badge
                            key={interest}
                            variant="secondary"
                            className="px-2 py-1 mb-4 shadow-sm"
                        >
                            {interest}
                        </Badge>
                    ))}
                </div>
            </div>

            <div className="flex flex-col flex-1 shrink p-6 relative">
                <p className="text-2xl font-semibold text-foreground mb-2">
                    {selectedCard.details.nickname}
                </p>

                <div className="break-words text-sm leading-6 text-foreground">
                    {selectedCard.details.description ? (
                        <MarkdownArea
                            render={{
                                string: selectedCard.details.description,
                            }}
                            onImageClick={e => {
                                e.stopPropagation();
                                void imagePreviewer.setPayload({
                                    type: 'open',
                                    src: e.currentTarget.src,
                                });
                            }}
                        />
                    ) : (
                        <p>{t('no_description')}</p>
                    )}
                </div>
            </div>

            <div className="p-6 pt-0 relative sm:hidden">
                <div className="flex gap-4">
                    <Button
                        variant="outline"
                        className="flex-1 h-12 cursor-pointer"
                        disabled={loading}
                        onClick={() => handleReview('left')}
                    >
                        <X className="h-5 w-5 mr-2" />
                        {t('skip')}
                    </Button>
                    <Button
                        className="flex-1 h-12 cursor-pointer"
                        disabled={loading}
                        onClick={() => handleReview('right')}
                    >
                        {selectedCard.isRequest ? (
                            <Check className="h-5 w-5 mr-2" />
                        ) : (
                            <Heart className="h-5 w-5 mr-2" />
                        )}
                        {selectedCard.isRequest ? t('accept') : t('connect')}
                    </Button>
                </div>
            </div>
        </div>
    );
}
