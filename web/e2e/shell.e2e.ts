import { expect, test, type Page } from '@playwright/test';

async function boot(page: Page) {
	await page.addInitScript(() => {
		localStorage.setItem('qingxin.privacyConsent', 'accepted');
		localStorage.setItem(
			'qingxin.session',
			JSON.stringify({
				userId: 'user-demo',
				displayName: '轻心同学',
				email: 'demo@qingxin.app',
				token: 'mock-token-demo'
			})
		);
	});
}

test('settings hides login/register while logged in', async ({ page }) => {
	await boot(page);
	await page.goto('/settings');
	await expect(page.getByRole('heading', { name: '我的' })).toBeVisible();
	await expect(page.getByText('已登录：轻心同学')).toBeVisible();
	await expect(page.getByText('退出登录')).toBeVisible();
	await expect(page.getByRole('link', { name: '登录 / 注册' })).toHaveCount(0);
});

test('logged-out settings still offers login', async ({ page }) => {
	await page.addInitScript(() => {
		localStorage.setItem('qingxin.privacyConsent', 'accepted');
	});
	await page.goto('/settings');
	await expect(page.getByRole('link', { name: '登录 / 注册' })).toBeVisible();
});

test('elder tile and /modules/elder open the assistant, then return to the board', async ({
	page
}) => {
	await boot(page);
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/modules');
	await page.locator('[data-board-tile="elder"]').click();
	await expect(page).toHaveURL(/\/elder\/?$/);
	await expect(page.getByRole('heading', { name: '今天先做这几件' })).toBeVisible();
	await expect(page.getByText('模块还在打磨')).toHaveCount(0);
	await expect(page.getByText('即将接入')).toHaveCount(0);
	const back = page.getByRole('link', { name: '返回模块中心' });
	await expect(back).toBeVisible();
	await expect(back).toHaveAttribute('href', '/modules');
	await back.click();
	await expect(page).toHaveURL(/\/modules\/?$/);
	await expect(page.getByRole('heading', { name: '模块中心' })).toBeVisible();
	await expect(page.getByText('模块还在打磨')).toHaveCount(0);

	await page.goBack();
	await expect(page).toHaveURL(/\/elder\/?$/);
	await page.goBack();
	await expect(page).toHaveURL(/\/modules\/?$/);
	await expect(page.getByText('模块还在打磨')).toHaveCount(0);

	await page.goto('/modules/elder');
	await expect(page).toHaveURL(/\/elder\/?$/);
	await expect(page.getByRole('heading', { name: '今天先做这几件' })).toBeVisible();
	await expect(page.getByText('模块还在打磨')).toHaveCount(0);

	await page.goto('/');
	await page.locator('[data-board-tile="elder"]').click();
	await expect(page).toHaveURL(/\/elder\/?$/);
	await expect(page.getByText('即将接入')).toHaveCount(0);

	const tools = [
		['/elder/guide', '办事指引'],
		['/elder/anti-fraud', '防诈卫士'],
		['/elder/contacts', '电话簿'],
		['/elder/family', '家人远程设置']
	] as const;
	for (const [path, heading] of tools) {
		await page.goto(path);
		await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
		const parent = page.getByRole('link', { name: '返回首页' });
		await expect(parent).toHaveAttribute('href', '/elder');
		await parent.click();
		await expect(page).toHaveURL(/\/elder\/?$/);
		await expect(page.getByText('模块还在打磨')).toHaveCount(0);
	}

	for (const width of [390, 1280]) {
		await page.setViewportSize({ width, height: width === 390 ? 844 : 800 });
		await page.goto('/modules/elder');
		await expect(page).toHaveURL(/\/elder\/?$/);
		await expect(page.getByRole('link', { name: '返回模块中心' })).toBeVisible();
		const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(scrollWidth).toBeLessThanOrEqual(width + 2);
	}
});

test('finance has top bar, title, and hub link', async ({ page }) => {
	await boot(page);
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/finance');
	await expect(page.locator('aside')).toHaveCount(0);
	await expect(page.locator('[data-qx-topbar]')).toBeVisible();
	await expect(page.getByRole('heading', { name: '财务' })).toBeVisible();
	await expect(page.getByRole('link', { name: '返回模块中心' })).toBeVisible();
});

test('wellness has health title and hub link', async ({ page }) => {
	await boot(page);
	await page.goto('/wellness');
	await expect(page.getByRole('heading', { name: '健康' })).toBeVisible();
	await expect(page.getByRole('link', { name: '返回模块中心' })).toBeVisible();
});

test('pets and study link back to the hub', async ({ page }) => {
	await boot(page);
	await page.goto('/pets');
	await expect(page.getByRole('link', { name: '返回模块中心' })).toBeVisible();
	await page.goto('/study');
	await expect(page.getByText('学习打卡已经从轻心主入口撤下')).toBeVisible();
	await expect(page.getByRole('link', { name: '返回模块中心' }).first()).toBeVisible();
});
