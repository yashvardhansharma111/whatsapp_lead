/**
 * What to tell somebody when WhatsApp refuses to deliver a message.
 *
 * Meta's own text is written for a developer reading an API response: a full sentence of
 * jargon with a two-hundred-character billing URL inside it. Put on screen as-is it fills
 * the bubble, scrolls sideways, and still does not say what the person should do.
 *
 * So each code we know gets one short line in plain words, and the thing to do becomes a
 * link rather than a wall of query string. Anything we have not seen falls back to a
 * short line plus the code, which is what support will ask for.
 */

export interface FriendlyError {
  /** One line, no jargon, no URL. */
  text: string;
  /** Where to go to fix it, when there is somewhere. */
  action?: { label: string; href: string };
}

/** The first link in Meta's own detail, which is usually where the fix lives. */
function linkIn(detail?: string | null): string | null {
  const match = (detail ?? "").match(/https?:\/\/[^\s)]+/);
  return match ? match[0] : null;
}

const KNOWN: Record<number, (detail?: string | null) => FriendlyError> = {
  // Billing — by far the most common reason everything stops at once.
  131042: (d) => ({
    text: "Your Meta account has a payment due. Messages will not send until it is paid.",
    action: { label: "Open billing", href: linkIn(d) ?? "https://business.facebook.com/billing_hub" },
  }),
  // Marketing throttles and opt-outs.
  131049: () => ({ text: "WhatsApp held this back — it limits how many marketing messages a person gets." }),
  131050: () => ({ text: "This person has turned off marketing messages from you." }),
  130472: () => ({ text: "This person is in a WhatsApp test group and will not get marketing messages." }),
  // The recipient.
  131026: () => ({ text: "This number cannot receive WhatsApp messages." }),
  131051: () => ({ text: "This kind of message cannot be sent to this person." }),
  133010: () => ({ text: "This number is not registered on WhatsApp." }),
  // The template.
  132000: () => ({ text: "The template's values do not match what it was approved with." }),
  132001: () => ({ text: "That template no longer exists, or its language does not match." }),
  132005: () => ({ text: "The text is longer than the template allows." }),
  132012: () => ({ text: "One of the template's values is not in the format it expects." }),
  132015: () => ({ text: "WhatsApp has paused this template because of how people reacted to it." }),
  132016: () => ({ text: "WhatsApp has disabled this template." }),
  // The window.
  131047: () => ({ text: "It has been over 24 hours since they wrote, so only a template can be sent." }),
  // The account and the number.
  131031: () => ({ text: "This WhatsApp number has been restricted by Meta." }),
  368: () => ({ text: "This WhatsApp number is temporarily blocked for breaking WhatsApp's policies." }),
  131045: () => ({ text: "This number is not set up to send yet — finish verifying it." }),
  // Limits.
  131048: () => ({ text: "You have reached WhatsApp's sending limit for now. Try again later." }),
  130429: () => ({ text: "Too many messages at once — WhatsApp slowed this one down." }),
  // Theirs, not ours.
  131000: () => ({ text: "WhatsApp had a problem at its end. Try sending again." }),
  131016: () => ({ text: "WhatsApp is temporarily unavailable. Try sending again." }),
};

/**
 * Meta's failure, said in one line.
 *
 * `detail` is still read for the link it may contain, never shown.
 */
export function friendlyWhatsAppError(
  code?: number | null,
  detail?: string | null,
  title?: string | null,
): FriendlyError {
  const known = code != null ? KNOWN[code] : undefined;
  if (known) return known(detail);

  // Nothing matched. A title is Meta's own short summary and is usually a readable
  // noun phrase — better than the paragraph, and better than saying nothing.
  const short = (title ?? "").trim();
  const href = linkIn(detail);
  return {
    text: short && short.length <= 80 ? short : "WhatsApp did not deliver this message.",
    ...(href ? { action: { label: "What to do", href } } : {}),
  };
}
