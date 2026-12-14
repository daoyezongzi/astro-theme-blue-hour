import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;

export type Section = 'writing' | 'lab';

export const sectionCategories = {
  writing: ['文学', '哲学', '诗歌'],
  lab: ['研究', '技术', '开发'],
};

export function postSection(post: Post): Section {
  return post.data.section;
}

export function categoryLabel(category: string) {
  return category;
}

export function postPath(post: Post) {
  return post.data.permalink;
}

export function dateLabel(post: Post) {
  return post.data.date.slice(0, 10).replaceAll('-', '.');
}

export async function allPosts() {
  const posts = await getCollection('posts');
  const ids = new Set<string>();
  const paths = new Set<string>();
  for (const post of posts) {
    if (post.data.categories.length !== 1 || !sectionCategories[post.data.section].includes(post.data.categories[0])) {
      throw new Error(`文章二级分类与栏目不符：${post.data.title}`);
    }
    const path = decodeURIComponent(postPath(post));
    if (ids.has(post.data.uid) || paths.has(path)) throw new Error(`重复的内容 ID 或地址：${post.data.title}`);
    ids.add(post.data.uid);
    paths.add(path);
  }
  return posts.filter(post => !post.data.draft).sort((a, b) => b.data.date.localeCompare(a.data.date));
}
