import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {cn} from '@/lib/utils';
import {getAvatarFallbackForNickname} from '@/lib/utils';
import {Snowflake} from 'lucide-react';
import React from 'react';

interface StyledAvatarProps {
    avatarClassName: string;
    src: string | undefined;
    nickname: string | undefined;
    isFrozen: boolean;
    onClick?: (event: React.MouseEvent) => void;
    onImageClick?: (event: React.MouseEvent<HTMLImageElement>) => void;
    avatarImageClassName?: string | undefined;
    fallbackClassName?: string;
    fallbackContent?: React.ReactNode;
}

export function StyledAvatar({
    avatarClassName,
    src,
    nickname,
    onClick,
    onImageClick,
    avatarImageClassName,
    fallbackClassName,
    fallbackContent,
    isFrozen,
}: StyledAvatarProps) {
    const fallbackFromNickname = getAvatarFallbackForNickname(nickname);

    return (
        <Avatar
            className={cn(
                avatarClassName,
                onClick ? 'cursor-pointer' : '',
                isFrozen && 'bg-background text-[#ABF0FF] ring-2 !ring-current',
            )}
            onClick={onClick}
        >
            {isFrozen ? (
                <Snowflake className="w-full h-full p-[20%]" />
            ) : (
                <>
                    <AvatarImage
                        className={cn(
                            avatarImageClassName,
                            onImageClick ? 'cursor-pointer' : '',
                        )}
                        src={src}
                        onClick={onImageClick}
                    />
                    <AvatarFallback className={fallbackClassName}>
                        {fallbackFromNickname ? (
                            <span>{fallbackFromNickname}</span>
                        ) : (
                            fallbackContent
                        )}
                    </AvatarFallback>
                </>
            )}
        </Avatar>
    );
}
