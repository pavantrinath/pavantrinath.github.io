// Single-module packaging for direct API/MCP deployment without a Git connection.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { buildWriting } from './build-writing.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const { builtFiles } = await buildWriting(root);
const read = path => readFile(resolve(root, path), 'utf8');
const assets = {};
for (const [path, type] of [['index.html', 'text/html'], ['app.js', 'text/javascript'], ['portfolio-qa.mjs', 'text/javascript'], ['portfolio-entities.mjs', 'text/javascript'], ['portfolio-architectures.mjs', 'text/javascript'], ['bowling-scene.mjs', 'text/javascript'], ['style.css', 'text/css'], ['robots.txt', 'text/plain'], ['sitemap.xml', 'application/xml'], ['favicon.svg', 'image/svg+xml'], ['writing/posts.json', 'application/json']]) {
  assets['/' + path] = { body: await read(path), type: type + '; charset=utf-8' };
}
for (const post of builtFiles) {
  assets['/writing/' + post.slug] = { body: post.html, type: 'text/html; charset=utf-8' };
  assets['/writing/' + post.slug + '/'] = { body: post.html, type: 'text/html; charset=utf-8' };
}
for (const [path, type] of [['favicon.ico', 'image/x-icon'], ['og-image.png', 'image/png']]) {
  assets['/' + path] = { body: (await readFile(resolve(root, path))).toString('base64'), type, base64: true };
}
const facts = (await read('portfolio-qa.mjs')).replace(/export /g, '');
const architectures = (await read('portfolio-architectures.mjs')).replace(/export /g, '');
const context = (await read('worker/portfolio-context.mjs')).replace("import { FACTS } from '../portfolio-qa.mjs';", '').replace("import { ARCHITECTURE_CONTEXT } from '../portfolio-architectures.mjs';", '').replace('export const SYSTEM_CONTEXT', 'const SYSTEM_CONTEXT');
const entities = (await read('portfolio-entities.mjs')).replace(/export /g, '');
const semanticCache = (await read('worker/semantic-cache.mjs')).replace(/^import .*;\n/gm, '').replace('export class SemanticAnswerCache', 'class SemanticAnswerCache');
const visitorNames = (await read('worker/visitor-names.mjs')).replace('export async function', 'async function');
const presentationClassifier = (await read('worker/presentation-classifier.mjs')).replace('export function createPresentationClassifier', 'function createPresentationClassifier');
const handler = (await read('worker/index.mjs'))
  .replace("import { createPresentationClassifier } from './presentation-classifier.mjs';", '')
  .replace("import { saveVisitorName } from './visitor-names.mjs';", '')
  .replace("import { SYSTEM_CONTEXT } from './portfolio-context.mjs';", '')
  .replace("import { SemanticAnswerCache } from './semantic-cache.mjs';", '')
  .replace('return env.ASSETS.fetch(request);', 'return env.ASSETS ? env.ASSETS.fetch(request) : serveStatic(request);');
const serving = `
const STATIC_ASSETS = ${JSON.stringify(assets)};
function serveStatic(request) {
  if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
  const path = new URL(request.url).pathname;
  const asset = STATIC_ASSETS[path === '/' ? '/index.html' : path];
  if (!asset) return new Response('Not found',{status:404});
  const body = request.method === 'HEAD' ? null : (asset.base64 ? Uint8Array.from(atob(asset.body), c => c.charCodeAt(0)) : asset.body);
  return new Response(body,{headers:{'Content-Type':asset.type,'Cache-Control':'public, max-age=0, must-revalidate','X-Content-Type-Options':'nosniff'}});
}
`;
await mkdir(resolve(root, '.wrangler'), { recursive: true });
await writeFile(resolve(root, '.wrangler/deploy.mjs'), presentationClassifier + '\n' + visitorNames + '\n' + facts + '\n' + architectures + '\n' + entities + '\n' + semanticCache + '\n' + context + '\n' + serving + '\n' + handler);
console.log('Direct API bundle ready in .wrangler/deploy.mjs');


