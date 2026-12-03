#!/usr/bin/env node
// Scores the published page on two rubrics: technical SEO and GEO (AI search
// citation readiness). Lighthouse only checks a small subset of these, so this
// fills the gaps it reports as "not applicable".
//
//   node scripts/seo-score.mjs --url https://tesseraweb.vercel.app
//   node scripts/seo-score.mjs --dir dist
//
// Exits 1 if any check fails, so it can gate a release.

import { readFile } from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
const readArg = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const baseUrl = readArg('--url');
const distDir = readArg('--dir');
if (!baseUrl && !distDir) {
  console.error('Usage: node scripts/seo-score.mjs --url <origin> | --dir <dist>');
  process.exit(2);
}

const files = ['/', '/robots.txt', '/sitemap.xml', '/llms.txt', '/pricing.md'];

async function load(file) {
  if (distDir) {
    const rel = file === '/' ? 'index.html' : file.replace(/^\//, '');
    try {
      return { body: await readFile(path.join(distDir, rel), 'utf8'), ok: true };
    } catch {
      return { body: '', ok: false };
    }
  }
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, '')}${file}`, { cache: 'no-store' });
    return { body: await res.text(), ok: res.ok };
  } catch {
    return { body: '', ok: false };
  }
}

const page = await load('/');
const robots = await load('/robots.txt');
const sitemap = await load('/sitemap.xml');
const llms = await load('/llms.txt');
const pricing = await load('/pricing.md');

const html = page.body;
const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&nbsp;/g, ' ');
const textOf = (fragment) =>
  decode(
    fragment
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();

const first = (re) => html.match(re)?.[1] ?? '';
const has = (re) => re.test(html);

const title = textOf(first(/<title[^>]*>([\s\S]*?)<\/title>/i));
const description = decode(
  first(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
    first(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i),
);
const canonical = first(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i);
const og = (prop) =>
  first(new RegExp(`<meta[^>]+property=["']og:${prop}["'][^>]+content=["']([^"']*)["']`, 'i'));
const twitter = (name) =>
  first(new RegExp(`<meta[^>]+name=["']twitter:${name}["'][^>]+content=["']([^"']*)["']`, 'i'));
const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => textOf(m[1]));
const h2Count = (html.match(/<h2\b/gi) ?? []).length;
const h3Questions = [...html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi)]
  .map((m) => textOf(m[1]))
  .filter((text) => text.endsWith('?'));
const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
const imgsWithAlt = imgs.filter((tag) => /\balt\s*=/.test(tag)).length;
const internalLinks = (html.match(/href=["']#/gi) ?? []).length;
const bodyText = textOf(html.replace(/<head[\s\S]*?<\/head>/i, ' '));

// JSON-LD: parse every block, keep @graph nodes flat.
const ldNodes = [];
for (const match of html.matchAll(
  /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
)) {
  try {
    const data = JSON.parse(match[1]);
    if (Array.isArray(data?.['@graph'])) ldNodes.push(...data['@graph']);
    else ldNodes.push(data);
  } catch {
    // Ignore malformed blocks; the check below reports them as missing.
  }
}
const types = new Set(ldNodes.flatMap((node) => node?.['@type'] ?? []));
const app = ldNodes.find((node) => node?.['@type'] === 'SoftwareApplication');
const faq = ldNodes.find((node) => node?.['@type'] === 'FAQPage');
const faqQuestions = (faq?.mainEntity ?? []).map((q) => q.name);
const hasOffer0 =
  app?.offers?.price === '0' ||
  app?.offers?.price === 0 ||
  (Array.isArray(app?.offers) && app.offers.some((o) => o.price === '0' || o.price === 0));
const hasPublisher = ldNodes.some(
  (node) => node?.['@type'] === 'Organization' && Boolean(node.name),
);
const hasDateModified = ldNodes.some((node) => Boolean(node.dateModified)) || /<time\b/.test(html);

const origin = (canonical || baseUrl || '').replace(/\/$/, '');
const robotsSitemap = robots.body.match(/Sitemap:\s*(\S+)/i)?.[1] ?? '';
const sitemapHost = robotsSitemap ? new URL(robotsSitemap).host : '';
const siteHost = origin ? new URL(origin).host : '';

const checks = [];
const add = (group, name, weight, pass, detail = '') =>
  checks.push({ group, name, weight, pass, detail });

// --- Technical SEO -------------------------------------------------------
add('SEO', 'Title 30-60 chars', 4, title.length >= 30 && title.length <= 60, `${title.length} chars`);
add('SEO', 'Description 120-160 chars', 4, description.length >= 120 && description.length <= 160, `${description.length} chars`);
add('SEO', 'Self-referencing canonical', 8, Boolean(canonical) && canonical.replace(/\/$/, '') === origin, canonical || 'missing');
add('SEO', 'Robots meta indexable', 3, /index/.test(first(/<meta[^>]+name=["']robots["'][^>]+content=["']([^"']*)["']/i)) && !/noindex/i.test(html), '');
add('SEO', 'Open Graph title + description', 4, Boolean(og('title')) && Boolean(og('description')), '');
add('SEO', 'Open Graph image (absolute)', 4, /^https?:\/\//.test(og('image')), og('image') || 'missing');
add('SEO', 'Open Graph url + site_name', 3, Boolean(og('url')) && Boolean(og('site_name')), '');
add('SEO', 'Twitter summary_large_image', 3, twitter('card') === 'summary_large_image', twitter('card') || 'missing');
add('SEO', 'Viewport meta', 2, has(/<meta[^>]+name=["']viewport["']/i), '');
add('SEO', 'html lang', 2, has(/<html[^>]+lang=["'][a-z-]+["']/i), '');
add('SEO', 'Exactly one H1', 4, h1s.length === 1, `${h1s.length} found`);
add('SEO', 'JSON-LD present', 5, ldNodes.length > 0, `${ldNodes.length} nodes`);
add('SEO', 'Schema: WebSite', 3, types.has('WebSite'), '');
add('SEO', 'Schema: Organization', 3, types.has('Organization'), '');
add('SEO', 'Schema: SoftwareApplication', 4, types.has('SoftwareApplication'), '');
add('SEO', 'Schema: FAQPage', 4, types.has('FAQPage'), '');
add('SEO', 'Sitemap reachable and lists page', 10, sitemap.ok && sitemap.body.includes(origin + '/'), sitemap.ok ? '' : '404 or missing');
add('SEO', 'robots.txt sitemap host matches site', 6, Boolean(sitemapHost) && sitemapHost === siteHost, robotsSitemap ? sitemapHost : 'missing');
add('SEO', 'Image alt coverage >= 90%', 4, imgs.length === 0 || imgsWithAlt / imgs.length >= 0.9, `${imgsWithAlt}/${imgs.length}`);
add('SEO', 'HTTPS', 4, (baseUrl || canonical).startsWith('https://'), '');
add('SEO', 'Internal links >= 10', 2, internalLinks >= 10, `${internalLinks} anchors`);
add('SEO', 'Prerendered body text >= 1500 chars', 4, bodyText.length >= 1500, `${bodyText.length} chars`);

// --- GEO (AI citation readiness) ----------------------------------------
const llmsText = llms.body;
const firstMain = bodyText.slice(0, 900);
add('GEO', 'llms.txt reachable', 10, llms.ok && llmsText.length > 100, llms.ok ? `${llmsText.length} chars` : 'missing');
add('GEO', 'llms.txt has heading, summary, links', 5, /^#\s+/m.test(llmsText) && /^>\s+/m.test(llmsText) && /https?:\/\//.test(llmsText), '');
add('GEO', 'pricing.md reachable', 5, pricing.ok && pricing.body.length > 50, pricing.ok ? `${pricing.body.length} chars` : 'missing');
add('GEO', 'pricing.md states the price', 5, /\$0|free/i.test(pricing.body), '');
add('GEO', 'Answer-first definition near top', 10, /\bis\s+(a|an)\b[^.]{0,180}\b(app|application|tool|search)\b/i.test(firstMain), '');
add('GEO', 'Visible FAQ section', 5, h3Questions.length >= 3, `${h3Questions.length} questions`);
add('GEO', 'FAQPage schema', 8, Boolean(faq) && faqQuestions.length >= 3, `${faqQuestions.length} questions`);
add('GEO', 'Comparison table in HTML', 6, has(/<table\b/i), '');
add('GEO', 'Statistics with units', 5, /\b\d+\s?(ms|MB|GB|p50|p95)\b/i.test(bodyText), '');
add('GEO', 'Links to source docs', 8, (html.match(/href=["']https:\/\/github\.com\/[^"']*\/blob\//gi) ?? []).length >= 3, '');
add('GEO', 'Publisher attribution', 5, hasPublisher, '');
add('GEO', 'Freshness date in markup', 6, hasDateModified, '');
add('GEO', 'SoftwareApplication price is 0', 6, hasOffer0, '');
add('GEO', 'AI crawlers allowed in robots.txt', 5, /OAI-SearchBot/i.test(robots.body) && /PerplexityBot/i.test(robots.body) && /Claude-SearchBot/i.test(robots.body), '');
add('GEO', 'Semantic landmarks (main + nav)', 4, has(/<main\b/i) && has(/<nav\b/i), '');
add('GEO', 'Heading outline (>= 4 H2)', 5, h2Count >= 4, `${h2Count} H2`);
add('GEO', 'Content readable without JS', 5, bodyText.length >= 1500 && h1s.length === 1, '');

// --- Report --------------------------------------------------------------
const score = (group) => {
  const groupChecks = checks.filter((c) => c.group === group);
  const total = groupChecks.reduce((sum, c) => sum + c.weight, 0);
  const earned = groupChecks.reduce((sum, c) => sum + (c.pass ? c.weight : 0), 0);
  return { earned, total, pct: Math.round((earned / total) * 100) };
};

for (const group of ['SEO', 'GEO']) {
  console.log(`\n${group}`);
  for (const check of checks.filter((c) => c.group === group)) {
    console.log(
      `  ${check.pass ? 'PASS' : 'FAIL'}  ${String(check.weight).padStart(2)}  ${check.name}${check.detail ? `  (${check.detail})` : ''}`,
    );
  }
}

const seo = score('SEO');
const geo = score('GEO');
console.log(`\nSEO score: ${seo.pct}/100 (${seo.earned}/${seo.total})`);
console.log(`GEO score: ${geo.pct}/100 (${geo.earned}/${geo.total})`);

const out = { seo, geo, checks };
console.log(`\n${JSON.stringify(out, null, 2)}`);

process.exit(seo.pct === 100 && geo.pct === 100 ? 0 : 1);
