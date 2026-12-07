<script lang="ts">
	import type { Snippet } from 'svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import { financeStyleVars } from './colours';

	let { children }: { children: Snippet } = $props();

	const links = [
		{ href: '/finance', label: '概览' },
		{ href: '/finance/add', label: '记账' },
		{ href: '/finance/report', label: '报表' },
		{ href: '/finance/settings', label: '设置' },
		{ href: '/finance/challenges', label: '挑战' }
	];
</script>

<section
	class="qx-finance mx-auto max-w-5xl min-w-0 space-y-5 text-[length:var(--qx-font-size,1rem)] text-[var(--qx-text)]"
	style={financeStyleVars()}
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

<style>
	.qx-finance {
		--qx-expense: #dc2626;
		--qx-income: #16a34a;
	}

	@media (max-width: 700px) {
		.qx-finance > :global(:not(:last-child)) {
			margin-block-end: 0.75rem;
		}

		.qx-finance > :global(:not(:first-child)) {
			margin-block-start: 0;
		}
	}

	:global(.dark) .qx-finance {
		--qx-expense: #fb7185;
		--qx-income: #34d399;
	}
</style>
