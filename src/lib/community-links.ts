/**
 * Official AARAMBHATHON WhatsApp destinations.
 * Single source of truth — every join button on the site links from here.
 */
export const COMMUNITY_LINKS = {
  community: "https://chat.whatsapp.com/FGt89vMRa6aG7lPk6t2KLv",
  chatRoom: "https://chat.whatsapp.com/JPlxgYK0jGjEyLgHv81lzN?s=cl&p=a&mlu=4",
  doubtRoom: "https://chat.whatsapp.com/HNp8eiCBF9M9Fovqhkx8de?s=cl&p=a&mlu=4",
} as const;

export const COMMUNITY_LINK = COMMUNITY_LINKS.community;

export const COMMUNITY_ITEMS = [
  { key: "community", label: "Community", href: COMMUNITY_LINKS.community, hint: "Official announcements & updates" },
  { key: "chatRoom", label: "Chat Room", href: COMMUNITY_LINKS.chatRoom, hint: "Team coordination & discussion" },
  { key: "doubtRoom", label: "Doubt Room", href: COMMUNITY_LINKS.doubtRoom, hint: "Ask any query, get help fast" },
] as const;
