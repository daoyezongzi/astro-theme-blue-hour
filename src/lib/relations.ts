import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import { visit } from 'unist-util-visit';
import { toString } from 'mdast-util-to-string';
import GithubSlugger from 'github-slugger';

export interface Document {
  id: string;
  path: string;
  title: string;
  body: string;
  date: string;
  type: string;
  draft: boolean;
}
export interface Reference { source: Document; target: Document; locations: { heading: string; label: string; targetHeading: string }[] }
import config from '../data/site.json';
const site = new URL(config.url).origin;
const pagePaths = new Set(['/', '/writing/', '/lab/', '/about/', '/archive/', '/topics/']);

export function buildRelations(documents: Document[]) {
  const byPath = new Map<string, Document>();
  const byId = new Map<string, Document>();
  const parsed = new Map<string, { headings: Set<string>; links: { url: string; heading: string; label: string }[] }>();
  for (const document of documents) {
    const path = decodeURIComponent(new URL(document.path, site).pathname);
    if (byPath.has(path) || byId.has(document.id)) throw new Error(`重复的内容地址或 ID：${document.id}`);
    byPath.set(path, document);
    byId.set(document.id, document);
    const tree = unified().use(remarkParse).use(remarkGfm).parse(document.body);
    const definitions = new Map<string, string>();
    visit(tree, 'definition', node => { definitions.set(node.identifier, node.url); });
    const slugger = new GithubSlugger();
    const headings = new Set<string>();
    const links: { url: string; heading: string; label: string }[] = [];
    let heading = '';
    let label = '正文';
    visit(tree, node => {
      if (node.type === 'heading') {
        label = toString(node);
        heading = slugger.slug(label);
        headings.add(heading);
      }
      if (node.type === 'link') links.push({ url: node.url, heading, label });
      if (node.type === 'linkReference') {
        const url = definitions.get(node.identifier);
        if (!url) throw new Error(`未定义的 Markdown 引用：${document.id} / ${node.identifier}`);
        links.push({ url, heading, label });
      }
    });
    parsed.set(document.id, { headings, links });
  }
  const edges = new Map<string, Reference>();
  for (const document of documents.filter(document => !document.draft)) {
    for (const link of parsed.get(document.id)!.links) {
      const url = new URL(link.url, new URL(document.path, site));
      if (url.origin !== site) continue;
      const path = decodeURIComponent(url.pathname);
      const target = byPath.get(path);
      if (!target && pagePaths.has(path)) continue;
      if (!target) throw new Error(`站内引用目标不存在：${document.id} → ${link.url}`);
      if (target.draft) throw new Error(`公开内容引用了草稿：${document.id} → ${target.id}`);
      const targetHeading = decodeURIComponent(url.hash.slice(1));
      if (targetHeading && !parsed.get(target.id)!.headings.has(targetHeading)) throw new Error(`引用章节不存在：${document.id} → ${link.url}`);
      if (target.id === document.id) continue;
      const key = `${document.id}:${target.id}`;
      const edge = edges.get(key) ?? { source: document, target, locations: [] };
      if (!edge.locations.some(location => location.heading === link.heading && location.targetHeading === targetHeading)) {
        edge.locations.push({ heading: link.heading, label: link.label, targetHeading });
      }
      edges.set(key, edge);
    }
  }
  const references = [...edges.values()];
  return {
    outgoing: (id: string) => references.filter(edge => edge.source.id === id),
    incoming: (id: string) => references.filter(edge => edge.target.id === id).sort((a, b) => b.source.date.localeCompare(a.source.date)),
  };
}
