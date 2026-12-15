import {UserDescriptor, UserDetails, UserId} from '@/types/user-details';
import {FileDescriptor} from '@/types/file-descriptor';
import {BackendLocale} from './backend-locale';
import axios, {AxiosInstance} from 'axios';
import {NetworkError} from '@/network/errors';
import {backendConfig} from './backend-config';
import {err, ok, Result} from './result';
import {RichDetails, RichPayload} from './rich-text';
import * as cbor from 'cbor2';

export const LATEST_COMPATIBLE = 2;

export interface FriendlyClient {
    setAuthToken(token: string | null, userId: string | null): void;
    generateAccount(
        request: GenerateAccountRequest,
    ): Promise<Result<GenerateAccountResponse, NetworkError>>;
    getUserDetails2(): Promise<Result<UserDetailsResponse, NetworkError>>;
    getUserDetailsById2(
        id: number,
        accessHash: string,
    ): Promise<Result<UserDetailsResponse, NetworkError>>;
    usersEdit(request: UsersEditRequest): Promise<Result<void, NetworkError>>;
    uploadFile(file: File): Promise<Result<FileDescriptor, NetworkError>>;
    preuploadFile(
        file: File,
    ): Promise<Result<FilePreuploadDescriptor, NetworkError>>;
    downloadFile(
        id: number,
        accessHash: string,
    ): Promise<Result<Blob, NetworkError>>;
    generateFriendInvitationToken(): Promise<
        Result<GenerateFriendInvitationTokenResponse, NetworkError>
    >;
    friendsGenerateForce(): Promise<
        Result<FriendsGenerateForceResponse, NetworkError>
    >;
    addFriend(
        request: AddFriendRequest,
    ): Promise<Result<AddFriendResponse, NetworkError>>;
    friendsAddDetails(
        request: FriendsAddDetailsRequest,
    ): Promise<Result<FriendsAddDetailsResponse, NetworkError>>;
    sendFriendRequest(
        request: SendFriendRequest,
    ): Promise<Result<void, NetworkError>>;
    declineFriendRequest(
        request: DeclineFriendRequest,
    ): Promise<Result<void, NetworkError>>;
    getNetworkDetails(): Promise<Result<NetworkDetailsResponse, NetworkError>>;
    getFeedQueue(): Promise<Result<FeedQueueResponse, NetworkError>>;
    emailLink(
        locale: BackendLocale,
        request: EmailLinkRequest,
    ): Promise<Result<void, NetworkError>>;
    emailConfirm(
        request: EmailConfirmRequest,
    ): Promise<Result<void, NetworkError>>;
    emailUnlink(): Promise<Result<void, NetworkError>>;
    authEmail(
        locale: BackendLocale,
        request: AuthEmailRequest,
    ): Promise<Result<void, NetworkError>>;
    authLogin(
        request: AuthLoginRequest,
    ): Promise<Result<AuthLoginResponse, NetworkError>>;
    authFirebase(
        request: AuthFirebaseRequest,
    ): Promise<Result<void, NetworkError>>;
    communityPost(
        request: CommunityPostRequest,
    ): Promise<Result<CommunityPostDetailsPlain, NetworkError>>;
    communityShare(
        request: CommunityShareRequest,
    ): Promise<Result<void, NetworkError>>;
    communityUnshare(
        request: CommunityUnshareRequest,
    ): Promise<Result<void, NetworkError>>;
    communityList(
        request: CommunityListRequest,
    ): Promise<Result<CommunityListResponse, NetworkError>>;
    communityFrom(
        request: CommunityFromRequest,
    ): Promise<Result<CommunityFromResponse, NetworkError>>;
    communityDetails2(
        request: CommunityDetailsRequest,
    ): Promise<Result<CommunityDetailsResponse, NetworkError>>;
    communityReplies2(
        request: CommunityRepliesRequest,
    ): Promise<Result<CommunityRepliesResponse, NetworkError>>;
    communityDelete(
        request: CommunityDeleteRequest,
    ): Promise<Result<void, NetworkError>>;
    communityEdit(
        id: CommunityPostId,
        request: CommunityEditRequest,
    ): Promise<Result<CommunityPostDetailsPlain, NetworkError>>;
    communityRead({
        id,
        accessHash,
    }: CommunityReadRequest): Promise<Result<void, NetworkError>>;
    activityList(
        request: ActivityListRequest,
    ): Promise<Result<ActivityListResponse, NetworkError>>;
    activityNewUnreads(): Promise<
        Result<ActivityNewUnreadsResponse, NetworkError>
    >;
    activityAcknowledgeUnreads(): Promise<Result<void, NetworkError>>;
    activityRead(
        request: ActivityReadRequest,
    ): Promise<Result<void, NetworkError>>;
    activityReadAll(): Promise<Result<void, NetworkError>>;
}

export class FriendlyClientImpl implements FriendlyClient {
    private client: AxiosInstance;
    private baseUrl: string;

    constructor(baseUrl: string = backendConfig.prod) {
        this.baseUrl = baseUrl;
        this.client = axios.create({
            baseURL: this.baseUrl,
            responseType: 'arraybuffer',
            headers: {
                'Content-Type': 'application/cbor',
                Accept: 'application/cbor',
                'X-Compatible': LATEST_COMPATIBLE,
            },
            transformRequest: (data, headers): unknown => {
                if (data === undefined) return;
                if (headers['Content-Type'] !== 'application/cbor') {
                    return data;
                }
                return cbor.encode(data);
            },
            transformResponse: (bytes, headers): unknown => {
                if (headers['content-type'] !== 'application/cbor') {
                    return bytes;
                }
                return cbor.decode(new Uint8Array(bytes));
            },
        });
    }

    private async safeRequest<T>(
        promise: Promise<T>,
    ): Promise<Result<T, NetworkError>> {
        try {
            const data = await promise;
            return ok(data);
        } catch (e) {
            if (axios.isAxiosError(e)) {
                if (e.response) {
                    if (e.response.status === 401) {
                        return err({
                            type: 'unauthorized',
                            status: e.response.status,
                        });
                    }

                    return err({
                        type: 'status',
                        status: e.response.status,
                    });
                }

                return err({
                    type: 'network',
                    message: e.message,
                });
            }

            return err({
                type: 'unknown',
                message: e instanceof Error ? e.message : 'unknown',
            });
        }
    }

    setAuthToken(token: string | null, userId: string | null) {
        if (token) {
            this.client.defaults.headers.common['X-User-Id'] = userId;
            this.client.defaults.headers.common['X-Token'] = token;
        } else {
            delete this.client.defaults.headers.common['X-User-Id'];
            delete this.client.defaults.headers.common['X-Token'];
        }
    }

    async generateAccount(
        request: GenerateAccountRequest,
    ): Promise<Result<GenerateAccountResponse, NetworkError>> {
        return this.safeRequest(
            this.client
                .post<GenerateAccountResponse>('/auth/generate', request)
                .then(r => r.data),
        );
    }

    async getUserDetails2(): Promise<
        Result<UserDetailsResponse, NetworkError>
    > {
        return this.safeRequest(
            this.client
                .get<UserDetailsResponse>('/users/details2')
                .then(r => r.data),
        );
    }

    async getUserDetailsById2(
        id: number,
        accessHash: string,
    ): Promise<Result<UserDetailsResponse, NetworkError>> {
        return this.safeRequest(
            this.client
                .get<UserDetailsResponse>(`/users/details2/${id}/${accessHash}`)
                .then(r => r.data),
        );
    }

    async usersEdit(
        request: UsersEditRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.safeRequest(this.client.patch('/users/edit', request));
    }

    async preuploadFile(
        file: File,
    ): Promise<Result<FilePreuploadDescriptor, NetworkError>> {
        const formData = new FormData();
        formData.append('file', file);

        return this.safeRequest(
            this.client
                .post<FilePreuploadDescriptor>('/files/preupload', formData, {
                    headers: {
                        'Content-Type': 'multipart/form-data',
                        'X-File-Size': file.size.toString(),
                    },
                })
                .then(r => r.data),
        );
    }

    async uploadFile(
        file: File,
    ): Promise<Result<FileDescriptor, NetworkError>> {
        const formData = new FormData();
        formData.append('file', file);

        return this.safeRequest(
            this.client
                .post<FileDescriptor>('/files/upload', formData, {
                    headers: {
                        'Content-Type': 'multipart/form-data',
                        'X-File-Size': file.size.toString(),
                    },
                })
                .then(r => r.data),
        );
    }

    async downloadFile(
        id: number,
        accessHash: string,
    ): Promise<Result<Blob, NetworkError>> {
        return this.safeRequest(
            this.client
                .get<Blob>(`/files/download/${id}/${accessHash}`, {
                    responseType: 'blob',
                })
                .then(r => r.data),
        );
    }

    async generateFriendInvitationToken(): Promise<
        Result<GenerateFriendInvitationTokenResponse, NetworkError>
    > {
        return this.safeRequest(
            this.client
                .post<GenerateFriendInvitationTokenResponse>(
                    '/friends/generate',
                )
                .then(r => r.data),
        );
    }

    async friendsGenerateForce(): Promise<
        Result<FriendsGenerateForceResponse, NetworkError>
    > {
        return this.safeRequest(
            this.client
                .post<GenerateFriendInvitationTokenResponse>(
                    '/friends/generate/force',
                )
                .then(r => r.data),
        );
    }

    async addFriend(
        request: AddFriendRequest,
    ): Promise<Result<AddFriendResponse, NetworkError>> {
        return this.safeRequest(
            this.client
                .post<AddFriendResponse>('/friends/add', request)
                .then(r => r.data),
        );
    }

    friendsAddDetails({
        token,
    }: FriendsAddDetailsRequest): Promise<
        Result<FriendsAddDetailsResponse, NetworkError>
    > {
        return this.safeRequest(
            this.client
                .get<FriendsAddDetailsResponse>(`/friends/add/details/${token}`)
                .then(r => r.data),
        );
    }

    async sendFriendRequest(
        request: SendFriendRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client.post('/friends/request', request).then(() => undefined),
        );
    }

    async declineFriendRequest(
        request: DeclineFriendRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client.post('/friends/decline', request).then(() => undefined),
        );
    }

    async getNetworkDetails(): Promise<
        Result<NetworkDetailsResponse, NetworkError>
    > {
        return this.safeRequest(
            this.client
                .get<NetworkDetailsResponse>('/network/details')
                .then(r => r.data),
        );
    }

    async getFeedQueue(): Promise<Result<FeedQueueResponse, NetworkError>> {
        return this.safeRequest(
            this.client.get<FeedQueueResponse>('/feed/queue').then(r => r.data),
        );
    }

    emailLink(
        locale: 'ru' | 'en',
        request: EmailLinkRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client
                .post('/email/link', request, {
                    headers: {
                        'X-Locale': locale,
                    },
                })
                .then(() => undefined),
        );
    }

    emailConfirm(
        request: EmailConfirmRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client.post('/email/confirm', request).then(() => undefined),
        );
    }

    emailUnlink(): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client.post('/email/unlink').then(() => undefined),
        );
    }

    authEmail(
        locale: BackendLocale,
        request: AuthEmailRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client
                .post('/auth/email', request, {
                    headers: {
                        'X-Locale': locale,
                    },
                })
                .then(() => undefined),
        );
    }
    authLogin(
        request: AuthLoginRequest,
    ): Promise<Result<AuthLoginResponse, NetworkError>> {
        return this.safeRequest(
            this.client
                .post<AuthLoginResponse>('/auth/login', request)
                .then(r => r.data),
        );
    }
    authFirebase(
        request: AuthFirebaseRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.safeRequest(this.client.post('/auth/firebase', request));
    }

    communityPost(
        request: CommunityPostRequest,
    ): Promise<Result<CommunityPostDetailsPlain, NetworkError>> {
        return this.safeRequest(
            this.client
                .post<CommunityPostDetailsPlain>('/community', request)
                .then(r => r.data),
        );
    }

    communityShare(
        request: CommunityShareRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client
                .post(
                    `/community/${request.post.id}/${request.post.accessHash}/share`,
                    request,
                )
                .then(() => undefined),
        );
    }

    communityUnshare(
        request: CommunityUnshareRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client
                .post(
                    `/community/${request.post.id}/${request.post.accessHash}/unshare`,
                    request,
                )
                .then(() => undefined),
        );
    }

    communityList({
        cursorId,
    }: CommunityListRequest): Promise<
        Result<CommunityListResponse, NetworkError>
    > {
        return this.safeRequest(
            this.client
                .get<CommunityListResponse>(
                    cursorId
                        ? `/community/list/${cursorId}`
                        : '/community/list',
                )
                .then(r => r.data),
        );
    }

    communityFrom({
        cursorId,
        user,
    }: CommunityFromRequest): Promise<
        Result<CommunityFromResponse, NetworkError>
    > {
        return this.safeRequest(
            this.client
                .get<CommunityFromResponse>(
                    cursorId
                        ? `/community/from/${user.id}/${user.accessHash}/${cursorId}`
                        : `/community/from/${user.id}/${user.accessHash}`,
                )
                .then(r => r.data),
        );
    }

    communityDetails2({
        id,
        accessHash,
    }: CommunityDetailsRequest): Promise<
        Result<CommunityDetailsResponse, NetworkError>
    > {
        return this.safeRequest(
            this.client
                .get<CommunityDetailsResponse>(
                    `/community/2/${id}/${accessHash}`,
                )
                .then(r => r.data),
        );
    }

    communityReplies2({
        id,
        accessHash,
        cursorId,
    }: CommunityRepliesRequest): Promise<
        Result<CommunityRepliesResponse, NetworkError>
    > {
        return this.safeRequest(
            this.client
                .get<CommunityRepliesResponse>(
                    cursorId
                        ? `/community/${id}/${accessHash}/replies2/${cursorId}`
                        : `/community/${id}/${accessHash}/replies2/`,
                )
                .then(r => r.data),
        );
    }

    communityDelete({
        id,
    }: CommunityDeleteRequest): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client.post(`/community/${id}/delete`).then(() => undefined),
        );
    }

    communityEdit(
        id: CommunityPostId,
        request: CommunityEditRequest,
    ): Promise<Result<CommunityPostDetailsPlain, NetworkError>> {
        return this.safeRequest(
            this.client
                .post<CommunityPostDetailsPlain>(
                    `/community/${id}/edit`,
                    request,
                )
                .then(r => r.data),
        );
    }

    communityRead({
        id,
        accessHash,
    }: CommunityReadRequest): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client
                .post(`/community/${id}/${accessHash}/read`)
                .then(() => undefined),
        );
    }

    activityList({
        cursorId,
    }: ActivityListRequest): Promise<
        Result<ActivityListResponse, NetworkError>
    > {
        return this.safeRequest(
            this.client
                .get<ActivityListResponse>(
                    cursorId ? `/activity/list/${cursorId}` : '/activity/list',
                )
                .then(r => r.data),
        );
    }

    activityNewUnreads(): Promise<
        Result<ActivityNewUnreadsResponse, NetworkError>
    > {
        return this.safeRequest(
            this.client
                .get<ActivityNewUnreadsResponse>('/activity/unreads/new')
                .then(r => r.data),
        );
    }

    activityAcknowledgeUnreads(): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client
                .post('/activity/unreads/acknowledge')
                .then(() => undefined),
        );
    }

    activityRead({
        id,
    }: ActivityReadRequest): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client.post(`/activity/read/${id}`).then(() => undefined),
        );
    }

    activityReadAll(): Promise<Result<void, NetworkError>> {
        return this.safeRequest(
            this.client.post(`/activity/read/all`).then(() => undefined),
        );
    }
}

export interface GenerateAccountRequest {
    nickname: string;
    description: string;
    interests: string[];
    avatar: FileDescriptor | null;
    socialLink: string | null;
}

export interface GenerateAccountResponse {
    token: string;
    id: UserId;
    accessHash: string;
}

export interface UserDetailsResponse {
    user: UserDetails;
    commonFriends?: UserDetails[];
}

export interface UsersEditRequest {
    nickname: EditField<string>;
    description: EditField<string>;
    interests: EditField<string[]>;
    socialLink: EditField<string | null>;
    avatar: EditField<FileDescriptor | null>;
}

export interface EditField<T> {
    value: T;
}

export interface GenerateFriendInvitationTokenResponse {
    token: string;
    expiration: string;
}

export interface FriendsGenerateForceResponse {
    token: string;
}

export interface AddFriendRequest {
    token: string;
}

export interface AddFriendResponse {
    type: 'FriendTokenExpired' | 'Success';
}

export interface FriendsAddDetailsRequest {
    token: string;
}

export interface FriendsAddDetailsResponse {
    nickname: string;
    description: string;
    avatar: FileDescriptor;
    interests: string[];
}

export interface SendFriendRequest {
    userId: number;
    userAccessHash: string;
}

export interface DeclineFriendRequest {
    userId: number;
    userAccessHash: string;
}

export interface NetworkDetailsResponse {
    friends: UserDetails[];
}

export interface FeedItem {
    isRequest: boolean;
    isExtendedNetwork: boolean;
    commonFriends: UserDetails[];
    details: UserDetails;
}

export interface FeedQueueResponse {
    entries: FeedItem[];
}

export type TokenPermission = 'write' | 'read';

export interface EmailLinkRequest {
    email: string;
    permission?: TokenPermission;
}

export interface EmailConfirmRequest {
    code: number;
    permission?: TokenPermission;
}

export interface AuthEmailRequest {
    email: string;
}

export interface AuthLoginRequest {
    email: string;
    code: number;
}

export interface AuthLoginResponse {
    token: string;
    id: UserId;
    accessHash: string;
}

export interface AuthFirebaseRequest {
    firebaseToken: string;
}

export type CommunityPostId = number & {readonly __brand: unique symbol};
export type CommunityPostAccessHash = string & {
    readonly __brand: unique symbol;
};

export interface CommunityPostRequest {
    replyTo?: CommunityPostReplyTo;
    rich: CommunityPostRichPayload;
    private?: boolean;
}

export interface CommunityPostReplyTo {
    post: CommunityPostDescriptor;
    continueThread: boolean;
}

export const CommunityPostRichPayload = {
    MaxLength: 10_240,
    MaxEntities: 1000,
};

export type CommunityPostRichPayload = RichPayload & {
    readonly __brand: unique symbol;
};

export type CreateCommunityPostRichPayload =
    | {
          type: 'ok';
          payload: CommunityPostRichPayload;
      }
    | {
          type: 'fail';
          message: string;
      };

export function createCommunityPostRichPayload(
    payload: RichPayload,
): CreateCommunityPostRichPayload {
    const {markdown, entities} = payload;
    if (markdown.length > CommunityPostRichPayload.MaxLength) {
        return {
            type: 'fail',
            message:
                'CommunityPostRichPayload.markdown cannot be longer than ' +
                CommunityPostRichPayload.MaxLength,
        };
    }
    if (Object.keys(entities).length > CommunityPostRichPayload.MaxEntities) {
        return {
            type: 'fail',
            message:
                'CommunityPostRichPayload.entities cannot be longer than ' +
                CommunityPostRichPayload.MaxEntities,
        };
    }
    return {
        type: 'ok',
        payload: payload as CommunityPostRichPayload,
    };
}

export interface CommunityShareRequest {
    post: CommunityPostDescriptor;
}

export interface CommunityUnshareRequest {
    post: CommunityPostDescriptor;
}

export interface CommunityListRequest {
    cursorId: string | null;
}

export interface CommunityListResponse {
    data: CommunityPostDetailsPlain[];
    nextId: string | null;
}

export interface CommunityFromRequest {
    user: UserDescriptor;
    cursorId: string | null;
}

export interface CommunityFromResponse {
    data: CommunityPostDetailsPlain[];
    nextId: string | null;
}

export interface CommunityDetailsRequest {
    id: CommunityPostId;
    accessHash: CommunityPostAccessHash;
}

export interface CommunityDetailsResponse {
    post: CommunityPostDetails;
    replies: {
        data: CommunityPostReply[];
        nextId: string | null;
    };
    upstream: CommunityPostDetails[];
}

export interface CommunityRepliesRequest {
    id: number;
    accessHash: string;
    cursorId: string | null;
}

export interface CommunityRepliesResponse {
    data: CommunityPostReply[];
    nextId: string | null;
}

export interface CommunityDeleteRequest {
    id: number;
}

export interface CommunityEditRequest {
    rich: EditField<CommunityPostRichPayload>;
}

export interface CommunityReadRequest {
    id: number;
    accessHash: string;
}

export interface ActivityListRequest {
    cursorId: string | null;
}

export interface ActivityListResponse {
    data: ActivityDetails[];
    nextId: string | null;
}

export type ActivityNewUnreadsResponse =
    | {
          type: 'none';
      }
    | {
          type: 'some';
          activityId: ActivityId;
      };

export interface ActivityReadRequest {
    id: ActivityId;
}

export interface CommunityPostDescriptor {
    id: CommunityPostId;
    accessHash: CommunityPostAccessHash;
}

export type CommunityPostDetails =
    | ({type: 'plain'} & CommunityPostDetailsPlain)
    | ({type: 'deleted'} & CommunityPostDetailsDeleted);

export interface CommunityPostDetailsPlain {
    id: CommunityPostId;
    accessHash: CommunityPostAccessHash;
    instant: string;
    private: boolean;
    replyPreviews: UserDetails[];
    sharedBy: UserDetails[];
    newUnreadId: CommunityPostId | null;
    rich: RichDetails;
    owner: UserDetails;
    edited: boolean;
}

export interface CommunityPostDetailsDeleted {
    id: CommunityPostId;
    accessHash: CommunityPostAccessHash;
    instant: string;
    private: boolean;
    replyPreviews: UserDetails[];
    newUnreadId: CommunityPostId | null;
}

export type CommunityPostReply =
    | ({type: 'single'} & CommunityPostReplySingle)
    | ({type: 'thread'} & CommunityPostReplyThread);

export interface CommunityPostReplySingle {
    post: CommunityPostDetails;
}

export interface CommunityPostReplyThread {
    thread: CommunityPostDetails[];
}

export type ActivityId = number & {readonly __brand: unique symbol};

export type ActivityDetails =
    | ActivityDetailsNewReply
    | ActivityDetailsIndirectReplies
    | ActivityDetailsNewRequest
    | ActivityDetailsUnknown
    | ActivityDetailsMention;

export interface ActivityDetailsNewReply {
    type: 'new_reply';
    id: ActivityId;
    instant: string;
    isRead: boolean;
    post: CommunityPostDetailsPlain;
}

export interface ActivityDetailsIndirectReplies {
    type: 'indirect_replies';
    id: ActivityId;
    instant: string;
    isRead: boolean;
    post: CommunityPostDetails;
    commonDenominator: CommunityPostDetails;
}

export interface ActivityDetailsNewRequest {
    type: 'new_request';
    id: ActivityId;
    instant: string;
    isRead: boolean;
    from: UserDetails;
    isMutual: boolean;
}

export interface ActivityDetailsMention {
    type: 'mention';
    id: ActivityId;
    instant: string;
    isRead: boolean;
    post: CommunityPostDetailsPlain;
}

export interface ActivityDetailsUnknown {
    type: never;
    id: ActivityId;
    instant: string;
    isRead: boolean;
}

export interface FilePreuploadDescriptor {
    id: number;
    accessHash: string;
    readonly __brand: unique symbol;
}
