<script lang="ts">
	import CookPlay from '#lib/games/cook/CookPlay.svelte';
	import GardenPlay from '#lib/games/garden/GardenPlay.svelte';
	import ShelfPlay from '#lib/games/shelf/ShelfPlay.svelte';
	import ShooterPlay from '#lib/games/shooter/ShooterPlay.svelte';
	import StorePlay from '#lib/games/store/StorePlay.svelte';
	import WalkPlay from '#lib/games/walk/WalkPlay.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#if data.game.id === 'window-garden'}
	<GardenPlay title={data.game.title} />
{:else if data.game.id === 'sky-sortie'}
	<ShooterPlay title={data.game.title} />
{:else if data.game.id === 'home-cooking'}
	<CookPlay title={data.game.title} />
{:else if data.game.id === 'cloud-walk'}
	<WalkPlay title={data.game.title} />
{:else if data.game.id === 'memory-shelf'}
	<ShelfPlay title={data.game.title} />
{:else}
	<StorePlay title={data.game.title} />
{/if}
