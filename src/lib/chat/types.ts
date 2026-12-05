export type ChatPerson = {
  uid: string;
  username: string;
  name: string;
  avatar: string;
  region: string;
  role: string;
  /** Path to Pro Premium membership — optional until entitlement sync lands. */
  premium?: boolean;
};
export type InboxRequest = { id: string; sender: ChatPerson; recipient: ChatPerson; kind?: 'chat' | 'trio'; status: 'pending' | 'accepted' | 'declined' | 'cancelled'; updatedAt: number };
export type InboxConversation = { id: string; type?: 'trio'; trioId?: string; memberIds?: string[]; peer: ChatPerson; updatedAt: number; lastMessage: string; unread: number; blocked: boolean };
export type ChatMessage = { id: string; type: 'text'; senderId: string; text: string; createdAt: number; sequence: number };
export type InboxNotification = { id: string; text: string; createdAt: number; read: boolean };
