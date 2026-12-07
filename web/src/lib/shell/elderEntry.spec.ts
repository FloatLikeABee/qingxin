import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const webRoot = fileURLToPath(new URL('../../..', import.meta.url));

function source(path: string): string {
	return readFileSync(join(webRoot, path), 'utf8');
}

describe('elder module entry', () => {
	it('redirects /modules/elder to the real assistant and skips the placeholder', () => {
		const redirect = source('src/routes/modules/elder/+page.ts');
		expect(redirect).toContain("redirect(302, '/elder')");

		const entries = source('src/routes/modules/[slug]/+page.ts');
		const excluded = entries.slice(entries.indexOf('!['), entries.indexOf('].includes'));
		expect(excluded).toContain("'elder'");
		expect(entries).toContain('export const prerender = false');

		const placeholder = source('src/routes/modules/[slug]/+page.svelte');
		expect(placeholder).not.toContain('打开老人助手');
		expect(placeholder).not.toContain("slug === 'elder'");
	});

	it('keeps the real assistant and its tools pointing at the right parents', () => {
		const home = source('src/routes/elder/+page.svelte');
		expect(home).toContain('<BackLink href="/modules" label="← 返回模块中心" />');
		expect(home).not.toContain('/modules/elder');

		for (const file of [
			'src/routes/elder/guide/+page.svelte',
			'src/routes/elder/anti-fraud/+page.svelte',
			'src/routes/elder/contacts/+page.svelte',
			'src/routes/elder/family/+page.svelte'
		]) {
			const page = source(file);
			expect(page).toContain('<BackLink href="/elder" label="← 返回首页" />');
			expect(page).not.toContain('/modules/elder');
		}
	});
});
