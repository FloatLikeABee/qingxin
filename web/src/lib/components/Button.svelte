<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { actionClass, isPageActionClass } from '#lib/ui/pageAction';

	type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

	let {
		variant = 'primary',
		href,
		class: className = '',
		children,
		...rest
	}: {
		variant?: Variant;
		href?: string;
		class?: string;
		children: Snippet;
	} & HTMLButtonAttributes = $props();

	const styles: Record<Variant, string> = {
		primary:
			'bg-[var(--qx-primary)] text-white shadow-[0_12px_30px_-16px_var(--qx-primary)] hover:brightness-105',
		secondary: 'qx-glass text-[var(--qx-text)] hover:brightness-110',
		ghost:
			'bg-transparent text-[var(--qx-text)] hover:bg-[color-mix(in_oklab,var(--qx-card)_40%,transparent)]',
		danger: 'bg-[var(--qx-danger)] text-white hover:brightness-110'
	};

	const extra = $derived(actionClass(className));
	const pageAction = $derived(isPageActionClass(extra));

	const classes = $derived(
		[
			'inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-6 text-base font-medium transition duration-200 ease-out',
			'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--qx-primary)]',
			'disabled:pointer-events-none disabled:opacity-45 motion-safe:active:scale-[0.98]',
			styles[variant],
			extra
		].join(' ')
	);
</script>

{#if href}
	<a {href} class={classes} data-qx-page-action={pageAction ? 'true' : undefined}>
		{@render children()}
	</a>
{:else}
	<button class={classes} data-qx-page-action={pageAction ? 'true' : undefined} {...rest}>
		{@render children()}
	</button>
{/if}
