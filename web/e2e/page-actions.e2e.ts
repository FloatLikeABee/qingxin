import { expect, test, type Locator, type Page } from '@playwright/test';

const views = [
	{ name: '1280', width: 1280, height: 800 },
	{ name: '390', width: 390, height: 844 }
] as const;

const themes = ['light', 'dark'] as const;

async function boot(page: Page, theme: (typeof themes)[number]) {
	await page.addInitScript((nextTheme) => {
		localStorage.setItem('qingxin.privacyConsent', 'accepted');
		localStorage.setItem('qingxin.theme', nextTheme);
		localStorage.setItem(
			'qingxin.session',
			JSON.stringify({
				userId: 'user-demo',
				displayName: '轻心同学',
				email: 'demo@qingxin.app',
				token: 'mock-token-demo'
			})
		);
	}, theme);
}

async function openReady(page: Page, path: string) {
	await page.goto(path, { waitUntil: 'networkidle' });
	await page.evaluate(async () => {
		await document.fonts.ready;
	});
}

async function expectNoHorizontalOverflow(page: Page) {
	const box = await page.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		clientWidth: document.documentElement.clientWidth
	}));
	expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth + 1);
}

async function expectCompact(control: Locator) {
	await expect(control).toBeVisible();
	await expect(control).toHaveAttribute('data-qx-page-action', 'true');
	const metrics = await control.evaluate((el) => {
		const rect = el.getBoundingClientRect();
		const parent = el.parentElement?.getBoundingClientRect().width ?? rect.width;
		const main = document.querySelector('#qx-main')?.getBoundingClientRect().width ?? parent;
		const style = getComputedStyle(el);
		return {
			width: rect.width,
			parent,
			main,
			fit: style.width,
			radius: style.borderTopLeftRadius
		};
	});
	expect(metrics.width).toBeGreaterThan(48);
	expect(metrics.width).toBeLessThan(metrics.parent - 24);
	expect(metrics.width).toBeLessThan(metrics.main * 0.72);
	expect(Number.parseFloat(metrics.radius)).toBeGreaterThan(16);
}

for (const theme of themes) {
	for (const view of views) {
		test(`finance overview cards and record action ${view.name} ${theme}`, async ({ page }) => {
			await page.setViewportSize({ width: view.width, height: view.height });
			await boot(page, theme);
			await openReady(page, '/finance');
			await expect(page.getByRole('heading', { name: '财务' })).toBeVisible();
			await expect(page.getByRole('heading', { name: '预算进度' })).toBeVisible();
			await expect(page.getByRole('heading', { name: '最近 5 笔' })).toBeVisible();

			const cards = page.locator('[data-qx-equal-cards] > *');
			await expect(cards).toHaveCount(2);
			const boxes = await cards.evaluateAll((els) =>
				els.map((el) => {
					const rect = el.getBoundingClientRect();
					return {
						top: rect.top,
						bottom: rect.bottom,
						height: rect.height,
						width: rect.width
					};
				})
			);
			expect(boxes[0].height).toBeGreaterThan(80);
			expect(boxes[1].height).toBeGreaterThan(80);
			if (view.width >= 800) {
				expect(Math.abs(boxes[0].height - boxes[1].height)).toBeLessThanOrEqual(1);
				expect(Math.abs(boxes[0].top - boxes[1].top)).toBeLessThanOrEqual(1);
				expect(boxes[0].width).toBeGreaterThan(200);
				expect(Math.abs(boxes[0].width - boxes[1].width)).toBeLessThanOrEqual(1);
			} else {
				expect(boxes[1].top).toBeGreaterThanOrEqual(boxes[0].bottom - 1);
			}
			expect(boxes[0].top + boxes[0].height).toBeLessThanOrEqual(view.height - 8);
			expect(boxes[1].top + boxes[1].height).toBeLessThanOrEqual(view.height - 8);

			const record = page.getByRole('link', { name: '记一笔' });
			await expect(record).toHaveAttribute('href', '/finance/add');
			await expectCompact(record);
			await expectNoHorizontalOverflow(page);

			const fit = await page.evaluate(() => ({
				scrollHeight: document.documentElement.scrollHeight,
				clientHeight: document.documentElement.clientHeight
			}));
			expect(fit.scrollHeight).toBeLessThanOrEqual(fit.clientHeight + 1);
		});
	}
}

const actions: { path: string; name: string; role: 'link' | 'button'; open?: string }[] = [
	{ path: '/finance/add', name: '下一步：选分类', role: 'button' },
	{ path: '/finance/settings', name: '保存预算', role: 'button' },
	{ path: '/finance/challenges', name: '开始挑战', role: 'button' },
	{ path: '/login', name: '登录', role: 'button' },
	{ path: '/register', name: '注册', role: 'button' },
	{ path: '/settings', name: '下载 JSON', role: 'button', open: '导出我的数据' },
	{ path: '/wellness', name: '+1 杯（250 ml）', role: 'button' },
	{ path: '/wellness', name: '去记录', role: 'link' },
	{ path: '/wellness/record', name: '保存睡眠', role: 'button' },
	{ path: '/wellness/reports', name: '保存指标', role: 'button' },
	{ path: '/modules/mood', name: '记下这一刻', role: 'button' },
	{ path: '/elder/anti-fraud', name: '查询', role: 'button' },
	{ path: '/elder/family', name: '保存提醒', role: 'button' },
	{ path: '/offline', name: '回到首页', role: 'link' }
];

for (const action of actions) {
	test(`${action.path} ${action.name} stays label-sized`, async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await boot(page, 'dark');
		await openReady(page, action.path);
		if (action.open) {
			await page.getByRole('button', { name: action.open }).click();
		}
		const control = page.getByRole(action.role, { name: action.name, exact: true });
		await expectCompact(control);
		await expectNoHorizontalOverflow(page);
	});
}

test('kit drawer completion control is label-sized', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await boot(page, 'light');
	await openReady(page, '/kit');
	await page.getByRole('button', { name: '底部抽屉' }).click();
	const done = page.getByRole('button', { name: '完成', exact: true });
	await expectCompact(done);
	await expectNoHorizontalOverflow(page);
});
