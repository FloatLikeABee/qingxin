<script lang="ts">
	import Button from '#lib/components/Button.svelte';
	import Tag from '#lib/components/Tag.svelte';
	import GameCover from '#lib/games/GameCover.svelte';
	import { playHref } from '#lib/games/catalog';
	import {
		ENTRANCE_BACK_CLASS,
		ENTRANCE_BACK_HREF,
		ENTRANCE_BACK_LABEL,
		ENTRANCE_BACK_VISIBLE
	} from '#lib/games/entrance';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const playable = $derived(data.game.status === 'playable');
</script>

<svelte:head>
	<title>轻心 · {data.game.title}</title>
</svelte:head>

<section class="game-entrance" data-game-entrance={data.game.id}>
	<a
		href={ENTRANCE_BACK_HREF}
		class={ENTRANCE_BACK_CLASS}
		data-entrance-back
		aria-label={ENTRANCE_BACK_LABEL}
	>
		<span class="qx-back-mark" aria-hidden="true"></span>
		{ENTRANCE_BACK_VISIBLE}
	</a>

	<div class="game-entrance-cover">
		<GameCover cover={data.game.cover} title={data.game.title} class="h-full w-full" />
	</div>

	<div class="entrance-heading">
		<h1>{data.game.title}</h1>
		{#if data.game.englishTitle}
			<p class="entrance-en">{data.game.englishTitle}</p>
		{/if}
		<div class="entrance-tags">
			<Tag>{data.game.category}</Tag>
			{#each data.game.tags as tag (tag)}
				<Tag>{tag}</Tag>
			{/each}
			{#if !playable}
				<Tag>即将到来</Tag>
			{/if}
		</div>
	</div>

	<h2>关于这款游戏</h2>
	<p class="entrance-about" data-entrance-about>{data.game.about}</p>

	<div class="entrance-cta">
		{#if playable}
			<Button href={playHref(data.game)}>{data.game.playCta}</Button>
		{:else}
			<Button disabled>即将到来</Button>
		{/if}
	</div>
</section>

<style>
	.game-entrance {
		display: flex;
		flex: 1 1 auto;
		flex-direction: column;
		gap: 0.55rem;
		width: 100%;
		max-width: 64rem;
		min-height: 0;
		margin-inline: auto;
		overflow: hidden;
	}

	.game-entrance-cover {
		flex: 0 0 auto;
		height: min(18dvh, 132px);
		min-height: 96px;
		overflow: hidden;
		border-radius: 1.25rem;
		box-shadow:
			0 16px 36px -28px rgb(8 12 20 / 0.55),
			inset 0 0 0 1px var(--qx-line);
	}

	.entrance-heading {
		flex: 0 0 auto;
	}

	.entrance-heading h1 {
		margin: 0;
		font-family: Outfit, sans-serif;
		font-size: 1.65rem;
		font-weight: 600;
		letter-spacing: -0.03em;
		line-height: 1.15;
	}

	.entrance-en {
		margin: 0.1rem 0 0;
		color: var(--qx-muted);
		font-size: 0.92rem;
		line-height: 1.3;
	}

	.entrance-tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		margin-top: 0.4rem;
	}

	h2 {
		flex: 0 0 auto;
		margin: 0.15rem 0 0;
		font-size: 0.95rem;
		font-weight: 600;
		line-height: 1.3;
	}

	.entrance-about {
		flex: 0 1 auto;
		min-height: 0;
		max-width: 42rem;
		margin: 0;
		overflow: auto;
		overscroll-behavior: contain;
		color: var(--qx-muted);
		font-size: 0.92rem;
		line-height: 1.45;
	}

	.entrance-cta {
		flex: 0 0 auto;
		padding-top: 0.15rem;
	}

	@media (min-width: 768px) {
		.game-entrance {
			gap: 0.7rem;
		}

		.game-entrance-cover {
			height: min(32dvh, 252px);
			min-height: 168px;
		}

		.entrance-heading h1 {
			font-size: 2rem;
		}

		.entrance-about {
			font-size: 1rem;
			line-height: 1.5;
		}
	}

	@media (max-height: 720px) {
		.game-entrance-cover {
			height: min(16dvh, 112px);
			min-height: 84px;
		}
	}
</style>
