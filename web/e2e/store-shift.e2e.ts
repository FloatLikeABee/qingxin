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

test('dark shift-end card stays readable and the primary action is the next day', async ({
	page
}) => {
	test.setTimeout(60_000);
	await page.addInitScript(() => {
		localStorage.setItem('qingxin.privacyConsent', 'accepted');
		localStorage.setItem('qingxin.theme', 'dark');
		localStorage.setItem(
			'qingxin.games.convenient-store',
			JSON.stringify({
				schema: 2,
				bestRevenue: 575,
				bestSatisfaction: 0.96,
				shift: {
					cash: 571,
					tick: 1800,
					paused: false,
					over: true,
					storage: {
						water: 4,
						bread: 2,
						milk: 1,
						snacks: 3,
						bento: 1,
						noodles: 0,
						soda: 2,
						coffee: 1,
						icecream: 0,
						chocolate: 1
					},
					shelves: [],
					orders: [],
					stats: { revenue: 575, soldUnits: 40, customersHappy: 12, customersUnhappy: 11 },
					truckLeft: 0
				}
			})
		);
	});
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/modules/games/convenient-store/play', { waitUntil: 'networkidle' });
	const card = page.locator('.overlay article');
	await expect(card.getByRole('heading', { name: '班次结束' })).toBeVisible();
	await expect(card.getByRole('button', { name: '第二天' })).toBeVisible();
	await expect(card.getByRole('link', { name: '返回目录' })).toBeVisible();
	await expect(card.getByRole('button', { name: '重新开始' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: '重新开始' })).toBeVisible();
	const contrast = await page.evaluate(() => {
		const label = document.querySelector('.overlay dt');
		const cardEl = document.querySelector('.overlay article');
		if (!label || !cardEl) return 0;
		const parse = (value: string) => {
			const m = value.match(/[\d.]+/g)?.map(Number) ?? [];
			return { r: m[0] ?? 0, g: m[1] ?? 0, b: m[2] ?? 0, a: m[3] ?? 1 };
		};
		const lin = (c: number) => {
			const s = c / 255;
			return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
		};
		const lum = (rgb: { r: number; g: number; b: number }) =>
			0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
		const over = (fg: { r: number; g: number; b: number; a: number }, bg: { r: number; g: number; b: number }) => ({
			r: fg.r * fg.a + bg.r * (1 - fg.a),
			g: fg.g * fg.a + bg.g * (1 - fg.a),
			b: fg.b * fg.a + bg.b * (1 - fg.a)
		});
		const ink = parse(getComputedStyle(label).color);
		const wash = parse(getComputedStyle(cardEl).backgroundColor);
		const shop = { r: 18, g: 28, b: 48 };
		const paper = over(wash, shop);
		const hi = Math.max(lum(ink), lum(paper));
		const lo = Math.min(lum(ink), lum(paper));
		return (hi + 0.05) / (lo + 0.05);
	});
	expect(contrast).toBeGreaterThanOrEqual(4.5);
	await page.screenshot({ path: 'screenshots/store-shift-end-1280-dark.png' });
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(card.getByRole('button', { name: '第二天' })).toBeVisible();
	await page.screenshot({ path: 'screenshots/store-shift-end-390-dark.png' });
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
