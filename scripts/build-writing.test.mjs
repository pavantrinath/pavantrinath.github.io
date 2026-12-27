import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFrontmatter, renderMarkdown, renderPostHtml } from './build-writing.mjs';

test('parseFrontmatter extracts metadata, tags, and markdown body', () => {
  const raw = `---\ntitle: Generative Recommenders\ndate: 2026-12-26\ndescription: Notes on RQ-VAE semantic IDs.\ntags: recommenders, rl, transformers\n---\n\nHello **world**.`;
  const { meta, body } = parseFrontmatter(raw);
  assert.equal(meta.title, 'Generative Recommenders');
  assert.equal(meta.date, '2026-12-26');
  assert.equal(meta.description, 'Notes on RQ-VAE semantic IDs.');
  assert.deepEqual(meta.tags, ['recommenders', 'rl', 'transformers']);
  assert.equal(body, 'Hello **world**.');
});

test('renderMarkdown converts headings, lists, code, links, and escapes HTML', () => {
  const md = `## Overview\n\nUse \`PyTorch\` and **JAX** with <script>alert(1)</script>.\n\n- Item one\n- [Safe link](https://pavantrinath.xyz/)\n- [Bad link](javascript:alert(1))\n\n\`\`\`python\nprint("hi")\n\`\`\``;
  const html = renderMarkdown(md);
  assert.match(html, /<h2>Overview<\/h2>/);
  assert.match(html, /<code>PyTorch<\/code>/);
  assert.match(html, /<strong>JAX<\/strong>/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<a href="https:\/\/pavantrinath\.xyz\/">Safe link<\/a>/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /<pre><code class="language-python">print\(&quot;hi&quot;\)<\/code><\/pre>/);
});

test('renderPostHtml includes canonical, BlogPosting JSON-LD, and github.io redirect', () => {
  const html = renderPostHtml(
    {
      slug: 'rq-vae-notes',
      title: 'RQ-VAE Notes',
      date: '2026-12-26',
      description: 'Practical semantic IDs.',
      tags: ['recommenders'],
      readingMinutes: 4
    },
    '<p>Body text</p>'
  );
  assert.match(html, /<link rel="canonical" href="https:\/\/pavantrinath\.xyz\/writing\/rq-vae-notes">/);
  assert.match(html, /"@type":"BlogPosting"/);
  assert.match(html, /pavantrinath\.github\.io/);
  assert.match(html, /4 MIN READ/);
});
