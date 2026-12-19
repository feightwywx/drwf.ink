import type { PostPreview } from "./posts";

export type ArchiveKind = "category" | "tag";

export function archiveSegment(name: string) {
  // Use a portable filename for names containing path syntax or a reserved Windows name.
  const portable = /^[\p{L}\p{N}\p{M}+_-]+(?: [\p{L}\p{N}\p{M}+_-]+)*$/u.test(name);
  const reserved = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])$/i.test(name);
  if (portable && !reserved) return name;
  const bytes = new TextEncoder().encode(name);
  return `~${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

export function archiveHref(kind: ArchiveKind, name: string) {
  // Astro matches decoded paths, but decodeURI leaves reserved characters like %2B encoded.
  return `/blog/${kind}/${encodeURI(archiveSegment(name))}`;
}

export function groupPosts(posts: PostPreview[], kind: ArchiveKind) {
  const groups = new Map<string, PostPreview[]>();
  for (const post of posts) {
    const names = kind === "category" ? [post.category] : new Set(post.tags);
    for (const name of names) {
      const group = groups.get(name);
      if (group) group.push(post);
      else groups.set(name, [post]);
    }
  }
  return groups;
}
