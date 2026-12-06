/**
 * Assemble the public site for GitHub Pages into dist-site/.
 *
 * Output layout (URL path -> source):
 *
 *   /     -> website/
 *   /app/ -> frontend/dist
 *
 * Usage: npm run build:site (add `-- --skip-app` to reuse an existing frontend/dist)
 * Pages hard-code https://coralsrs.com in their meta tags; sitemap.xml lists every
 * .html page under website/ (`index.html` -> https://coralsrs.com/).
 */
import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const websiteDir = path.join(root, 'website')
const appDist = path.join(root, 'frontend', 'dist')
const outDir = path.join(root, 'dist-site')
const appBase = '/app/'

const siteUrl = 'https://coralsrs.com'

// 1. Build the web-mode app under /app/.
if (!process.argv.includes('--skip-app')) {
  execSync('npm --prefix frontend run build:web', {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, VITE_BASE_PATH: appBase },
  })
}
if (!existsSync(path.join(appDist, 'index.html'))) {
  console.error('frontend/dist/ not found. Run the app build first.')
  process.exit(1)
}

// 2. Copy the website (READMEs are docs, not pages).
rmSync(outDir, { recursive: true, force: true })
cpSync(websiteDir, outDir, {
  recursive: true,
  filter: src => path.basename(src) !== 'README.md',
})

// 3. Sitemap: every website page (the app is one interactive page, not content).
const pageUrls = readdirSync(outDir, { recursive: true })
  .filter(file => file.endsWith('.html'))
  .map(file => {
    const dir = file
      .split(path.sep)
      .join('/')
      .replace(/(^|\/)index\.html$/, '$1')
    return `${siteUrl}/${dir}`
  })
  .sort()
writeFileSync(
  path.join(outDir, 'sitemap.xml'),
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pageUrls.map(url => `  <url><loc>${url}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n')
)

// 4. The app, plus Pages housekeeping.
cpSync(appDist, path.join(outDir, appBase), { recursive: true })
writeFileSync(path.join(outDir, '.nojekyll'), '')
writeFileSync(path.join(outDir, 'CNAME'), new URL(siteUrl).hostname + '\n')

console.log(
  `Assembled site at dist-site/ (${siteUrl}, ${pageUrls.length} pages in sitemap, app at ${appBase})`
)
