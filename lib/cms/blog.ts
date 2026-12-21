import { getSection } from "./content";
import {
  getRelated,
  listPosts,
  postFromCms,
  type Post,
} from "@/components/marketing/blog/posts";

export interface BlogPageContent {
  isActive: boolean;
  eyebrow: string;
  title: string;
  description: string;
  byline: string;
  posts: Post[];
}

/** The public blog: saved CMS articles, or the shipped articles until someone saves. */
export async function loadBlog(host?: string): Promise<BlogPageContent> {
  const section = await getSection("blog", host);
  const seen = new Set<string>();
  const posts = listPosts(
    section.items.post.flatMap((item) => {
      const post = postFromCms(item);
      if (!post || seen.has(post.slug)) return [];
      seen.add(post.slug);
      return [post];
    }),
  );
  return {
    isActive: section.isActive,
    eyebrow: section.content.eyebrow,
    title: section.content.title,
    description: section.content.description,
    byline: section.content.byline,
    posts,
  };
}

export function relatedBlogPosts(posts: Post[], slug: string): Post[] {
  return getRelated(slug, 3, posts);
}
