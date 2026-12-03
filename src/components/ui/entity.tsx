import { cn } from "@/lib/utils";
import { RichEntityDetails, RichEntityDetailsMention } from "@/network/rich-text";
import { UserDetails } from "@/types/user-details";

export interface Props {
    details: RichEntityDetails;
    mention: {
        onClick?: (
            event: React.MouseEvent,
            user: UserDetails,
        ) => void;
    };
}

export function Content(
    {details, mention}: Props,
) {
    switch (details.type) {
        case "mention":
            return <Mention details={details} onClick={mention.onClick} />;
        default:
            return details satisfies never;
    }
}

interface MentionProps {
    details: RichEntityDetailsMention;
    onClick?: (
        event: React.MouseEvent,
        details: UserDetails,
    ) => void;
}

function Mention({details, onClick}: MentionProps) {
    let nickname = details.user.nickname;
    if (nickname.length > 20) {
        nickname = nickname.substring(0, 20) + "…";
    }
    return <span
        className={cn(
            "bg-primary text-sm rounded-full text-white px-1 py-0.5 font-bold",
            "text-nowrap text-ellipsis",
            onClick ? "cursor-pointer" : "",
        )}
        onClick={onClick ? (e) => { onClick(e, details.user) } : undefined}>
        @{nickname}
    </span>
}
