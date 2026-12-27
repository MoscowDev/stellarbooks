// Run with an installed Playwright Core entry point and local Chrome.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { server } from '../explorer/server.mjs';
const { chromium } = await import(pathToFileURL(process.argv[2]));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:' + server.address().port);
  const button = (name) => page.getByRole('button', { name, exact: true });
  await button('Review').press('Enter');
  const link = page.locator('#view button').last();
  await page.getByText(/-5000000/).waitFor();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    button('Download exceptions CSV').click(),
  ]);
  assert.equal(file.suggestedFilename(), 'exceptions-5919620.csv');
  await link.press('Enter');
  await page.locator('details[open] summary:focus').waitFor();
  await button('Merchant').click();
  await page.getByText(/Invoice INV-100 matched/).waitFor();
  await page.setViewportSize({ width: 390, height: 840 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button('Exceptions').click();
  await page.getByText('No suspense postings in this interval.').waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'Keyboard navigation, CSV download, merchant, narrow viewport and empty state passed',
  );
} finally {
  server.close();
  await browser.close();
}
