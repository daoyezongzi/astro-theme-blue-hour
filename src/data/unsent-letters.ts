import { unified } from 'unified';
import remarkParse from 'remark-parse';
import { toString } from 'mdast-util-to-string';
import { dateLabel, postPath, type Post } from '../lib/posts';

export function extractQuoteFromPost(post: Post) {
  const blocks = unified().use(remarkParse).parse(post.body ?? '').children;
  const excerpt = blocks.find(block => block.type === 'blockquote');
  if (excerpt) return toString(excerpt);
  const paragraph = blocks.find(block => block.type === 'paragraph');
  const first = paragraph && toString(paragraph).split(/(?<=[。！？])/u)[0];
  return first && first.length <= 52 ? first : post.data.description;
}

export function buildUnsentLetters(posts: Post[]) {
  return posts.map(post => ({
    uid: post.data.uid, quote: extractQuoteFromPost(post), title: post.data.title,
    path: postPath(post), date: dateLabel(post), section: post.data.section,
  }));
}
export type UnsentLetter = ReturnType<typeof buildUnsentLetters>[number];
