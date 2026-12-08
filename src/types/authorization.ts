import {UserId} from './user-details';

export interface Authorization {
    id: UserId;
    accessHash: string;
    token: string;
}
