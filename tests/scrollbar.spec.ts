import { expect, test } from '@playwright/test';

test('styles native scrollbars as a slim graphite thumb', async ({ page }) => {
  await page.goto('/design-system/colors');
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-scrollbar'));

  const initial = await page.evaluate(() => {
    const scroller = document.createElement('div');
    scroller.dataset.scrollbarTest = '';
    scroller.tabIndex = 0;
    scroller.style.cssText = 'position:fixed;z-index:4000;right:24px;bottom:24px;width:180px;height:140px;overflow:auto;background:#0e0e11';
    const content = document.createElement('div');
    content.style.height = '520px';
    scroller.append(content);
    document.body.append(scroller);
    const bar = getComputedStyle(scroller, '::-webkit-scrollbar');
    const thumb = getComputedStyle(scroller, '::-webkit-scrollbar-thumb');
    const track = getComputedStyle(scroller, '::-webkit-scrollbar-track');
    const button = getComputedStyle(scroller, '::-webkit-scrollbar-button');
    const before = scroller.clientWidth;
    return {
      ready: document.documentElement.hasAttribute('data-scrollbar'),
      width: bar.width,
      height: bar.height,
      thumbColor: thumb.backgroundColor,
      thumbBorder: thumb.borderTopWidth,
      thumbRadius: thumb.borderTopLeftRadius,
      track: track.backgroundColor,
      buttonDisplay: button.display,
      buttonHeight: button.height,
      clientWidth: before,
      mozAppearance: CSS.supports('-moz-appearance: none'),
      webkitSelector: CSS.supports('selector(::-webkit-scrollbar)'),
    };
  });

  expect(initial.ready).toBe(true);
  expect(initial.width).toBe('10px');
  expect(initial.height).toBe('10px');
  expect(initial.thumbBorder).toBe('2px');
  expect(Number.parseFloat(initial.thumbRadius)).toBeGreaterThan(8);
  expect(initial.track).toBe('rgba(0, 0, 0, 0)');
  expect(initial.buttonDisplay === 'none' || initial.buttonHeight === '0px').toBe(true);
  expect(initial.mozAppearance).toBe(false);

  await page.evaluate(() => {
    const scroller = document.querySelector<HTMLElement>('[data-scrollbar-test]');
    scroller?.scrollTo(0, 80);
  });
  await expect.poll(async () => page.locator('[data-scrollbar-test]').getAttribute('data-scrollbar-active')).toBe('');

  const box = await page.locator('[data-scrollbar-test]').boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width - 3, box!.y + 48);
  await expect.poll(async () => page.locator('[data-scrollbar-test]').getAttribute('data-scrollbar-hot')).toBe('');

  const hovered = await page.evaluate(() => {
    const scroller = document.querySelector<HTMLElement>('[data-scrollbar-test]');
    if (!scroller) return null;
    const thumb = getComputedStyle(scroller, '::-webkit-scrollbar-thumb');
    return {
      clientWidth: scroller.clientWidth,
      border: thumb.borderTopWidth,
      color: thumb.backgroundColor,
    };
  });
  expect(hovered?.clientWidth).toBe(initial.clientWidth);
  await expect.poll(async () => page.evaluate(() => {
    const scroller = document.querySelector<HTMLElement>('[data-scrollbar-test]');
    return scroller ? getComputedStyle(scroller, '::-webkit-scrollbar-thumb').borderTopWidth : '';
  })).toBe('1px');
  await expect.poll(async () => page.evaluate(() => {
    const scroller = document.querySelector<HTMLElement>('[data-scrollbar-test]');
    return scroller ? getComputedStyle(scroller, '::-webkit-scrollbar-thumb').backgroundColor : '';
  })).toBe('rgb(80, 80, 93)');

  await page.locator('[data-scrollbar-test]').focus();
  await page.keyboard.press('PageDown');
  await expect(page.locator('[data-scrollbar-test]')).toBeFocused();
});
