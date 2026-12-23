import fs from 'node:fs';
import { Marked } from 'marked';

const at = (p) => new URL(`../../${p}`, import.meta.url);
const md = new Marked();
let page = fs.readFileSync(at('website/public/index.html'), 'utf8');
const [trinket] = page.match(/<span class="trinket"[\s\S]*?<\/span>/);
const [intro, ...releases] = fs.readFileSync(at('CHANGELOG.md'), 'utf8').split(/^(?=## )/m);
const date = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });

const release = (source) => {
  const [heading, version, url, day] = source.match(/^## \[(.+?)\]\((.+?)\) · (\d{4}-\d{2}-\d{2})\n/) ?? [];
  if (!heading) throw new Error(`Unexpected release heading: ${source.split('\n')[0]}`);
  return `<section class="release" aria-labelledby="v${version}">
          <header>
            <h2 id="v${version}"><a href="#v${version}">${version}</a></h2>
            <p><time datetime="${day}">${date.format(new Date(day))}</time> · <a href="${url}" aria-label="${version} release">release</a></p>
          </header>
          ${md.parse(source.slice(heading.length))}
        </section>`;
};

const main = `<main class="stack">
        <div class="hero">${trinket}${md.parse(intro).replace('<p>', '<p class="lede">')}</div>
        ${releases.map(release).join('\n        <hr class="rule" />\n        ')}
      </main>`;

for (const [pattern, value] of [
  [/<title>.*?<\/title>/, '<title>Changelog · seediff</title>'],
  [/(<meta name="description" content=")[^"]*/, '$1What changed in each release of seediff.'],
  [/(<meta property="og:title" content=")[^"]*/, '$1seediff changelog'],
  [/(<meta property="og:description" content=")[^"]*/, '$1What changed in each release of seediff.'],
  [/<main[\s\S]*<\/main>/, () => main],
]) {
  if (!pattern.test(page)) throw new Error(`Not found in website/public/index.html: ${pattern}`);
  page = page.replace(pattern, value);
}
fs.writeFileSync(at('website/public/changelog.html'), page);
console.log(`website/public/changelog.html: ${releases.length} releases`);
