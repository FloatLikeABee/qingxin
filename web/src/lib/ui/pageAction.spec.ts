import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { actionClass, PAGE_ACTION_CLASS } from './pageAction';

const webRoot = fileURLToPath(new URL('../../..', import.meta.url));

function source(path: string): string {
	return readFileSync(join(webRoot, path), 'utf8');
}

function svelteFiles(dir: string): string[] {
	const found: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name === 'node_modules' || entry.name === '.svelte-kit') continue;
			found.push(...svelteFiles(full));
		} else if (entry.name.endsWith('.svelte')) {
			found.push(full);
		}
	}
	return found;
}

/** Pages whose primary action used to be a full-bleed bar. */
const pageActionFiles = [
	'src/routes/finance/+page.svelte',
	'src/routes/finance/add/+page.svelte',
	'src/routes/finance/challenges/+page.svelte',
	'src/routes/finance/settings/+page.svelte',
	'src/routes/settings/+page.svelte',
	'src/routes/login/+page.svelte',
	'src/routes/register/+page.svelte',
	'src/routes/offline/+page.svelte',
	'src/routes/kit/+page.svelte',
	'src/routes/modules/mood/+page.svelte',
	'src/routes/study/+page.svelte',
	'src/routes/study/cards/+page.svelte',
	'src/routes/study/checkin/+page.svelte',
	'src/routes/study/notes/+page.svelte',
	'src/routes/study/skills/+page.svelte',
	'src/routes/wellness/+page.svelte',
	'src/routes/wellness/plans/+page.svelte',
	'src/routes/wellness/record/+page.svelte',
	'src/routes/wellness/reports/+page.svelte',
	'src/routes/elder/+page.svelte',
	'src/routes/elder/anti-fraud/+page.svelte',
	'src/routes/elder/family/+page.svelte'
];

const FULL_BLEED_TOKEN = /(?:^|[\s"'`{])(?:!)?w-(?:full|screen|dvw|svw|lvw)(?:!)?(?:[\s"'`}|]|$)/;

describe('page actions', () => {
	it('drops full-bleed width and keeps spacing and scale classes', () => {
		expect(PAGE_ACTION_CLASS).toBe('qx-page-action');
		expect(actionClass('mt-4 w-full')).toBe('qx-page-action mt-4');
		expect(actionClass('w-screen')).toBe('qx-page-action');
		expect(actionClass('min-h-14 w-full text-lg')).toBe('qx-page-action min-h-14 text-lg');
		expect(actionClass('w-full!')).toBe('qx-page-action');
		expect(actionClass('qx-page-action mt-4')).toBe('qx-page-action mt-4');
		expect(actionClass('mt-4 qx-page-action w-full')).toBe('mt-4 qx-page-action');
		expect(actionClass('px-4')).toBe('px-4');
		expect(actionClass('min-h-11 w-11 px-0')).toBe('min-h-11 w-11 px-0');
	});

	it('rejects a full-bleed width on any Button tag', () => {
		const offenders: string[] = [];
		for (const file of svelteFiles(join(webRoot, 'src'))) {
			const tags = readFileSync(file, 'utf8').match(/<Button\b[\s\S]*?>/g) ?? [];
			for (const tag of tags) {
				if (FULL_BLEED_TOKEN.test(tag)) offenders.push(`${file}\n${tag}`);
			}
		}
		expect(offenders).toEqual([]);
	});

	it('keeps the compact action class on every former full-bleed page', () => {
		for (const file of pageActionFiles) {
			expect(source(file), file).toContain('qx-page-action');
		}
		const css = source('src/routes/layout.css');
		expect(css).toContain('a.qx-page-action');
		expect(css).toContain('width: fit-content');
		expect(css).toContain('max-width: 100%');
	});

	it('puts the finance overview cards on one equal-height grid', () => {
		const page = source('src/routes/finance/+page.svelte');
		expect(page).toContain('data-qx-equal-cards');
		expect(page).toContain('class="qx-equal-card"');
		expect(page).toContain('href="/finance/add"');
		expect(page).toContain('>记一笔</Button>');
		expect(page).not.toContain('span="hero"');
		expect(page).not.toContain('w-full');
		const css = source('src/routes/layout.css');
		expect(css).toContain('.qx-equal-cards');
		expect(css).toMatch(/\.qx-equal-cards > \.qx-equal-card \{[^}]*height: 100%;/);
	});
});
