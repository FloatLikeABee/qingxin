import { expect, test, type Page } from '@playwright/test';
import { GAMES } from '../src/lib/games/catalog';

const views = [
	{ name: '390', width: 390, height: 844 },
	{ name: '1280', width: 1280, height: 800 }
] as const;

const shots = new Set(['cargo-haul', 'home-kitchen', 'story-clinic']);

async function boot(page: Page, theme: 'light' | 'dark' | 'system' = 'light', elder = false) {
	await page.addInitScript(
		({ nextTheme, nextElder }) => {
			localStorage.setItem('qingxin.privacyConsent', 'accepted');
			localStorage.setItem('qingxin.theme', nextTheme);
			localStorage.setItem('qingxin.elderMode', nextElder ? '1' : '0');
		},
		{ nextTheme: theme, nextElder: elder }
	);
}

async function metrics(page: Page) {
	return page.evaluate(() => {
		const root = document.documentElement;
		const measure = (el: Element | null) =>
			el ? { scrollHeight: el.scrollHeight, clientHeight: el.clientHeight } : null;
		const back = document.querySelector('[data-entrance-back]');
		const cover = document.querySelector('.game-entrance-cover');
		const coverBox = cover?.getBoundingClientRect();
		return {
			scrollHeight: root.scrollHeight,
			clientHeight: root.clientHeight,
			scrollWidth: root.scrollWidth,
			clientWidth: root.clientWidth,
			about: measure(document.querySelector('[data-entrance-about]')),
			catalog: measure(document.querySelector('.games-catalog')),
			backClass: back?.className ?? '',
			backDecoration: back ? getComputedStyle(back).textDecorationLine : '',
			coverHeight: coverBox?.height ?? 0
		};
	});
}

function expectPageFits(
	box: { scrollHeight: number; clientHeight: number; scrollWidth: number; clientWidth: number },
	width: number
) {
	expect(box.scrollHeight, 'document grew past the viewport').toBeLessThanOrEqual(
		box.clientHeight + 1
	);
	expect(box.scrollWidth, 'document grew past the viewport width').toBeLessThanOrEqual(width + 1);
}

test.describe('game entrance', () => {
	test('catalog list scrolls inside the page, not the document', async ({ page }) => {
		await boot(page);
		for (const view of views) {
			await page.setViewportSize({ width: view.width, height: view.height });
			await page.goto('/modules/games', { waitUntil: 'networkidle' });
			await expect(page.getByRole('heading', { name: '轻心游戏' })).toBeVisible();
			const box = await metrics(page);
			expectPageFits(box, view.width);
			expect(box.catalog).not.toBeNull();
			expect(box.catalog!.scrollHeight).toBeGreaterThan(box.catalog!.clientHeight);
		}
	});

	for (const view of views) {
		for (const theme of ['light', 'dark'] as const) {
			test(`entrances fit ${view.name} ${theme}`, async ({ page }) => {
				await page.setViewportSize({ width: view.width, height: view.height });
				await boot(page, theme);
				for (const game of GAMES) {
					await page.goto(`/modules/games/${game.id}`, { waitUntil: 'networkidle' });
					await expect(page.getByRole('heading', { name: game.title, level: 1 })).toBeVisible();
					const back = page.getByRole('link', { name: '← 返回目录' });
					await expect(back).toBeVisible();
					await expect(back).toHaveAttribute('href', '/modules/games');
					await expect(back).toHaveClass(/qx-dock-glass/);
					await expect(back).toHaveClass(/qx-back/);
					await expect(back).not.toHaveClass(/underline/);
					const cta = page.getByRole('link', { name: game.playCta });
					await expect(cta).toBeVisible();
					const box = await metrics(page);
					expectPageFits(box, view.width);
					expect(box.backDecoration).not.toContain('underline');
					expect(box.about).not.toBeNull();
					expect(
						box.about!.scrollHeight,
						`${game.id} blurb needs an inner scrollbar`
					).toBeLessThanOrEqual(box.about!.clientHeight + 1);
					expect(box.coverHeight).toBeGreaterThan(view.width >= 768 ? 160 : 90);
					expect(box.coverHeight).toBeLessThan(view.width >= 768 ? 270 : 150);
					const ctaBox = await cta.boundingBox();
					expect(ctaBox).not.toBeNull();
					expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(view.height + 1);
					if (theme === 'dark') {
						await expect(page.locator('html')).toHaveClass(/dark/);
					}
					if (shots.has(game.id) && (theme === 'light' || game.id === 'cargo-haul')) {
						await page.screenshot({
							path: `screenshots/entrance-${game.id}-${view.name}-${theme}.png`
						});
					}
				}
			});
		}
	}

	test('entrances fit on a phone in elder mode', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await boot(page, 'light', true);
		for (const game of GAMES) {
			await page.goto(`/modules/games/${game.id}`, { waitUntil: 'networkidle' });
			await expect(page.locator('html')).toHaveClass(/elder/);
			await expect(page.getByRole('link', { name: '← 返回目录' })).toBeVisible();
			const box = await metrics(page);
			expectPageFits(box, 390);
			expect(box.about!.scrollHeight, game.id).toBeLessThanOrEqual(box.about!.clientHeight + 1);
		}
	});

	test('system dark still uses the glassy back control', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'dark' });
		await page.setViewportSize({ width: 1280, height: 800 });
		await boot(page, 'system');
		await page.goto('/modules/games/cargo-haul', { waitUntil: 'networkidle' });
		await expect(page.locator('html')).toHaveClass(/dark/);
		await expect(page.getByRole('link', { name: '← 返回目录' })).toHaveClass(/qx-back/);
		const box = await metrics(page);
		expectPageFits(box, 1280);
		expect(box.about!.scrollHeight).toBeLessThanOrEqual(box.about!.clientHeight + 1);
	});

	test('back control returns to the catalog', async ({ page }) => {
		await boot(page);
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/modules/games/cargo-haul', { waitUntil: 'networkidle' });
		await page.getByRole('link', { name: '← 返回目录' }).click();
		await expect(page).toHaveURL(/\/modules\/games\/?$/);
		await expect(page.getByRole('heading', { name: '轻心游戏' })).toBeVisible();
	});

	test('store, kitchen, and cargo play stay inside the viewport', async ({ page }) => {
		await boot(page, 'dark');
		await page.setViewportSize({ width: 1280, height: 800 });
		for (const id of ['convenient-store', 'home-kitchen', 'cargo-haul']) {
			await page.goto(`/modules/games/${id}/play`, { waitUntil: 'domcontentloaded' });
			await expect(page.locator('canvas').first()).toBeVisible();
			const box = await metrics(page);
			expectPageFits(box, 1280);
		}
	});
});
