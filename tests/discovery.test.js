import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
const read = file => readFileSync(file, 'utf8');
const pkg = JSON.parse(read('package.json'));
const site = read('docs/index.html');
const cover = 'assets/agentfast-cover.jpg';

test('discovery metadata advertises the latest released version and canonical pages', () => {
  const released = JSON.parse(read('config/release-calendar.json')).milestones
    .filter(m => m.status === 'released').at(-1);
  const metadata = JSON.parse(site.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(metadata['@type'], 'SoftwareApplication');
  assert.equal(metadata.name, 'AgentFast');
  assert.equal(metadata.softwareVersion, released.version);
  assert.equal(metadata.url, pkg.homepage);
  assert.equal(metadata.image, pkg.homepage + cover);
  assert.ok(metadata.downloadUrl.endsWith('/v' + released.version));
  assert.ok(read('CITATION.cff').includes('version: "' + released.version + '"'));
  assert.equal(pkg.license, 'MIT');
  assert.ok(pkg.keywords.includes('test-impact-analysis') && pkg.keywords.includes('local-first'));
  const sitemap = read('docs/sitemap.xml');
  for (const page of ['', 'articles/which-tests-after-ai-code.html']) {
    const html = read('docs/' + (page || 'index.html'));
    assert.ok(sitemap.includes('<loc>' + pkg.homepage + page + '</loc>'));
    assert.ok(html.includes('rel="canonical" href="' + pkg.homepage + page + '"'));
    assert.ok(html.includes('property="og:image" content="' + pkg.homepage + cover + '"'));
  }
});
test('README, website and navigation retain the published artwork and anchors', () => {
  const readme = read('README.md');
  for (const asset of [cover,'assets/cli-targeted.png','assets/cli-full.png']) {
    assert.ok(statSync('docs/' + asset).size > 0);
    assert.ok(site.includes(asset));
    assert.ok(readme.includes('docs/' + asset));
  }
  for (const [,anchor] of site.matchAll(/href="#([^"]+)"/g))
    assert.ok(site.includes('id="' + anchor + '"'), 'Missing anchor ' + anchor);
});
