import Link from "next/link";
import { parseArticleBody } from "@/components/marketing/blog/posts";
import LegalPage, { type LegalSection } from "@/components/marketing/LegalPage";
import { PageCta, PageHero, Section } from "@/components/marketing/PageShell";
import type { LoadedPage } from "@/lib/cms/loadPage";

function linkify(text: string) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/gi);
  return parts.map((part, index) => {
    const markdown = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (markdown) {
      return (
        <Link key={index} href={markdown[2]} className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline">
          {markdown[1]}
        </Link>
      );
    }
    if (part.includes("@") && part.includes(".")) {
      return (
        <a key={index} href={`mailto:${part}`} className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline">
          {part}
        </a>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

function splitBullet(item: string) {
  const bits = item.split(" — ").map((bit) => bit.trim()).filter(Boolean);
  const last = bits[bits.length - 1];
  const href = last && (/^(\/|https?:|mailto:|tel:)/.test(last)) ? bits.pop() : undefined;
  return { lead: bits[0] ?? item, rest: bits.slice(1).join(" — "), href };
}

export function CmsDocPage({ doc }: { doc: LoadedPage }) {
  const sections = parseArticleBody(doc.body);

  if (doc.layout === "legal") {
    const legal: LegalSection[] = sections.map((block) => ({
      heading: block.heading,
      paragraphs: block.body,
      bullets: block.list,
    }));
    return (
      <LegalPage
        title={doc.title}
        lastUpdated={doc.lastUpdated || "—"}
        intro={doc.intro || doc.description}
        sections={legal}
        footer={doc.note ? <p className="text-sm leading-relaxed text-gray-600">{linkify(doc.note)}</p> : undefined}
      />
    );
  }

  return (
    <div>
      <PageHero
        eyebrow={doc.eyebrow || "Waboxa"}
        title={doc.title}
        description={doc.intro || doc.description}
        primaryCta={{ label: "Start free trial", href: "/register" }}
        secondaryCta={{ label: "Talk to us", href: "/contact" }}
      />
      {sections.map((block) => {
        const heading = block.heading.toLowerCase();
        if (heading === "numbers") {
          return (
            <section key={block.heading} className="border-y border-slate-200/70 bg-gradient-to-b from-emerald-50/50 via-white to-white py-10 sm:py-12">
              <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 text-center sm:px-6 lg:grid-cols-4 lg:px-8">
                {(block.list ?? []).map((item) => {
                  const { lead, rest } = splitBullet(item);
                  return (
                    <div key={item}>
                      <p className="text-3xl font-extrabold tracking-tight text-emerald-600 sm:text-4xl">{lead}</p>
                      <p className="mt-1 text-sm text-slate-600">{rest}</p>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        }
        if (heading === "team") {
          return (
            <Section key={block.heading} tone="plain">
              <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{block.heading}</h2>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {(block.list ?? []).map((item) => {
                  const [name, role, ...bio] = item.split(" — ");
                  return (
                    <div key={item} className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-inset ring-slate-900/5">
                      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 text-lg font-bold text-white">
                        {(name ?? "").split(" ").map((part) => part[0]).join("").slice(0, 2)}
                      </span>
                      <h3 className="mt-4 text-base font-semibold text-slate-900">{name}</h3>
                      <p className="text-sm font-medium text-emerald-700">{role}</p>
                      {bio.length > 0 && <p className="mt-3 text-sm leading-relaxed text-slate-600">{bio.join(" — ")}</p>}
                    </div>
                  );
                })}
              </div>
            </Section>
          );
        }
        const cards = (block.list ?? []).length > 0 && block.body.length === 0;
        return (
          <Section key={block.heading} tone={cards ? "soft" : "plain"}>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{block.heading}</h2>
            {block.body.length > 0 && (
              <div className="mt-6 max-w-3xl space-y-4">
                {block.body.map((paragraph) => (
                  <p key={paragraph.slice(0, 40)} className="text-base leading-relaxed text-slate-600">{paragraph}</p>
                ))}
              </div>
            )}
            {cards ? (
              <ul className="mt-8 grid gap-4 sm:grid-cols-2">
                {(block.list ?? []).map((item) => {
                  const { lead, rest, href } = splitBullet(item);
                  const inner = (
                    <>
                      <h3 className="text-base font-bold tracking-tight text-slate-900">{lead}</h3>
                      {rest && <p className="mt-2 text-sm leading-relaxed text-slate-600">{rest}</p>}
                    </>
                  );
                  return (
                    <li key={item} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-inset ring-slate-900/5">
                      {href ? (
                        <Link href={href} className="block hover:text-emerald-800">
                          {inner}
                        </Link>
                      ) : inner}
                    </li>
                  );
                })}
              </ul>
            ) : (
              block.list && (
                <ul className="mt-6 max-w-3xl list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
                  {block.list.map((item) => <li key={item}>{item}</li>)}
                </ul>
              )
            )}
          </Section>
        );
      })}
      {doc.note && (
        <Section tone="plain">
          <p className="max-w-3xl text-sm leading-relaxed text-slate-600">{linkify(doc.note)}</p>
        </Section>
      )}
      <PageCta
        title="Come build your pipeline with us"
        description="Start free for 14 days, or talk to the team first."
        secondary={{ label: "Contact us", href: "/contact" }}
      />
    </div>
  );
}
