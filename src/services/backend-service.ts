import {FileDescriptor} from '@/types/file-descriptor';
import {Authorization} from '@/types/authorization';
import {
    DeclineFriendRequest,
    FeedQueueResponse,
    FriendlyClient,
    GenerateAccountResponse,
    UserDetailsResponse,
    CommunityPostRequest,
    CommunityListRequest,
    CommunityListResponse,
    CommunityRepliesRequest,
    CommunityRepliesResponse,
    CommunityDetailsRequest,
    CommunityDetailsResponse,
    CommunityDeleteRequest,
    CommunityEditRequest,
    CommunityReadRequest,
    ActivityListRequest,
    ActivityListResponse,
    ActivityNewUnreadsResponse,
    ActivityReadRequest,
    NetworkDetailsResponse,
    SendFriendRequest,
    CommunityPostId,
    FilePreuploadDescriptor,
    GenerateFriendInvitationTokenResponse,
    FriendsAddDetailsRequest,
    CommunityPostDetailsPlain,
    CommunityFromResponse,
    CommunityFromRequest,
    CommunityShareRequest,
    CommunityUnshareRequest,
} from '@/network/friendly-client';
import {NetworkError} from '@/network/errors';
import {err, ok, Result} from '@/network/result';

// FIXME: this is not localized
export function formatNetworkError(error: NetworkError): string {
    switch (error.type) {
        case 'unauthorized':
            return `Unauthorized (status ${error.status})`;
        case 'network':
            return `Network error: ${error.message}`;
        case 'parse':
            return `Parse error: ${error.message}`;
        case 'status':
            return `Status: ${error.status}`;
        case 'unknown':
        default:
            return `Unknown error: ${error.message}`;
    }
}

export function mapResult<T, U>(
    result: Result<T, NetworkError>,
    map: (value: T) => U,
): Result<U, NetworkError> {
    return result.ok ? ok(map(result.data)) : err(result.error);
}

export class BackendService {
    constructor(private client: FriendlyClient) {}

    setAuthorization(auth: Authorization) {
        this.client.setAuthToken(auth.token, auth.id.toString());
    }

    clearAuthorization() {
        this.client.setAuthToken(null, null);
    }

    async getUserDetails2(): Promise<
        Result<UserDetailsResponse, NetworkError>
    > {
        return await this.client.getUserDetails2();
    }

    async getUserDetailsById2(
        id: number,
        accessHash: string,
    ): Promise<Result<UserDetailsResponse, NetworkError>> {
        return this.client.getUserDetailsById2(id, accessHash);
    }

    usersEdit: typeof this.client.usersEdit = (...args) => {
        return this.client.usersEdit(...args);
    };

    async generateAccount(
        nickname: string,
        description: string,
        interests: string[],
        avatar: FileDescriptor | null,
        socialLink: string | null,
    ): Promise<Result<GenerateAccountResponse, NetworkError>> {
        return this.client.generateAccount({
            nickname,
            description,
            interests,
            avatar,
            socialLink,
        });
    }

    async generateFriendInvitationToken(): Promise<
        Result<GenerateFriendInvitationTokenResponse, NetworkError>
    > {
        return this.client.generateFriendInvitationToken();
    }

    friendsGenerateForce: typeof this.client.friendsGenerateForce = (
        ...args
    ) => {
        return this.client.friendsGenerateForce(...args);
    };

    async getNetworkDetails(): Promise<
        Result<NetworkDetailsResponse, NetworkError>
    > {
        return await this.client.getNetworkDetails();
    }

    async getFeedQueue(): Promise<Result<FeedQueueResponse, NetworkError>> {
        return await this.client.getFeedQueue();
    }

    emailLink: typeof this.client.emailLink = (...args) => {
        return this.client.emailLink(...args);
    };

    emailConfirm: typeof this.client.emailConfirm = (...args) => {
        return this.client.emailConfirm(...args);
    };

    emailUnlink: typeof this.client.emailUnlink = (...args) => {
        return this.client.emailUnlink(...args);
    };

    authEmail: typeof this.client.authEmail = (...args) => {
        return this.client.authEmail(...args);
    };

    authLogin: typeof this.client.authLogin = (...args) => {
        return this.client.authLogin(...args);
    };

    authFirebase: typeof this.client.authFirebase = (...args) => {
        return this.client.authFirebase(...args);
    };

    addFriend: typeof this.client.addFriend = (...args) => {
        return this.client.addFriend(...args);
    };

    friendsAddDetails(request: FriendsAddDetailsRequest) {
        return this.client.friendsAddDetails(request);
    }

    async sendFriendRequest(
        request: SendFriendRequest,
    ): Promise<Result<void, NetworkError>> {
        return await this.client.sendFriendRequest(request);
    }

    async declineFriendRequest(
        request: DeclineFriendRequest,
    ): Promise<Result<void, NetworkError>> {
        return await this.client.declineFriendRequest(request);
    }

    async uploadFile(
        file: File,
    ): Promise<Result<FileDescriptor, NetworkError>> {
        return await this.client.uploadFile(file);
    }

    async preuploadFile(
        file: File,
    ): Promise<Result<FilePreuploadDescriptor, NetworkError>> {
        return await this.client.preuploadFile(file);
    }

    async communityPost(
        request: CommunityPostRequest,
    ): Promise<Result<CommunityPostDetailsPlain, NetworkError>> {
        return this.client.communityPost(request);
    }

    communityShare(
        request: CommunityShareRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.client.communityShare(request);
    }

    communityUnshare(
        request: CommunityUnshareRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.client.communityUnshare(request);
    }

    async communityList(
        request: CommunityListRequest,
    ): Promise<Result<CommunityListResponse, NetworkError>> {
        return this.client.communityList(request);
    }

    async communityFrom(
        request: CommunityFromRequest,
    ): Promise<Result<CommunityFromResponse, NetworkError>> {
        return this.client.communityFrom(request);
    }

    async communityDetails2(
        request: CommunityDetailsRequest,
    ): Promise<Result<CommunityDetailsResponse, NetworkError>> {
        return this.client.communityDetails2(request);
    }

    async communityReplies2(
        request: CommunityRepliesRequest,
    ): Promise<Result<CommunityRepliesResponse, NetworkError>> {
        return this.client.communityReplies2(request);
    }

    communityDelete(
        request: CommunityDeleteRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.client.communityDelete(request);
    }

    communityEdit(
        id: CommunityPostId,
        request: CommunityEditRequest,
    ): Promise<Result<CommunityPostDetailsPlain, NetworkError>> {
        return this.client.communityEdit(id, request);
    }

    communityRead(
        request: CommunityReadRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.client.communityRead(request);
    }

    async activityList(
        request: ActivityListRequest,
    ): Promise<Result<ActivityListResponse, NetworkError>> {
        return this.client.activityList(request);
    }

    async activityNewUnreads(): Promise<
        Result<ActivityNewUnreadsResponse, NetworkError>
    > {
        return this.client.activityNewUnreads();
    }

    async activityAcknowledgeUnreads(): Promise<Result<void, NetworkError>> {
        return this.client.activityAcknowledgeUnreads();
    }

    async activityRead(
        request: ActivityReadRequest,
    ): Promise<Result<void, NetworkError>> {
        return this.client.activityRead(request);
    }

    async activityReadAll(): Promise<Result<void, NetworkError>> {
        return this.client.activityReadAll();
    }
}
