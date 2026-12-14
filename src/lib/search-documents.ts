import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import { toString } from 'mdast-util-to-string';
import { library } from './library';
import { postPath } from './posts';
import type { SearchDocument } from './search';

export async function searchDocuments(): Promise<SearchDocument[]> {
  const { posts, topics } = await library();
  const parser = unified().use(remarkParse).use(remarkGfm);
  return [
    ...posts.map(post => ({
      id: post.data.uid,
      title: post.data.title,
      description: post.data.description,
      text: toString(parser.parse(post.body ?? '')),
      labels: [post.data.section === 'writing' ? '心海' : '熔炉', post.data.categories[0], post.data.kind === 'spark' ? '星火' : '文章', ...post.data.tags].join(' · '),
      path: postPath(post),
    })),
    ...topics.map(topic => ({
      id: `topic-${topic.data.uid}`,
      title: topic.data.title,
      description: topic.data.description,
      text: toString(parser.parse(topic.body ?? '')),
      labels: '竹简',
      path: `/topics/${topic.data.uid}/`,
    })),
  ];
}
