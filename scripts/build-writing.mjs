import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const SITE_URL = 'https://pavantrinath.xyz';

const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

export function parseFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return { meta: {}, body: normalized.trim() };
  const meta = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim();
    if (key === 'tags') {
      meta.tags = val ? val.split(',').map(t => t.trim()).filter(Boolean) : [];
    } else {
      meta[key] = val.replace(/^["']|["']$/g, '');
    }
  }
  return { meta, body: match[2].trim() };
}

function renderInline(text) {
  const tokens = [];
  let escaped = escapeHtml(text);
  // Protect inline code spans first
  escaped = escaped.replace(/`([^`]+)`/g, (_, code) => {
    const id = `\u0000CODE${tokens.length}\u0000`;
    tokens.push(`<code>${code}</code>`);
    return id;
  });
  // Links [label](url) — allow only http(s), mailto, or root-relative paths
  escaped = escaped.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const cleanUrl = url.trim();
    if (!/^(?:https?:\/\/|mailto:|\/)/i.test(cleanUrl)) return label;
    const external = /^https?:\/\//i.test(cleanUrl) && !cleanUrl.startsWith(SITE_URL);
    return `<a href="${cleanUrl}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });
  escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  escaped = escaped.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return escaped.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
}

export function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim().replace(/[^a-z0-9_-]/gi, '');
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      out.push(`<pre><code${lang ? ` class="language-${lang}"` : ''}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // Headings
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      const level = Math.min(4, Math.max(2, heading[1].length));
      out.push(`<h${level}>${renderInline(heading[2].trim())}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      out.push(`<blockquote><p>${renderInline(quoteLines.join(' '))}</p></blockquote>`);
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*]\s+/, ''))}</li>`);
        i++;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*\d+\.\s+/, ''))}</li>`);
        i++;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Paragraph
    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !/^#{1,4}\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith('>') &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${renderInline(para.join(' '))}</p>`);
  }

  return out.join('\n');
}

export function renderPostHtml(post, bodyHtml) {
  const url = `${SITE_URL}/writing/${post.slug}`;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.date,
    url,
    mainEntityOfPage: url,
    image: `${SITE_URL}/og-image.png`,
    author: {
      '@type': 'Person',
      name: 'Pavan Trinath Vutukuru',
      alternateName: 'Pavan Trinath',
      url: `${SITE_URL}/`
    },
    keywords: post.tags
  });

  const tagsHtml = post.tags.length
    ? `<div class="post-tags">${post.tags.map(t => `<span>${escapeHtml(t)}</span>`).join('')}</div>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${escapeHtml(post.description)}">
<meta name="robots" content="index, follow">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">
<title>${escapeHtml(post.title)} · Pavan Trinath</title>
<link rel="canonical" href="${url}">
<script>if(location.hostname==='pavantrinath.github.io')location.replace('${SITE_URL}'+location.pathname+location.search+location.hash);</script>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate icon" href="/favicon.ico">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Pavan Trinath">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${escapeHtml(post.title)}">
<meta property="og:description" content="${escapeHtml(post.description)}">
<meta property="og:image" content="${SITE_URL}/og-image.png">
<meta property="article:published_time" content="${escapeHtml(post.date)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(post.title)}">
<meta name="twitter:description" content="${escapeHtml(post.description)}">
<meta name="twitter:image" content="${SITE_URL}/og-image.png">
<script type="application/ld+json">${jsonLd}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;500;600;700&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<div class="shell">
<header>
  <a href="/" class="wordmark">pt<span>_</span></a>
  <nav aria-label="Explore Pavan's site">
    <a class="nav-link" href="/#home">Play</a>
    <a class="nav-link" href="/#experience">Experience</a>
    <a class="nav-link" href="/#writing" aria-current="page">Writing</a>
  </nav>
  <span class="online"><i></i> human online*</span>
</header>
<main class="post-main">
  <a class="post-back" href="/#writing">← Back to Writing</a>
  <article class="post-article">
    <header class="post-header">
      <span class="eyebrow">${escapeHtml(post.date)} · ${post.readingMinutes} MIN READ</span>
      <h1>${escapeHtml(post.title)}</h1>
      <p class="post-lead">${escapeHtml(post.description)}</p>
      ${tagsHtml}
    </header>
    <div class="post-body">
${bodyHtml}
    </div>
  </article>
</main>
<footer>
  <span>Pavan Trinath <span class="footer-joke">· independently initialized</span></span>
  <div>
    <a href="mailto:pavantrinath@gmail.com">Email ↗</a>
    <a href="https://github.com/pavantrinath">GitHub ↗</a>
    <a href="https://www.linkedin.com/in/pavantrinath">LinkedIn ↗</a>
  </div>
</footer>
</div>
</body>
</html>
`;
}

export async function buildWriting(rootDir = fileURLToPath(new URL('../', import.meta.url))) {
  const writingDir = resolve(rootDir, 'writing');
  await mkdir(writingDir, { recursive: true });
  const entries = await readdir(writingDir, { withFileTypes: true });

  const posts = [];
  const builtFiles = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
    if (entry.name.startsWith('_') || entry.name.toLowerCase() === 'readme.md') continue;

    const slug = entry.name.slice(0, -3).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
    if (!slug) continue;

    const raw = await readFile(resolve(writingDir, entry.name), 'utf8');
    const { meta, body } = parseFrontmatter(raw);
    const words = body.split(/\s+/).filter(Boolean).length;
    const post = {
      slug,
      title: meta.title || slug,
      date: meta.date || new Date().toISOString().slice(0, 10),
      description: meta.description || '',
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      readingMinutes: Math.max(1, Math.round(words / 220))
    };
    const bodyHtml = renderMarkdown(body);
    const html = renderPostHtml(post, bodyHtml);
    const postDir = resolve(writingDir, slug);
    await mkdir(postDir, { recursive: true });
    await writeFile(resolve(postDir, 'index.html'), html, 'utf8');
    posts.push(post);
    builtFiles.push({ slug, path: `writing/${slug}/index.html`, html });
  }

  // Remove stale generated post directories whose .md file no longer exists
  const activeSlugs = new Set(posts.map(p => p.slug));
  for (const entry of entries) {
    if (entry.isDirectory() && !activeSlugs.has(entry.name)) {
      await rm(resolve(writingDir, entry.name), { recursive: true, force: true });
    }
  }

  posts.sort((a, b) => b.date.localeCompare(a.date));
  await writeFile(resolve(writingDir, 'posts.json'), JSON.stringify(posts, null, 2) + '\n', 'utf8');

  // Regenerate sitemap.xml with homepage + all published posts
  const latestDate = posts[0]?.date || '2026-12-26';
  const urls = [
    `  <url>\n    <loc>${SITE_URL}/</loc>\n    <lastmod>${latestDate}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ...posts.map(p =>
      `  <url>\n    <loc>${SITE_URL}/writing/${p.slug}</loc>\n    <lastmod>${p.date}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    )
  ];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  await writeFile(resolve(rootDir, 'sitemap.xml'), sitemap, 'utf8');

  return { posts, builtFiles };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { posts } = await buildWriting();
  console.log(`Built ${posts.length} writing post(s) and updated sitemap.xml.`);
}
