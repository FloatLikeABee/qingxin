<script lang="ts">
	import { onMount } from 'svelte';
	import Button from '#lib/components/Button.svelte';
	import { LINK_CLASS } from '#lib/ui/affordance';
	import { blit, BUFFER_H, BUFFER_W, createBuffer, fillRect, fitPixelCanvas, INK, plot } from '../pixel/stage';
	import { createWalk, stepWalk } from './sim';

	let { title }: { title: string } = $props();
	let walk = $state(createWalk());
	let moving = false;
	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let stageEl = $state<HTMLDivElement | null>(null);

	function paint() {
		const canvas = canvasEl;
		const stage = stageEl;
		const ctx = canvas?.getContext('2d');
		if (!canvas || !stage || !ctx) return;
		fitPixelCanvas(canvas, stage.clientWidth, stage.clientHeight);
		const buf = createBuffer();
		buf.fill(INK.sky);
		fillRect(buf, BUFFER_W, BUFFER_H, 0, 78, BUFFER_W, 8, INK.rim);
		fillRect(buf, BUFFER_W, BUFFER_H, 0, 86, BUFFER_W, 34, INK.water);
		const x = walk.x;
		fillRect(buf, BUFFER_W, BUFFER_H, x, 62, 6, 16, INK.ink);
		plot(buf, BUFFER_W, x + 2, 60, BUFFER_H, INK.sill);
		blit(ctx, buf, BUFFER_W, BUFFER_H);
		canvas.dataset.ready = '1';
		canvas.dataset.x = String(walk.x);
	}

	onMount(() => {
		paint();
		let raf = 0;
		let acc = 0;
		let last = performance.now();
		const loop = (now: number) => {
			const dt = now - last;
			last = now;
			if (moving && !document.hidden) {
				acc += dt;
				if (acc > 180) {
					stepWalk(walk);
					acc = 0;
				}
			}
			paint();
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		const stage = stageEl;
		const observer = new ResizeObserver(() => paint());
		if (stage) observer.observe(stage);
		return () => {
			cancelAnimationFrame(raf);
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
	<div class="stage" bind:this={stageEl} data-play="walk">
		<canvas bind:this={canvasEl} class="qx-pixel" aria-label="云上散步"></canvas>
	</div>
	<section class="dock qx-glass">
		<p>走走停停。没有失败。</p>
		<div class="row">
			<Button class="min-h-12 px-5" onclick={() => (moving = true)}>走</Button>
			<Button class="min-h-12 px-5" variant="secondary" onclick={() => (moving = false)}>停</Button>
		</div>
	</section>
</div>

<style>
	.toy { display: flex; flex-direction: column; height: 100dvh; background: var(--qx-bg); }
	.top { margin: 0.4rem 0.65rem 0; padding: 0.5rem 0.7rem; border-radius: 1.15rem; }
	.stage { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; }
	.dock { margin: 0.35rem 0.65rem 0.5rem; padding: 0.8rem; border-radius: 1.3rem; }
	.row { display: flex; gap: 0.45rem; margin-top: 0.55rem; }
</style>
