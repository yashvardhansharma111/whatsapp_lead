import { getSection } from "./content";
import { publicPage, type PublicPageDoc } from "./publicPages";

export interface LoadedPage extends PublicPageDoc {
  isActive: boolean;
}

/** One public page from the CMS, or the shipped copy until that page is saved. */
export async function loadPage(slug: string, host?: string): Promise<LoadedPage | null> {
  const section = await getSection("pages", host);
  const saved = section.items.doc.find((item) => item.slug === slug);
  const fallback = publicPage(slug);
  const source = saved ?? fallback;
  if (!source || !section.isActive) return null;
  const layout = source.layout === "legal" ? "legal" : "article";
  return {
    isActive: section.isActive,
    slug,
    layout,
    eyebrow: source.eyebrow || fallback?.eyebrow || "",
    title: source.title || fallback?.title || slug,
    description: source.description || fallback?.description || "",
    lastUpdated: source.lastUpdated || fallback?.lastUpdated || "",
    intro: source.intro || "",
    body: source.body || fallback?.body || "",
    note: source.note || "",
  };
}
