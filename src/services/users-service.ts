import {Resource} from '@/network/resource';
import {UserDetailsResponse} from '@/network/friendly-client';
import {UserId} from '@/types/user-details';
import {useEffect} from 'react';
import {useQuery, queryOptions} from '@tanstack/react-query';
import {AppContext} from '@/app.context';
import {forceUnwrap} from '@/network/result';
import {useSession} from '@/components/session-provider';

function userOptions(app: AppContext, id: UserId) {
    return queryOptions({
        queryKey: ['user', id],
        queryFn: async () => {
            const userPair = await app.storage.userAccessHashes.get(id);
            const accessHash = userPair.accessHash;
            const result = await app.backend.getUserDetailsById2(
                id,
                accessHash,
            );
            return forceUnwrap(result);
        },
    });
}

function selfOptions(app: AppContext) {
    return queryOptions({
        queryKey: ['self'],
        queryFn: async () => {
            const result = await app.backend.getUserDetails2();
            return forceUnwrap(result);
        },
    });
}

function use(app: AppContext) {
    const session = useSession();
    useEffect(() => {
        if (session.status !== 'authed') return;
        void app.queryClient.invalidateQueries(selfOptions(app));
    }, [app, session.status]);
}

function self(app: AppContext): Resource<UserDetailsResponse> {
    const cache = app.queryClient
        .getQueryCache()
        .find({queryKey: selfOptions(app).queryKey});
    return Resource.ofQuery(cache?.state);
}

function ensureCachedSelf(app: AppContext): Promise<UserDetailsResponse> {
    return app.queryClient.query({
        ...selfOptions(app),
        retry: true,
        staleTime: 'static',
    });
}

function ensureFreshSelf(app: AppContext): Promise<UserDetailsResponse> {
    return app.queryClient.query({
        ...selfOptions(app),
        retry: true,
        staleTime: 0,
    });
}

function setSelf(app: AppContext, value?: UserDetailsResponse) {
    app.queryClient.setQueryData(selfOptions(app).queryKey, value);
}

function useSelf(app: AppContext): Resource<UserDetailsResponse> {
    const query = useQuery(selfOptions(app));
    return Resource.ofUseQuery(query);
}
export interface PrefetchDetailsOptions {
    staleTime: number;
}

function prefetchDetails(
    app: AppContext,
    id: UserId,
    options?: PrefetchDetailsOptions,
) {
    return app.queryClient
        .query({
            ...userOptions(app, id),
            staleTime: options?.staleTime,
        })
        .catch(() => {});
}

export const users = {
    use,
    self,
    setSelf,
    ensureCachedSelf,
    ensureFreshSelf,
    useSelf,
    prefetchDetails,
};
