# Writing

To publish a new post at `https://pavantrinath.xyz/writing/<slug>`:

1. Copy `_template.md` to `writing/<slug>.md` (for example, `writing/generative-recommenders.md`).
2. Fill in the frontmatter (`title`, `date`, `description`, `tags`) and write the body in Markdown.
3. Run `node scripts/build-cloudflare.mjs` (or `node scripts/build-writing.mjs`).

The build script automatically:
- Generates a standalone SEO-ready page at `writing/<slug>/index.html` with `<title>`, `<meta name="description">`, canonical URL, Open Graph/Twitter cards, and `BlogPosting` JSON-LD.
- Updates `writing/posts.json` so the post appears in the **Writing** tab on the homepage.
- Updates `sitemap.xml` with the new `/writing/<slug>` URL.

Files starting with `_` (like `_template.md`) and `README.md` are ignored.
