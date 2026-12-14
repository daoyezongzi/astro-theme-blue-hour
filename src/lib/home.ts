import { allPosts, type Post, type Section } from './posts';
import { buildUnsentLetters } from '../data/unsent-letters';

import site from '../data/site.json';
export const featuredIds = site.featured;

export function featuredPost(posts: Post[], section: Section) {
  const post = posts.find(post => post.data.uid === featuredIds[section]);
  if (!post || post.data.section !== section || post.data.kind !== 'article') {
    throw new Error(`精选文章配置无效：${section}`);
  }
  return post;
}

export async function homeContent() {
  const posts = await allPosts();
  const featured = [featuredPost(posts, 'writing'), featuredPost(posts, 'lab')];
  const selected = new Set(featured.map(post => post.data.uid));
  const recent = posts.filter(post => post.data.kind === 'article' && !selected.has(post.data.uid)).slice(0, 4);
  const letters = buildUnsentLetters(posts);
  return { featured, recent, sparks: posts.filter(post => post.data.kind === 'spark'), letters };
}
