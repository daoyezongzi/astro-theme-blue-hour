import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { load } from 'cheerio';
import site from '../src/data/site.json' with { type: 'json' };

test('页面引用的站内地址与图片均可访问', () => {
  const pages = readdirSync('dist', { recursive: true }).filter(file => file.endsWith('.html'));
  assert.ok(pages.includes('index.html'));
  for (const file of pages) {
    const $ = load(readFileSync(join('dist', file)));
    const base = new URL(file.replaceAll('\\', '/'), site.url);
    $('a[href], img[src], link[href], script[src]').each((_, node) => {
      const url = new URL(node.attribs.href ?? node.attribs.src, base);
      if (url.origin !== base.origin) return;
      const path = decodeURIComponent(url.pathname);
      const target = path.endsWith('/') ? path + 'index.html' : path;
      assert.ok(existsSync(join('dist', target)), file + ' → ' + target);
    });
  }
});

test('首页封面和订阅源', () => {
  const $ = load(readFileSync('dist/index.html'));
  assert.equal($('#journal-title').text(), site.title);
  assert.equal($('.exposure img').length, 4);
  for (const file of ['rss.xml', 'writing/rss.xml', 'lab/rss.xml']) {
    const feed = load(readFileSync(join('dist', file)), { xml: true });
    assert.ok(feed('channel > item').length, file);
    assert.equal(new URL(feed('item > link').first().text()).origin, new URL(site.url).origin);
  }
});
