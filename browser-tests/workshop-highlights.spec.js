import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/*', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ items: [] }) }));
  await page.route('https://danajalobeanu.wordpress.com/wp-content/uploads/**', route => {
    const portrait = route.request().url().endsWith('20261127_124704.jpg');
    const [width, height] = portrait ? [900, 1200] : [1600, 900];
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"/>`,
    });
  });
});

test('Workshop slideshow auto-advances, can be paused, and supports manual navigation', async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 685 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/highlights/');
  await expect(page.getByRole('heading', { name: 'Francis Bacon’s New Atlantis: 400 years after', level: 1 })).toBeVisible();
  await expect(page.locator('.site-header')).toHaveCSS('position', 'static');
  const columnLayout = await page.evaluate(() => ({
    textLeft: document.querySelector('.workshop-highlight-heading').getBoundingClientRect().left,
    slideshowLeft: document.querySelector('.workshop-slideshow').getBoundingClientRect().left,
    photoWidth: document.querySelector('[data-workshop-viewport]').getBoundingClientRect().width,
  }));
  expect(columnLayout.textLeft).toBeLessThan(columnLayout.slideshowLeft);
  expect(columnLayout.photoWidth).toBeCloseTo(685, 0);
  const headingLayout = await page.evaluate(() => {
    const bounds = selector => {
      const { top, bottom } = document.querySelector(selector).getBoundingClientRect();
      return { top, bottom };
    };
    return {
      eventDate: bounds('.workshop-highlight-heading .eyebrow'),
      eventTitle: bounds('#new-atlantis-highlight-title'),
    };
  });
  expect(headingLayout.eventTitle.top).toBeGreaterThanOrEqual(headingLayout.eventDate.bottom);
  const slides = page.locator('[data-workshop-slide]');
  await expect(slides).toHaveCount(20);
  await expect(page.locator('.workshop-slideshow-controls button')).toHaveCount(0);
  expect(await slides.locator('img').evaluateAll(images => images.map(image => image.src.split('/').pop()))).toEqual([
    '20261127_094526.jpg', '20261127_094540.jpg', '20261127_102712.jpg', '20261127_110802-1.jpg',
    '20261127_110825.jpg', '20261127_113034-1.jpg',
    '20261127_113059-1.jpg', '20261127_120744.jpg', '20261127_121416.jpg', '20261127_121432.jpg',
    '20261127_124704.jpg', '20261127_132729.jpg', '20261127_144526.jpg',
    '20261127_151909.jpg', '20261127_151922.jpg', '20261127_151945.jpg', '20261127_152110.jpg', '20261127_152225.jpg', '20261127_152255.jpg', '20261127_152428.jpg',
  ]);
  await expect(slides.first().locator('img')).toHaveCSS('object-fit', 'contain');
  await expect.poll(() => slides.first().locator('img').evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  const imageDimensions = await slides.first().evaluate(slide => {
    const image = slide.querySelector('img');
    const imageRect = image.getBoundingClientRect();
    const slideRect = slide.getBoundingClientRect();
    return {
    naturalRatio: image.naturalWidth / image.naturalHeight,
      imageBoxMatchesSlide: Math.abs(imageRect.width - slideRect.width) < 1
        && Math.abs(imageRect.height - slideRect.height) < 1,
      slideRatio: slideRect.width / slideRect.height,
    };
  });
  expect(imageDimensions.imageBoxMatchesSlide).toBe(true);
  expect(Math.abs(imageDimensions.slideRatio - imageDimensions.naturalRatio)).toBeGreaterThan(0.1);
  expect(Math.abs(imageDimensions.slideRatio - 4 / 3)).toBeLessThan(0.01);
  await expect(slides.first()).toHaveAttribute('data-workshop-active', '');
  const backdrop = await slides.first().evaluate(slide => getComputedStyle(slide, '::before').filter);
  expect(backdrop).toContain('blur');
  const controls = page.locator('.workshop-slideshow-controls');
  await expect(controls).toHaveCSS('opacity', '0.14');
  await page.locator('.workshop-slideshow').hover();
  await expect(controls).toHaveCSS('opacity', '0.96');
  await page.mouse.move(0, 0);
  const status = page.getByRole('status');
  await page.getByRole('link', { name: 'Resume slideshow' }).click();
  await page.clock.fastForward(7000);
  await expect(status).toHaveText('Photo 2 of 20');
  await page.getByRole('link', { name: 'Next photo' }).click();
  await expect(status).toHaveText('Photo 3 of 20');
  const viewport = page.getByRole('region', { name: 'Workshop photographs' });
  await viewport.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(status).toHaveText('Photo 2 of 20');
  await page.getByRole('link', { name: 'Pause slideshow' }).click();
  await page.clock.fastForward(14000);
  await expect(status).toHaveText('Photo 2 of 20');
  await viewport.evaluate(element => { element.scrollLeft = element.clientWidth * 3; });
  await page.clock.fastForward(200);
  await expect(status).toHaveText('Photo 4 of 20');
  await expect(page.getByRole('link', { name: 'Next photo' })).toBeVisible();
  await page.getByRole('link', { name: 'Next photo' }).click();
  await expect(status).toHaveText('Photo 5 of 20');
});

test('Photo removal request provides a blank template and changes contact after February 14, 2027', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-02-14T12:00:00+01:00') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/highlights/');
  const request = page.getByRole('link', { name: 'EU Data Removal Request' });
  let href = await request.getAttribute('href');
  expect(href).toContain('mailto:sagnik.das@utn.de');
  expect(href).not.toContain('+');
  let url = new URL(href);
  expect(url.searchParams.get('subject')).toBe('EU Data Removal Request');
  let body = url.searchParams.get('body');
  expect(body).toBe('Image to remove:\n\nScreenshot:');

  await page.getByRole('link', { name: 'Next photo' }).click();
  href = await request.getAttribute('href');
  url = new URL(href);
  body = url.searchParams.get('body');
  expect(body).toBe('Image to remove:\n\nScreenshot:');

  await page.clock.setSystemTime(new Date('2027-02-15T00:00:00+01:00'));
  await page.reload();
  await expect(request).toHaveAttribute('href', /^mailto:daniela\.jalobeanu@utn\.de/);
});
