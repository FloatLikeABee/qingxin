<script lang="ts">
	import { onMount } from 'svelte';
	import { LINK_CLASS } from '#lib/ui/affordance';
	import { plantById } from '../garden/plants';
	import { blit, BUFFER_H, BUFFER_W, createBuffer, fillRect, fitPixelCanvas, INK } from '../pixel/stage';
	import { chooseSeal, createRound, SEALS, type SealId } from './sim';

	let { title }: { title: string } = $props();
	let round = $state(createRound(2));
	let hidden = $state(false);
	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let stageEl = $state<HTMLDivElement | null>(null);

	const ink: Record<string, number> = {
		tomato: INK.tomato,
		cucumber: INK.cucumber,
		eggplant: INK.eggplant,
		chili: INK.chili,
		carrot: INK.carrot,
		radish: INK.radish,
		cabbage: INK.cabbage,
		lettuce: INK.leaf,
		spinach: INK.leafDark,
		scallion: INK.leaf
	};

	function paint() {
		const canvas = canvasEl;
		const stage = stageEl;
		const ctx = canvas?.getContext('2d');
		if (!canvas || !stage || !ctx) return;
		fitPixelCanvas(canvas, stage.clientWidth, stage.clientHeight);
		const buf = createBuffer();
		buf.fill(INK.sill);
		fillRect(buf, BUFFER_W, BUFFER_H, 16, 28, 160, 8, INK.soil);
		fillRect(buf, BUFFER_W, BUFFER_H, 16, 70, 160, 8, INK.soil);
		SEALS.forEach((id, index) => {
			const show = !hidden || id !== round.gap || round.placed === id;
			if (!show) return;
			const x = 22 + (index % 5) * 30;
			const y = index < 5 ? 36 : 78;
			fillRect(buf, BUFFER_W, BUFFER_H, x, y, 8, 8, ink[id] ?? INK.leaf);
		});
		blit(ctx, buf, BUFFER_W, BUFFER_H);
		canvas.dataset.ready = '1';
	}

	function pick(id: SealId) {
		chooseSeal(round, id);
		paint();
	}

	onMount(() => {
		paint();
		const timer = setTimeout(() => {
			hidden = true;
			paint();
		}, 900);
		const stage = stageEl;
		const observer = new ResizeObserver(() => paint());
		if (stage) observer.observe(stage);
		return () => {
			clearTimeout(timer);
			observer.disconnect();
		};
	});
</script>

<svelte:head><title>轻心 · {title}</title></svelte:head>
<div class="toy">
	<header class="top qx-glass">
		<a href="/modules/games" class={LINK_CLASS}>← 返回目录</a>
		<h1 class="sr-only">{title}</h1>
	</header>
	<div class="stage" bind:this={stageEl} data-play="shelf">
		<canvas bind:this={canvasEl} class="qx-pixel" aria-label="记忆货架"></canvas>
	</div>
	<section class="dock qx-glass">
		<p>{round.notice}</p>
		<div class="row">
			{#each SEALS as id (id)}
				<button type="button" class="seal" aria-label={plantById(id)?.name} onclick={() => pick(id)}>
					<span class="mark"></span>
					{plantById(id)?.name}
				</button>
			{/each}
		</div>
	</section>
</div>

<style>
	.toy { display: flex; flex-direction: column; height: 100dvh; background: var(--qx-bg); }
	.top { margin: 0.4rem 0.65rem 0; padding: 0.5rem 0.7rem; border-radius: 1.15rem; }
	.stage { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; }
	.dock { margin: 0.35rem 0.65rem 0.5rem; padding: 0.8rem; border-radius: 1.3rem; }
	.row { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.55rem; }
	.seal { min-width: 44px; min-height: 44px; border-radius: 0.8rem; padding: 0.35rem 0.6rem; background: color-mix(in oklab, var(--qx-surface) 80%, transparent); }
	.mark { display: inline-block; width: 8px; height: 8px; margin-right: 0.35rem; background: var(--qx-primary); image-rendering: pixelated; }
</style>
