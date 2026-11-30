<script lang="ts">
	import { onMount } from 'svelte';
	import Button from '#lib/components/Button.svelte';
	import { LINK_CLASS } from '#lib/ui/affordance';
	import { plantById, VEG_IDS } from '../garden/plants';
	import { blit, BUFFER_H, BUFFER_W, createBuffer, fillRect, fitPixelCanvas, INK } from '../pixel/stage';
	import { cookStep, createCook, type CookAction } from './sim';

	let { title }: { title: string } = $props();
	let cook = $state(createCook());
	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let stageEl = $state<HTMLDivElement | null>(null);

	function paint() {
		const canvas = canvasEl;
		const stage = stageEl;
		const ctx = canvas?.getContext('2d');
		if (!canvas || !stage || !ctx) return;
		fitPixelCanvas(canvas, stage.clientWidth, stage.clientHeight);
		const buf = createBuffer();
		buf.fill(INK.sill);
		fillRect(buf, BUFFER_W, BUFFER_H, 70, 40, 52, 36, INK.soil);
		fillRect(buf, BUFFER_W, BUFFER_H, 78, 28, 36, 16, INK.rim);
		const fruit = cook.done ? INK.tomato : INK.leaf;
		fillRect(buf, BUFFER_W, BUFFER_H, 86, 48, 20, 12, fruit);
		blit(ctx, buf, BUFFER_W, BUFFER_H);
		canvas.dataset.ready = '1';
	}

	function act(action: CookAction) {
		cookStep(cook, action);
		paint();
	}

	onMount(() => {
		paint();
		const stage = stageEl;
		const observer = new ResizeObserver(() => paint());
		if (stage) observer.observe(stage);
		return () => observer.disconnect();
	});
</script>

<svelte:head><title>轻心 · {title}</title></svelte:head>
<div class="toy">
	<header class="top qx-glass">
		<a href="/modules/games" class={LINK_CLASS}>← 返回目录</a>
		<h1 class="sr-only">{title}</h1>
	</header>
	<div class="stage" bind:this={stageEl} data-play="cook">
		<canvas bind:this={canvasEl} class="qx-pixel" aria-label="烹饪"></canvas>
	</div>
	<section class="dock qx-glass" data-cook-dock>
		<p>{cook.notice}</p>
		<div class="row">
			{#each VEG_IDS as id (id)}
				<button type="button" class="seal" onclick={() => { cook.veg = id; cook.step = 0; cook.done = false; cook.notice = `准备${plantById(id)?.name ?? ''}。`; paint(); }}>
					{plantById(id)?.name}
				</button>
			{/each}
		</div>
		<div class="row">
			<Button class="min-h-12 px-5" onclick={() => act('洗')}>洗</Button>
			<Button class="min-h-12 px-5" onclick={() => act('下锅')}>下锅</Button>
			<Button class="min-h-12 px-5" onclick={() => act('出锅')}>出锅</Button>
		</div>
	</section>
</div>

<style>
	.toy { display: flex; flex-direction: column; height: 100dvh; background: var(--qx-bg); }
	.top { margin: 0.4rem 0.65rem 0; padding: 0.5rem 0.7rem; border-radius: 1.15rem; }
	.stage { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; }
	.dock { margin: 0.35rem 0.65rem 0.5rem; padding: 0.8rem; border-radius: 1.3rem; }
	.row { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.5rem; }
	.seal { min-height: 44px; min-width: 44px; border-radius: 0.8rem; padding: 0.3rem 0.55rem; background: color-mix(in oklab, var(--qx-surface) 80%, transparent); }
</style>
