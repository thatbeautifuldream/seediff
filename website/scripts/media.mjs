// Records the README images and videos from the built demo page. Needs ffmpeg and cwebp.
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright';

const demo = new URL('../public/demo.html', import.meta.url).href;
const media = new URL('../public/media/', import.meta.url).pathname;
const fps = 30;
const browser = await chromium.launch();

async function record(colorScheme) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, colorScheme, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  await page.goto(demo);
  const out = `${media}seediff-${colorScheme}`;
  const ffmpeg = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', fps, '-i', '-', '-vf', 'scale=out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-movflags', '+faststart', `${out}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = once(ffmpeg, 'close');

  let at = { x: 760, y: 420 };
  // A popover, so the pointer stays above the page's own popovers. Page loads and new popovers need it shown again.
  const pointer = () => page.evaluate(({ x, y }) => {
    let el = document.getElementById('pointer');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pointer';
      el.popover = 'manual';
      el.style.cssText = 'position:fixed;inset:0 auto auto 0;margin:0;padding:0;border:0;background:none;overflow:visible;pointer-events:none';
      el.innerHTML = '<svg width="20" height="24" viewBox="0 0 20 24" style="display:block"><path d="M2 1v18l4.6-4.3 3 7 3.2-1.4-3-6.8H16z" fill="#111" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
      document.body.append(el);
    }
    if (el.matches(':popover-open')) el.hidePopover();
    el.showPopover();
    el.style.transform = `translate(${x - 2}px, ${y - 1}px)`;
  }, at);
  const frame = async (count = 1) => {
    await pointer();
    const image = await page.screenshot({ type: 'jpeg', quality: 95, caret: 'initial' });
    for (let i = 0; i < count; i++) if (!ffmpeg.stdin.write(image)) await once(ffmpeg.stdin, 'drain');
  };
  const hold = async (seconds) => {
    await page.waitForTimeout(250);
    await frame(Math.round(seconds * fps));
  };
  const move = async (locator, seconds = 0.7) => {
    const box = await locator.boundingBox();
    const from = at;
    const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const steps = Math.round(seconds * fps);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const ease = t * t * (3 - 2 * t);
      at = { x: from.x + (to.x - from.x) * ease, y: from.y + (to.y - from.y) * ease };
      await page.mouse.move(at.x, at.y);
      await frame();
    }
  };
  const click = async (locator, after = 1) => {
    await move(locator);
    await page.mouse.click(at.x, at.y);
    await hold(after);
  };
  const type = async (text) => {
    for (const char of text) {
      await page.keyboard.type(char);
      await frame(2);
    }
  };
  const scroll = async (distance, seconds) => {
    const steps = Math.round(seconds * fps);
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, distance / steps);
      await frame();
    }
  };

  await page.getByText('function contents').first().waitFor();
  await page.mouse.move(at.x, at.y);
  await hold(1.2);
  await scroll(900, 1.8);
  await scroll(-900, 1);

  await move(page.getByText('newRev').first());
  await hold(0.4);
  await click(page.locator('[data-utility-button]').first(), 0.4);
  await type('Add a test for a deleted file.');
  await click(page.getByRole('button', { name: 'Add note' }), 0.8);
  await page.screenshot({ path: `${out}.png`, style: '#pointer { display: none }' });
  await click(page.locator('#copy-notes'), 1.4);

  const viewed = page.getByText('Viewed', { exact: true });
  await click(viewed.nth(0), 0.8);
  await click(viewed.nth(1), 1.2);

  await click(page.locator('#runs a[href="#since"]'), 2);
  await click(page.locator('#runs a[href="#"]'), 0.8);

  await click(page.getByPlaceholder('Filter files'), 0.3);
  await type('pack');
  await hold(1.2);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await hold(0.5);

  await click(page.locator('[popovertarget=settings]'), 0.7);
  await click(page.locator('#settings').getByText('Unified'), 1.8);

  ffmpeg.stdin.end();
  const [code] = await done;
  if (code) throw new Error(`ffmpeg exited with ${code}`);
  execFileSync('cwebp', ['-quiet', '-q', '90', `${out}.png`, '-o', `${out}.webp`]);
  execFileSync('rm', [`${out}.png`]);
  await context.close();
}

await Promise.all(['light', 'dark'].map(record));
await browser.close();
