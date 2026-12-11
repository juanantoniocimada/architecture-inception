import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../../../ideal-casa-database/node_modules/playwright/index.mjs';

const dashboardDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repositoryDirectory = path.resolve(dashboardDirectory, '../..');
const artifactsDirectory = path.join(repositoryDirectory, 'aidlc/artifacts/visual-check/002');
const temporaryVideoDirectory = path.join(artifactsDirectory, '.recording');
const width = 1440;
const height = 900;
const propertyUrl = 'http://127.0.0.1:3018/api/v1/properties/308';
const legacyUrl = 'http://www.ideal-casa.es/venta-piso-ronda-13302.html';

await rm(temporaryVideoDirectory, { recursive: true, force: true });
await mkdir(temporaryVideoDirectory, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width, height },
  recordVideo: { dir: temporaryVideoDirectory, size: { width, height } },
});
const page = await context.newPage();
const results = [];

try {
  const legacyResponse = await page.goto(legacyUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(2500);
  results.push({ route: legacyUrl, status: legacyResponse?.status() ?? null, title: await page.title() });
  if (!legacyResponse?.ok()) throw new Error(`La ficha pública respondió HTTP ${legacyResponse?.status() ?? 'sin respuesta'}.`);
  await page.screenshot({ path: path.join(artifactsDirectory, '13302-ficha-publica.png'), fullPage: true });

  const apiResponse = await page.goto(propertyUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(2500);
  if (!apiResponse?.ok()) throw new Error(`El endpoint respondió HTTP ${apiResponse?.status() ?? 'sin respuesta'}.`);
  const responseBody = JSON.parse(await page.locator('body').innerText());
  const payload = responseBody.data ?? responseBody;
  if (Number(payload.id) !== 308 || String(payload.reference) !== '13302') {
    throw new Error(`El endpoint devolvió otra ficha: id=${payload.id}, reference=${payload.reference}.`);
  }
  if (!Array.isArray(payload.images) || payload.images.length === 0) {
    throw new Error('El endpoint no devolvió imágenes de la ficha 13302.');
  }
  results.push({ route: propertyUrl, status: apiResponse.status(), propertyId: payload.id, reference: payload.reference, images: payload.images.length });
  await page.screenshot({ path: path.join(artifactsDirectory, '13302-endpoint-properties-308.png'), fullPage: true });

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1200);
} finally {
  await context.close();
  await browser.close();
}

const video = (await readdir(temporaryVideoDirectory)).find((file) => file.endsWith('.webm'));
if (!video) throw new Error('Playwright no generó el vídeo de la sesión.');
await rename(path.join(temporaryVideoDirectory, video), path.join(artifactsDirectory, '13302-endpoint-regression.webm'));
await rm(temporaryVideoDirectory, { recursive: true, force: true });
const videoStats = await stat(path.join(artifactsDirectory, '13302-endpoint-regression.webm'));
if (videoStats.size === 0) throw new Error('El vídeo generado está vacío.');

console.log(JSON.stringify({ viewport: `${width}x${height}`, results, video: '13302-endpoint-regression.webm' }, null, 2));
