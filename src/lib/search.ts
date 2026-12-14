import MiniSearch from 'minisearch';

export interface SearchDocument {
  id: string;
  title: string;
  description: string;
  text: string;
  labels: string;
  path: string;
}

export function createSearch(documents: SearchDocument[]) {
  const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' });
  const search = new MiniSearch<SearchDocument>({
    fields: ['title', 'description', 'text', 'labels'],
    storeFields: ['title', 'description', 'path', 'labels'],
    tokenize: text => [...segmenter.segment(text)].filter(part => part.isWordLike).map(part => part.segment),
    searchOptions: { boost: { title: 5, description: 2, labels: 2 }, prefix: true, combineWith: 'AND' },
  });
  search.addAll(documents);
  return search;
}
