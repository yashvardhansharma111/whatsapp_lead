import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CmsDocPage } from "@/components/marketing/CmsDocPage";
import { loadPage } from "@/lib/cms/loadPage";

/** Shared by the public pages whose copy lives in Website CMS → Other pages. */
export function cmsPage(slug: string) {
  async function generateMetadata(): Promise<Metadata> {
    const doc = await loadPage(slug);
    if (!doc) return { title: "Waboxa" };
    const titled = doc.title.includes("Waboxa") ? doc.title : `${doc.title} — Waboxa`;
    return { title: titled, description: doc.description };
  }

  async function Page() {
    const doc = await loadPage(slug);
    if (!doc) notFound();
    return <CmsDocPage doc={doc} />;
  }

  return { generateMetadata, Page };
}
