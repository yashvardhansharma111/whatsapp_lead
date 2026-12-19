// Per-user notification preferences — mirror of backend/libs/common/src/notifications/notification-prefs.ts.

export type NotificationEvent =
  | "newMessage"
  | "missedCall"
  | "campaignCompleted"
  | "conversationAssigned"
  | "leadAssigned"
  | "ticketCreated"
  | "handoverRequested"
  | "leadQualified"
  | "system";

export interface ChannelPrefs {
  inApp: boolean;
  desktop: boolean;
  sound: boolean;
}

export type NotificationPrefs = Record<NotificationEvent, ChannelPrefs>;

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  newMessage:           { inApp: false, desktop: false, sound: false },
  missedCall:           { inApp: true,  desktop: true,  sound: true  },
  campaignCompleted:    { inApp: true,  desktop: false, sound: false },
  conversationAssigned: { inApp: true,  desktop: true,  sound: true  },
  leadAssigned:         { inApp: true,  desktop: true,  sound: true  },
  ticketCreated:        { inApp: true,  desktop: true,  sound: true  },
  handoverRequested:    { inApp: true,  desktop: true,  sound: true  },
  leadQualified:        { inApp: true,  desktop: true,  sound: false },
  system:               { inApp: true,  desktop: true,  sound: false },
};

export const EVENT_FOR_TYPE: Record<string, NotificationEvent | undefined> = {
  NEW_MESSAGE:           "newMessage",
  MISSED_CALL:           "missedCall",
  CAMPAIGN_COMPLETED:    "campaignCompleted",
  CONVERSATION_ASSIGNED: "conversationAssigned",
  LEAD_ASSIGNED:         "leadAssigned",
  TICKET_CREATED:        "ticketCreated",
  HANDOVER_REQUESTED:    "handoverRequested",
  LEAD_QUALIFIED:        "leadQualified",
  SYSTEM:                "system",
};

/**
 * The order the settings screen lists them in: the ones that need somebody to act first,
 * then the quieter ones, then the new-message firehose last — which is also the order in
 * which people care, and it starts switched off.
 */
export const NOTIFICATION_EVENTS: { key: NotificationEvent; label: string; hint: string }[] = [
  { key: "ticketCreated",        label: "Ticket created",         hint: "Somebody raises a support ticket, or one is raised against a chat." },
  { key: "leadAssigned",         label: "Lead assigned",          hint: "A lead is handed to you." },
  { key: "conversationAssigned", label: "Chat transferred to you", hint: "Someone passes a conversation to you." },
  { key: "handoverRequested",    label: "Customer waiting for a person", hint: "The AI has handed a chat over and nobody has picked it up." },
  { key: "leadQualified",        label: "Lead qualified",         hint: "A lead scores high enough to be worth your attention now." },
  { key: "missedCall",           label: "Missed call",            hint: "A WhatsApp call rang and nobody picked up." },
  { key: "campaignCompleted",    label: "Campaign completed",     hint: "A broadcast finishes sending to its whole audience." },
  { key: "system",               label: "Chatbot alerts",         hint: "A flow you built raises an alert for your team." },
  { key: "newMessage",           label: "Every new message",      hint: "A customer writes in. Off by default — the inbox already marks unread chats." },
];
