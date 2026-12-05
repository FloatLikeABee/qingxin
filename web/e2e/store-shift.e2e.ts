import { expect, test, type Page } from '@playwright/test';

async function boot(page: Page) {
	await page.addInitScript(() => {
		localStorage.setItem('qingxin.privacyConsent', 'accepted');
		localStorage.setItem('qingxin.theme', 'light');
	});
}

async function openStore(page: Page) {
	await page.goto('/modules/games/convenient-store/play', { waitUntil: 'networkidle' });
	const canvas = page.locator('canvas[aria-label="便利店三维店面"]');
	await expect(canvas).toBeVisible();
	await expect(canvas).toHaveAttribute('data-ready', '1', { timeout: 20_000 });
	return canvas;
}

const PRODUCTS = ['矿泉水', '吐司', '鲜奶', '零食', '便当', '泡面', '汽水', '咖啡', '冰淇淋', '巧克力'];

test('ten products, equal controls, double-click restock, and a purchase truck', async ({
	page
}) => {
	test.setTimeout(60_000);
	await boot(page);
	await page.setViewportSize({ width: 1280, height: 800 });
	const canvas = await openStore(page);
	await expect(canvas).toHaveAttribute('data-skus', '10');
	await expect(canvas).toHaveAttribute('data-day-ticks', '1800');
	for (const name of PRODUCTS) {
		const card = page.getByRole('button', { name: new RegExp(name) }).first();
		await card.scrollIntoViewIfNeeded();
		await expect(card).toBeVisible();
	}
	const restock = page.getByRole('button', { name: '从库房补货' });
	const crate = page.getByRole('button', { name: /进一箱/ });
	const restockBox = await restock.boundingBox();
	const crateBox = await crate.boundingBox();
	expect(restockBox && crateBox).toBeTruthy();
	expect(Math.abs(restockBox!.width - crateBox!.width)).toBeLessThan(8);
	expect(Math.abs(restockBox!.height - crateBox!.height)).toBeLessThan(8);
	await page.getByRole('button', { name: /吐司/ }).first().dblclick();
	await expect(page.locator('[data-store-feedback]')).toContainText(/补上了|已经满了|库房没有/);
	await crate.click();
	await expect(page.locator('[data-truck-chip]')).toBeVisible();
	await expect(canvas).toHaveAttribute('data-truck', '1');
	await page.screenshot({ path: 'screenshots/store-counter-1280.png' });
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(canvas).toHaveAttribute('data-truck', '1');
	await expect(page.locator('[data-truck-chip]')).toBeVisible();
	await page.screenshot({ path: 'screenshots/store-counter-390.png' });
});

test('default shift is 3:00 with real restock and shoppers, pause holds the clock', async ({
	page
}) => {
	test.setTimeout(60_000);
	await boot(page);
	await page.setViewportSize({ width: 390, height: 844 });
	const canvas = await openStore(page);
	await expect(canvas).toHaveAttribute('data-day-ticks', '1800');
	await expect(page.getByText('3:00').first()).toBeVisible();
	await expect(page.getByRole('button', { name: '从库房补货' })).toBeVisible();
	await page
		.getByRole('button', { name: /矿泉水/ })
		.first()
		.click();
	await page.getByRole('button', { name: '从库房补货' }).click();
	await expect(canvas).toHaveAttribute('data-shoppers', /[1-9]/, { timeout: 20_000 });
	const tick0 = Number(await canvas.getAttribute('data-tick'));
	await page.waitForTimeout(2200);
	const tick1 = Number(await canvas.getAttribute('data-tick'));
	expect(tick1).toBeGreaterThan(tick0 + 12);
	expect(tick1).toBeLessThan(tick0 + 40);
	await page.getByRole('button', { name: '暂停' }).click();
	await expect(canvas).toHaveAttribute('data-paused', '1');
	const paused = Number(await canvas.getAttribute('data-tick'));
	await page.waitForTimeout(1200);
	expect(Number(await canvas.getAttribute('data-tick'))).toBe(paused);
	await expect(page.getByText(/2:5\d/).first()).toBeVisible();
	await page.screenshot({ path: 'screenshots/store-shift-3min-390.png' });
	await page.locator('.overlay').getByRole('button', { name: '继续' }).click();
	await expect(canvas).toHaveAttribute('data-paused', '0');
});
