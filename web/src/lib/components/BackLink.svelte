<script lang="ts">
	import type { HTMLAnchorAttributes } from 'svelte/elements';
	import { BACK_LINK_CLASS, backLinkCopy } from '#lib/ui/backLink';

	let {
		href,
		label,
		class: className = '',
		...rest
	}: {
		href: string;
		/** Full label. A leading ← is kept for the accessible name and drawn as the chevron. */
		label: string;
		class?: string;
	} & Omit<HTMLAnchorAttributes, 'href' | 'class' | 'aria-label'> = $props();

	const copy = $derived(backLinkCopy(label));
	const classes = $derived([BACK_LINK_CLASS, className].filter(Boolean).join(' '));
</script>

<a {...rest} {href} class={classes} aria-label={copy.ariaLabel} data-qx-back>
	<span class="qx-back-mark" aria-hidden="true"></span>
	{copy.visible}
</a>
