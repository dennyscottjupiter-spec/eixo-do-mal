import { chromium } from 'playwright';

const b = await chromium.launch();
const p = await b.newPage();

// determinism: block external CDNs (Firebase/Twemoji) — the game degrades gracefully without them
await p.route(/gstatic|jsdelivr|cloudflare/, r => r.abort());

await p.goto('http://localhost:8080/tests/tests.html');
await p.waitForSelector('#summary', { state: 'visible', timeout: 30000 });

const rows = await p.$$eval('.test', els =>
  els.map(e => (e.className.includes('fail') ? 'FAIL  ' : 'pass  ') + e.textContent));
rows.forEach(r => console.log(r));

const summary = await p.textContent('#summary');
console.log('\n' + summary);

await b.close();

if (!/ALL \d+ TESTS PASSED/.test(summary) || rows.some(r => r.startsWith('FAIL'))) {
  process.exit(1);
}
