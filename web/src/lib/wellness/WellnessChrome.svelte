<script lang="ts">
	import type { Snippet } from 'svelte';
	import BackLink from '#lib/components/BackLink.svelte';

	let { children }: { children: Snippet } = $props();

	const links = [
		{ href: '/wellness', label: '今日' },
		{ href: '/wellness/record', label: '记录' },
		{ href: '/wellness/stats', label: '统计' },
		{ href: '/wellness/reports', label: '报告' },
		{ href: '/wellness/plans', label: '计划' }
	];
</script>

<section
	class="qx-wellness mx-auto max-w-5xl min-w-0 space-y-5 text-[length:var(--qx-font-size,1rem)] text-[var(--qx-text)]"
>
	<BackLink href="/modules" label="← 返回模块中心" />
	<nav class="flex flex-wrap gap-2">
		{#each links as link (link.href)}
			<a
				href={link.href}
				class="qx-chip inline-flex min-h-11 items-center rounded-2xl px-4 text-base"
			>
				{link.label}
			</a>
		{/each}
	</nav>
	{@render children()}
</section>
