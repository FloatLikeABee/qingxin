import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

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

/** Exact Open label sitting inside a surface that already has its own title. */
const OPEN_LABEL = />\s*(?:打开信箱|打开|Open)\s*</;

function controlBlocks(text: string, tag: 'a' | 'button'): string[] {
	return text.match(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?</${tag}>`, 'g')) ?? [];
}

function redundantOpenControls(text: string): string[] {
	const hits: string[] = [];
	for (const tag of ['a', 'button'] as const) {
		for (const block of controlBlocks(text, tag)) {
			const hasOwnContent = /<h[1-6]\b/.test(block) || /<p\b/.test(block);
			if (hasOwnContent && OPEN_LABEL.test(block)) {
				hits.push(block.replace(/\s+/g, ' ').slice(0, 160));
			}
		}
	}
	return hits;
}

describe('redundant Open controls', () => {
	it('does not print 打开 on a card, tile, or row that is already the link', () => {
		const files = svelteFiles(join(webRoot, 'src'));
		expect(files.length).toBeGreaterThan(40);
		const leftovers = files.flatMap((file) =>
			redundantOpenControls(readFileSync(file, 'utf8')).map((hit) => `${file}: ${hit}`)
		);
		expect(leftovers).toEqual([]);
	});

	it('keeps module tiles as links with a trailing chevron', () => {
		const board = source('src/lib/shell/ModuleBoard.svelte');
		expect(board).toContain('href="/modules/{item.slug}"');
		expect(board).toContain('data-board-tile={item.slug}');
		expect(board).toContain('<h2 class="mt-5 text-lg font-semibold">{item.name}</h2>');
		expect(board).toContain('{item.summary}');
		expect(board).toContain('name="chevron"');
		expect(board).not.toContain('LINK_CLASS');
		expect(board).not.toMatch(OPEN_LABEL);
	});

	it('keeps the home secrets tile as a link without 打开信箱', () => {
		const home = source('src/routes/+page.svelte');
		expect(home).toContain('href="/modules/secrets"');
		expect(home).toContain('把不想公开的话写成信。信箱回信，贴在木板上。');
		expect(home).toContain('name="chevron"');
		expect(home).not.toContain('打开信箱');
		expect(home).not.toContain('LINK_CLASS');
	});

	it('leaves Open controls that are the only way to open something', () => {
		expect(source('src/routes/+page.svelte')).toContain('>打开模块中心</Button>');
		expect(source('src/routes/kit/+page.svelte')).toContain('打开模块中心');
		expect(source('src/routes/modules/[slug]/+page.svelte')).not.toContain('打开老人助手');
		expect(source('src/routes/modules/elder/+page.ts')).toContain("redirect(302, '/elder')");
		expect(source('src/routes/modules/[slug]/+page.svelte')).toContain('>打开宠物</Button>');
		expect(source('src/routes/pets/+page.svelte')).toContain('>打开档案</Button>');
		expect(source('src/lib/games/catalog.ts')).toContain("playCta: '打开年报'");
		expect(source('src/lib/shangban/ShangbanPlay.svelte')).toContain('打开操作');
	});
});
