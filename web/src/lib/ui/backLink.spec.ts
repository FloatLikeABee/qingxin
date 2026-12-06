import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ENTRANCE_BACK_CLASS, ENTRANCE_BACK_LABEL, ENTRANCE_BACK_VISIBLE } from '../games/entrance';
import { BACK_LINK_CLASS, backLinkCopy } from './backLink';

const webRoot = fileURLToPath(new URL('../../..', import.meta.url));

function source(path: string): string {
	return readFileSync(join(webRoot, path), 'utf8');
}

function svelteFiles(dir: string): string[] {
	const found: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name === 'node_modules') continue;
			found.push(...svelteFiles(full));
		} else if (entry.name.endsWith('.svelte')) {
			found.push(full);
		}
	}
	return found;
}

/** Route chrome and in-play returns that used to be plain or underlined text links. */
const backControls: { file: string; href: string; label: string }[] = [
	{
		file: 'src/lib/finance/FinanceChrome.svelte',
		href: 'href="/modules"',
		label: '← 返回模块中心'
	},
	{ file: 'src/lib/study/StudyChrome.svelte', href: 'href="/modules"', label: '← 返回模块中心' },
	{
		file: 'src/lib/wellness/WellnessChrome.svelte',
		href: 'href="/modules"',
		label: '← 返回模块中心'
	},
	{ file: 'src/lib/pets/PetsChrome.svelte', href: 'href="/modules"', label: '← 返回模块中心' },
	{
		file: 'src/lib/retired/RetiredNotice.svelte',
		href: 'href="/modules"',
		label: '← 返回模块中心'
	},
	{ file: 'src/routes/elder/+page.svelte', href: 'href="/modules"', label: '← 返回模块中心' },
	{ file: 'src/routes/elder/guide/+page.svelte', href: 'href="/elder"', label: '← 返回首页' },
	{ file: 'src/routes/elder/anti-fraud/+page.svelte', href: 'href="/elder"', label: '← 返回首页' },
	{ file: 'src/routes/elder/contacts/+page.svelte', href: 'href="/elder"', label: '← 返回首页' },
	{ file: 'src/routes/elder/family/+page.svelte', href: 'href="/elder"', label: '← 返回首页' },
	{
		file: 'src/routes/modules/create/+page.svelte',
		href: 'href="/modules"',
		label: '← 返回模块中心'
	},
	{
		file: 'src/routes/modules/games/+page.svelte',
		href: 'href="/modules"',
		label: '← 返回模块中心'
	},
	{
		file: 'src/routes/modules/[slug]/+page.svelte',
		href: 'href="/modules"',
		label: '← 返回模块中心'
	},
	{
		file: 'src/routes/modules/mood/+page.svelte',
		href: 'href="/modules"',
		label: '← 返回模块中心'
	},
	{
		file: 'src/routes/modules/secrets/+page.svelte',
		href: 'href="/modules"',
		label: '← 返回模块中心'
	},
	{ file: 'src/routes/pets/[id]/+page.svelte', href: 'href="/pets"', label: '← 今日' },
	{
		file: 'src/routes/modules/games/[id]/+page.svelte',
		href: 'href={ENTRANCE_BACK_HREF}',
		label: 'label={ENTRANCE_BACK_LABEL}'
	},
	{
		file: 'src/lib/games/cargo/CargoPlay.svelte',
		href: 'href="/modules/games"',
		label: '← 返回目录'
	},
	{
		file: 'src/lib/games/clinic/ClinicPlay.svelte',
		href: 'href="/modules/games"',
		label: '← 返回目录'
	},
	{
		file: 'src/lib/games/cloud/CloudPlay.svelte',
		href: 'href="/modules/games"',
		label: '← 返回目录'
	},
	{
		file: 'src/lib/games/garden/GardenPlay.svelte',
		href: 'href="/modules/games"',
		label: '← 返回目录'
	},
	{
		file: 'src/lib/games/kitchen/KitchenPlay.svelte',
		href: 'href="/modules/games"',
		label: '← 返回目录'
	},
	{ file: 'src/lib/games/op/OpPlay.svelte', href: 'href="/modules/games"', label: '← 返回目录' },
	{
		file: 'src/lib/games/report/ReportPlay.svelte',
		href: 'href="/modules/games"',
		label: '← 返回目录'
	},
	{
		file: 'src/lib/games/shelf/ShelfPlay.svelte',
		href: 'href="/modules/games"',
		label: '← 返回目录'
	},
	{
		file: 'src/lib/games/shooter/ShooterPlay.svelte',
		href: 'href="/modules/games"',
		label: '← 返回目录'
	},
	{
		file: 'src/lib/games/store/StorePlay.svelte',
		href: 'href="/modules/games"',
		label: '← 返回目录'
	},
	{
		file: 'src/lib/games/tide/TidePlay.svelte',
		href: 'href="/modules/games"',
		label: '← 返回目录'
	},
	{
		file: 'src/lib/shangban/ShangbanPlay.svelte',
		href: 'href="/modules/games"',
		label: '← 返回目录'
	},
	{ file: 'src/lib/jimutai/JimutaiPlay.svelte', href: 'href="/modules"', label: '← 返回模块' }
];

describe('back link', () => {
	it('uses the same glassy classes as the game entrance', () => {
		expect(BACK_LINK_CLASS).toBe('qx-dock-glass qx-back');
		expect(BACK_LINK_CLASS).not.toContain('underline');
		expect(BACK_LINK_CLASS).not.toContain('qx-link');
		expect(ENTRANCE_BACK_CLASS).toBe(BACK_LINK_CLASS);
	});

	it('keeps the old accessible name and shows the words beside the chevron', () => {
		expect(backLinkCopy('← 返回模块中心')).toEqual({
			ariaLabel: '← 返回模块中心',
			visible: '返回模块中心'
		});
		expect(backLinkCopy('← 返回首页')).toEqual({
			ariaLabel: '← 返回首页',
			visible: '返回首页'
		});
		expect(backLinkCopy('← 今日')).toEqual({ ariaLabel: '← 今日', visible: '今日' });
		expect(backLinkCopy('← 返回模块')).toEqual({
			ariaLabel: '← 返回模块',
			visible: '返回模块'
		});
		expect(backLinkCopy(ENTRANCE_BACK_LABEL)).toEqual({
			ariaLabel: ENTRANCE_BACK_LABEL,
			visible: ENTRANCE_BACK_VISIBLE
		});
		expect(backLinkCopy('  ← 返回目录  ').visible).toBe('返回目录');
	});

	it('renders the shared pill, not an underlined text link', () => {
		const component = source('src/lib/components/BackLink.svelte');
		expect(component).toContain('BACK_LINK_CLASS');
		expect(component).toContain('backLinkCopy');
		expect(component).toContain('qx-back-mark');
		expect(component).toContain('data-qx-back');
		expect(component).toContain('aria-label={copy.ariaLabel}');
		expect(component).not.toContain('underline');
		expect(component).not.toContain('qx-link');
	});

	it('points module chrome and play returns at the shared control', () => {
		expect(backControls.length).toBeGreaterThanOrEqual(30);
		for (const control of backControls) {
			const text = source(control.file);
			expect(text, control.file).toContain('<BackLink');
			expect(text, control.file).toContain(control.href);
			expect(text, control.file).toContain(control.label);
		}
		const entrance = source('src/routes/modules/games/[id]/+page.svelte');
		expect(entrance).toContain('data-entrance-back');
		expect(source('src/routes/modules/games/+page.svelte')).toContain('class="mb-3"');
		for (const file of [
			'src/lib/games/cargo/CargoPlay.svelte',
			'src/lib/games/op/OpPlay.svelte',
			'src/lib/games/report/ReportPlay.svelte'
		]) {
			expect(source(file), file).toContain('data-hud="back"');
		}
	});

	it('leaves primary and in-page actions as buttons', () => {
		expect(source('src/lib/retired/RetiredNotice.svelte')).toContain(
			'<Button href="/modules">返回模块中心</Button>'
		);
		expect(source('src/routes/modules/[slug]/+page.svelte')).toContain(
			'<Button href="/modules">返回模块中心</Button>'
		);
		expect(source('src/lib/games/store/StorePlay.svelte')).toContain('>返回目录</Button>');
		expect(source('src/routes/pets/services/+page.svelte')).toContain('>返回宠物</Button>');
		expect(source('src/routes/elder/guide/+page.svelte')).toContain('返回列表');
		expect(source('src/routes/modules/create/+page.svelte')).toContain('去上班 →');
	});

	it('has no remaining plain-text back anchors', () => {
		const files = svelteFiles(join(webRoot, 'src'));
		expect(files.length).toBeGreaterThan(40);
		const raw = /<a\b[^>]*>\s*←/;
		const leftovers = files.filter((file) => raw.test(readFileSync(file, 'utf8')));
		expect(leftovers).toEqual([]);
	});
});
