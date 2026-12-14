import { getCollection } from 'astro:content';
import { allPosts, postPath } from './posts';
import { buildRelations, type Document } from './relations';

export async function library() {
  const posts = await allPosts();
  const allEntries = await getCollection('posts');
  const allTopics = await getCollection('topics');
  const topics = allTopics.filter(topic => !topic.data.draft);
  for (const topic of topics) {
    const members = new Set<string>();
    for (const member of topic.data.members) {
      if (members.has(member.post)) throw new Error(`专题成员重复：${topic.data.title} / ${member.post}`);
      if (!posts.some(post => post.data.uid === member.post)) throw new Error(`专题成员未公开或不存在：${topic.data.title} / ${member.post}`);
      members.add(member.post);
    }
  }
  const documents: Document[] = [
    ...allTopics.map(topic => ({ id: `topic-${topic.data.uid}`, path: `/topics/${topic.data.uid}/`, title: topic.data.title, body: topic.body ?? '', date: topic.data.date, type: '竹简', draft: topic.data.draft })),
    ...allEntries.map(post => ({ id: post.data.uid, path: postPath(post), title: post.data.title, body: post.body ?? '', date: post.data.date, type: post.data.kind === 'spark' ? '星火' : post.data.section === 'lab' ? '熔炉' : '心海', draft: post.data.draft })),
  ];
  const relations = buildRelations(documents);
  return { posts, topics, relations };
}
