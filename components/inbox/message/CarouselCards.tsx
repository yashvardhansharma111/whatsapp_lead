"use client";

import { ExternalLink, Film, FileText, Image as ImageIcon, Phone } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CarouselCard {
  headerFormat?: string | null;
  headerUrl?: string | null;
  body?: string | null;
  buttons?: { type?: string | null; text?: string | null; url?: string | null }[] | null;
}

/**
 * A carousel's cards, as WhatsApp lays them out: a row you swipe sideways.
 *
 * The thread rendered a carousel as its body text and nothing else, so an agent reading a
 * reply could not see the cards the customer was looking at — and the send dialog's
 * preview showed the same, which is no preview of a carousel at all.
 *
 * Deliberately small and dumb: a row of fixed-width cards that scrolls on its own, so it
 * never widens the bubble or the page around it.
 */
export function CarouselCards({
  cards,
  className,
}: {
  cards: CarouselCard[];
  className?: string;
}) {
  if (!cards?.length) return null;

  return (
    <div
      className={cn(
        "scrollbar-slim -mx-0.5 flex snap-x snap-mandatory gap-2 overflow-x-auto px-0.5 pb-1",
        className,
      )}
    >
      {cards.map((card, i) => (
        <div
          key={i}
          className="w-[11rem] shrink-0 snap-start overflow-hidden rounded-lg bg-white/70 ring-1 ring-black/5"
        >
          <CardMedia card={card} />
          {card.body?.trim() && (
            <p className="px-2 pt-1.5 text-[11.5px] leading-snug text-[#111b21]">{card.body}</p>
          )}
          {(card.buttons ?? []).length > 0 && (
            <div className="mt-1.5 divide-y divide-black/5 border-t border-black/5">
              {(card.buttons ?? []).map((b, j) => (
                <span
                  key={j}
                  className="flex items-center justify-center gap-1 py-1 text-[11px] font-medium text-[#0a7cff]"
                >
                  {b.type === "URL" && <ExternalLink className="h-2.5 w-2.5" />}
                  {b.type === "PHONE_NUMBER" && <Phone className="h-2.5 w-2.5" />}
                  {b.text?.trim() || "Button"}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** The card's picture, or a stand-in saying what kind it is when there is none. */
function CardMedia({ card }: { card: CarouselCard }) {
  const format = (card.headerFormat ?? "").toUpperCase();
  if (!format) return null;

  if (card.headerUrl && format === "IMAGE") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a customer CDN URL, not a bundled asset
      <img src={card.headerUrl} alt="" className="h-24 w-full object-cover" />
    );
  }
  if (card.headerUrl && format === "VIDEO") {
    return <video src={card.headerUrl} controls className="h-24 w-full bg-black object-cover" />;
  }

  const Icon = format === "VIDEO" ? Film : format === "DOCUMENT" ? FileText : ImageIcon;
  return (
    <div className="flex h-24 w-full items-center justify-center bg-black/5">
      <Icon className="h-6 w-6 text-black/20" />
    </div>
  );
}
