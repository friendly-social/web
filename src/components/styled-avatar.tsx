import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {cn} from '@/lib/utils';
import {getAvatarFallbackForNickname} from '@/lib/utils';
import {Snowflake} from 'lucide-react';
import React from 'react';
import {Tooltip, TooltipContent, TooltipTrigger} from './ui/tooltip';
import {useTranslations} from 'use-intl';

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
    const t = useTranslations('avatar');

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
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Snowflake className="w-full h-full p-[20%]" />
                    </TooltipTrigger>
                    <TooltipContent>{t('snowflake')}</TooltipContent>
                </Tooltip>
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
