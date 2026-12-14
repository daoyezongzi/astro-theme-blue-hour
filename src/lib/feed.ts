import rss from '@astrojs/rss';
import site from '../data/site.json';
import { allPosts, postPath, type Section } from './posts';
export async function feed(section?: Section) {
  const posts = (await allPosts()).filter(post => !section || post.data.section === section);
  return rss({
    title: section ? `${section === 'writing' ? '心海' : '熔炉'} · ${site.title}` : site.title,
    description: site.description,
    site: site.url,
    items: posts.map(post => ({ title: post.data.title, description: post.data.description, pubDate: new Date(`${post.data.date.replace(' ', 'T')}+08:00`), link: postPath(post), categories: [post.data.section === 'writing' ? '心海' : '熔炉', post.data.categories[0], post.data.kind === 'spark' ? '星火' : '文章'] })),
  });
}
