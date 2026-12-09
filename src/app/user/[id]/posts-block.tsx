import {CommunityFromResponse} from '@/network/friendly-client';
import {InfiniteData, UseInfiniteQueryResult} from '@tanstack/react-query';
import {Loader2} from 'lucide-react';
import React, {useEffect} from 'react';
import {Item} from './page';
import {CommunityPostCard} from '@/app/community/post';
import {cn} from 'cn';

export interface PostsBlockProps {
    posts: UseInfiniteQueryResult<InfiniteData<CommunityFromResponse>>;
}

export function createPostsBlock({posts}: PostsBlockProps): Item[] {
    const flat = posts.data!.pages.flatMap(response => response.data);
    const items: Item[] = [];

    items.push(
        ...flat.map(post => {
            return {
                key: post.id.toString(),
                Component: (
                    <div className="px-4 sm:px-8 md:px-8">
                        <CommunityPostCard
                            className={cn(
                                'bg-card rounded-xl border border-border',
                                'max-w-2xl mx-auto',
                            )}
                            postId={post.id}
                            minimizeToolbar={false}
                            minimizeText={true}
                            popDepth={1}
                        />
                    </div>
                ),
            };
        }),
    );

    if (posts.hasNextPage) {
        items.push({
            key: 'loader',
            Component: <Loader onAppear={() => void posts.fetchNextPage()} />,
        });
    }

    return items;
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
