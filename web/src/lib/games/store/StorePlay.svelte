<script lang="ts">
	import { onMount } from 'svelte';
	import Button from '#lib/components/Button.svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import { GOODS, type SkuId } from './goods';
	import { applyStoreSave, captureStoreSave, readStoreSave, writeStoreSave } from './persist';
	import {
		STORE_TICK_MS,
		createSim,
		formatShiftClock,
		orderCrate,
		restartSim,
		restockSku,
		summarize,
		tick,
		truckPhase
	} from './sim';
	import type { StoreScene } from './render';

	let { title }: { title: string } = $props();

	let sim = $state(createSim());
	let selected = $state(0);
	let best = $state({ bestRevenue: 0, bestSatisfaction: 0 });
	let recorded = $state(false);
	let feedback = $state('');
	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let stageEl = $state<HTMLDivElement | null>(null);
	let sceneFailed = $state(false);

	const remaining = $derived(Math.max(0, sim.dayTicks - sim.tick));
	const clock = $derived(formatShiftClock(remaining));
	const selectedShelf = $derived(sim.shelves.find((shelf) => shelf.id === selected));
	const guests = $derived(sim.stats.customersHappy + sim.stats.customersUnhappy);
	const summary = $derived(sim.over ? summarize(sim) : null);
	const arrival = $derived(truckPhase(sim));

	function yuan(n: number): string {
		return `¥${n}`;
	}

	function percent(n: number): string {
		return `${Math.round(n * 100)}%`;
	}

	function persist() {
		writeStoreSave(captureStoreSave(sim, best));
	}

	function restockSelected() {
		if (!selectedShelf) return;
		feedback = restockSku(sim, selectedShelf.sku);
		persist();
	}

	function restockCard(sku: SkuId, id: number) {
		selected = id;
		feedback = restockSku(sim, sku);
		persist();
	}

	function orderSku(sku: SkuId) {
		const goods = GOODS[sku];
		const ok = orderCrate(sim, sku);
		feedback = ok ? `货车出发，送来一箱${goods.name}。` : '柜里的钱不够进这一箱。';
		persist();
	}

	function togglePause() {
		if (sim.over) return;
		sim.paused = !sim.paused;
		persist();
	}

	function restart() {
		const carriedCash = sim.cash;
		const carriedStorage = { ...sim.storage };
		for (const order of sim.orders) carriedStorage[order.sku] += order.amount;
		const carriedShelves = sim.shelves.map((shelf) => ({ sku: shelf.sku, stock: shelf.stock }));
		restartSim(sim, {
			cash: carriedCash,
			storage: carriedStorage,
			shelfFill: 0,
			autoSpawn: true
		});
		for (const shelf of sim.shelves) {
			const prev = carriedShelves.find((item) => item.sku === shelf.sku);
			if (prev) shelf.stock = Math.min(shelf.capacity, prev.stock);
		}
		recorded = false;
		selected = 0;
		feedback = '新的班次。钱和货还在。';
		persist();
	}

	$effect(() => {
		if (sim.over && !recorded) {
			const summaryNow = summarize(sim);
			best = {
				bestRevenue: Math.max(best.bestRevenue, summaryNow.revenue),
				bestSatisfaction: Math.max(best.bestSatisfaction, summaryNow.satisfaction)
			};
			recorded = true;
			persist();
		}
	});

	onMount(() => {
		let scene: StoreScene | null = null;
		let raf = 0;
		let acc = 0;
		let last = performance.now();
		let dragging = false;
		let moved = false;
		let lastX = 0;
		const canvas = canvasEl;
		const stage = stageEl;
		if (!canvas || !stage) return;

		let resizeObserver: ResizeObserver | undefined;
		let onResize: (() => void) | undefined;
		let onDown: ((event: PointerEvent) => void) | undefined;
		let onMove: ((event: PointerEvent) => void) | undefined;
		let onUp: ((event: PointerEvent) => void) | undefined;
		let cancelled = false;

		const save = readStoreSave();
		best = { bestRevenue: save.bestRevenue, bestSatisfaction: save.bestSatisfaction };
		Object.assign(sim, applyStoreSave(save));

		const onKey = (event: KeyboardEvent) => {
			if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
				return;
			if (event.key >= '1' && event.key <= '9') selected = Number(event.key) - 1;
			if (event.key === '0') selected = 9;
			if (event.key === 'r' || event.key === 'R') restockSelected();
		};
		window.addEventListener('keydown', onKey);
		const onVis = () => {
			if (document.hidden) sim.paused = true;
		};
		document.addEventListener('visibilitychange', onVis);
		const onHide = () => persist();
		window.addEventListener('pagehide', onHide);
		const interval = setInterval(persist, 2500);

		void (async () => {
			const { mountStoreScene } = await import('./render');
			if (cancelled) return;
			scene = mountStoreScene(canvas);
			if (!scene) {
				sceneFailed = true;
				return;
			}
			scene.resize();
			canvas.dataset.ready = '1';
			onResize = () => scene?.resize();
			resizeObserver = new ResizeObserver(onResize);
			resizeObserver.observe(stage);
			window.addEventListener('resize', onResize);

			onDown = (event: PointerEvent) => {
				if (event.pointerType === 'mouse' && event.button !== 0) return;
				dragging = true;
				moved = false;
				lastX = event.clientX;
				stage.setPointerCapture(event.pointerId);
			};
			onMove = (event: PointerEvent) => {
				if (!dragging) return;
				const dx = event.clientX - lastX;
				if (Math.abs(dx) > 4) moved = true;
				lastX = event.clientX;
				scene?.orbit(dx);
			};
			onUp = (event: PointerEvent) => {
				if (!dragging) return;
				dragging = false;
				if (!moved) {
					const id = scene?.pick(event.clientX, event.clientY);
					if (id != null) selected = id;
				}
			};
			stage.addEventListener('pointerdown', onDown);
			stage.addEventListener('pointermove', onMove);
			stage.addEventListener('pointerup', onUp);
			stage.addEventListener('pointercancel', onUp);

			const loop = (now: number) => {
				const dt = Math.min(0.2, (now - last) / 1000);
				last = now;
				if (!sim.paused && !sim.over && !document.hidden) {
					acc += dt;
					const step = STORE_TICK_MS / 1000;
					while (acc >= step) {
						tick(sim);
						acc -= step;
					}
				}
				if (canvas) {
					canvas.dataset.shoppers = String(sim.shoppers.length);
					canvas.dataset.tick = String(sim.tick);
					canvas.dataset.dayTicks = String(sim.dayTicks);
					canvas.dataset.paused = sim.paused || document.hidden ? '1' : '0';
					canvas.dataset.truck = truckPhase(sim) === 'hidden' ? '0' : '1';
					canvas.dataset.skus = String(sim.shelves.length);
				}
				scene?.sync(sim, selected);
				scene?.render(now);
				raf = requestAnimationFrame(loop);
			};
			raf = requestAnimationFrame(loop);
		})();

		return () => {
			cancelled = true;
			cancelAnimationFrame(raf);
			resizeObserver?.disconnect();
			if (onResize) window.removeEventListener('resize', onResize);
			if (onDown) stage.removeEventListener('pointerdown', onDown);
			if (onMove) stage.removeEventListener('pointermove', onMove);
			if (onUp) {
				stage.removeEventListener('pointerup', onUp);
				stage.removeEventListener('pointercancel', onUp);
			}
			window.removeEventListener('keydown', onKey);
			document.removeEventListener('visibilitychange', onVis);
			window.removeEventListener('pagehide', onHide);
			clearInterval(interval);
			persist();
			scene?.dispose();
		};
	});
</script>

<svelte:head>
	<title>轻心 · {title}</title>
</svelte:head>

<div class="store-play">
	<header class="top qx-glass">
		<BackLink class="shrink-0" href="/modules/games" label="← 返回目录" />
		<h1 class="sr-only">{title}</h1>
		<p
			class="hidden min-w-0 flex-1 truncate font-[Outfit] text-base font-semibold md:block md:text-lg"
		>
			{title}
		</p>
		<ul class="stats" aria-label="店内数字">
			<li><b>{yuan(sim.cash)}</b><span>现金</span></li>
			<li><b>{yuan(sim.stats.revenue)}</b><span>营收</span></li>
			<li><b>{clock}</b><span>班次</span></li>
			<li><b>{sim.stats.customersHappy}/{Math.max(guests, 0)}</b><span>满意</span></li>
		</ul>
		<div class="top-actions">
			<Button variant="secondary" class="px-4" onclick={togglePause} disabled={sim.over}>
				{sim.paused ? '继续' : '暂停'}
			</Button>
			<Button variant="secondary" class="px-4" onclick={restart}>重新开始</Button>
		</div>
	</header>

	<div bind:this={stageEl} class="stage" data-play="store">
		<canvas bind:this={canvasEl} class="h-full w-full" aria-label="便利店三维店面"></canvas>
		{#if sceneFailed}
			<p class="fail">这台设备画不出店面，货架操作仍可用。</p>
		{/if}
	</div>

	<section class="dock qx-dock-glass" aria-label="补货" data-store-dock>
		<p class="hint" aria-live="polite" data-store-feedback>
			{feedback || '点货架，或双击卡片从库房补货。钱够了，货车再进一箱。'}
		</p>
		<div class="sku-row">
			{#each sim.shelves as shelf (shelf.id)}
				{@const goods = GOODS[shelf.sku]}
				<button
					type="button"
					class="sku-card {selected === shelf.id ? 'sku-card-on' : ''} {shelf.stock <= 2
						? 'sku-low'
						: ''}"
					onclick={() => (selected = shelf.id)}
					ondblclick={() => restockCard(shelf.sku, shelf.id)}
				>
					<span class="swatch" style="background:{goods.color}"></span>
					<span class="sku-name">{goods.name}{shelf.stock <= 2 ? ' 缺货' : ''}</span>
					<span class="meta">架上 {shelf.stock}/{shelf.capacity}</span>
					<span class="meta">库房 {sim.storage[shelf.sku]}</span>
					<span class="meta">{yuan(goods.price)} / 件</span>
				</button>
			{/each}
		</div>
		<div class="controls" data-store-controls>
			<Button class="ctrl" onclick={restockSelected} disabled={sim.over}>从库房补货</Button>
			<Button
				class="ctrl"
				variant="secondary"
				onclick={() => selectedShelf && orderSku(selectedShelf.sku)}
				disabled={!selectedShelf ||
					sim.over ||
					sim.cash < GOODS[selectedShelf?.sku ?? 'water'].crateCost}
			>
				{#if selectedShelf}
					进一箱 {GOODS[selectedShelf.sku].name}
					{yuan(GOODS[selectedShelf.sku].crateCost)}
				{:else}
					进一箱
				{/if}
			</Button>
		</div>
	</section>

	{#if arrival !== 'hidden'}
		<p class="truck-chip" data-truck-chip>
			{arrival === 'arriving' ? '货车正在送来' : '货车到门口了'}
		</p>
	{/if}

	{#if sim.paused && !sim.over}
		<div class="overlay">
			<p class="font-[Outfit] text-2xl font-semibold">暂停</p>
			<p class="mt-2 text-[var(--qx-muted)]">客人还在店门口等着。</p>
			<Button class="mt-5" onclick={togglePause}>继续</Button>
		</div>
	{/if}

	{#if summary}
		<div class="overlay">
			<article class="qx-glass w-full max-w-md rounded-3xl p-6 text-left">
				<h2 class="font-[Outfit] text-2xl font-semibold">班次结束</h2>
				<p class="mt-2 text-[var(--qx-muted)]">今天店里过完了。剩货会过夜，钱留在柜里。</p>
				<dl class="mt-5 grid grid-cols-2 gap-3 text-base">
					<div>
						<dt class="text-sm text-[var(--qx-muted)]">营收</dt>
						<dd class="text-xl font-semibold">{yuan(summary.revenue)}</dd>
					</div>
					<div>
						<dt class="text-sm text-[var(--qx-muted)]">现金</dt>
						<dd class="text-xl font-semibold">{yuan(summary.cash)}</dd>
					</div>
					<div>
						<dt class="text-sm text-[var(--qx-muted)]">客人满意</dt>
						<dd class="text-xl font-semibold">{percent(summary.satisfaction)}</dd>
					</div>
					<div>
						<dt class="text-sm text-[var(--qx-muted)]">剩货</dt>
						<dd class="text-xl font-semibold">{summary.leftoverUnits} 件</dd>
					</div>
				</dl>
				<p class="mt-4 text-sm text-[var(--qx-muted)]">
					记下的最好班次：营收 {yuan(best.bestRevenue)}，满意 {percent(best.bestSatisfaction)}
				</p>
				<div class="mt-6 flex flex-wrap gap-2">
					<Button onclick={restart}>第二天</Button>
					<Button variant="secondary" href="/modules/games">返回目录</Button>
				</div>
			</article>
		</div>
	{/if}
</div>

<style>
	.store-play {
		position: relative;
		display: flex;
		flex-direction: column;
		height: 100dvh;
		min-height: 0;
		overflow: hidden;
		background: var(--qx-bg);
	}

	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem 0.5rem;
		margin: 0.4rem 0.65rem 0;
		padding: 0.4rem 0.55rem;
		padding-top: max(0.4rem, env(safe-area-inset-top));
		border-radius: 1.15rem;
		z-index: 10;
	}

	.stats {
		display: flex;
		flex: 1;
		justify-content: space-evenly;
		gap: 0.35rem;
		min-width: 0;
		font-family: Outfit, var(--font-sans);
		font-size: 0.95rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.stats li {
		display: flex;
		flex-direction: column;
		align-items: center;
		white-space: nowrap;
		line-height: 1.15;
	}

	.stats span {
		font-family: var(--font-sans);
		font-size: 0.62rem;
		font-weight: 400;
		color: var(--qx-muted);
	}

	.top-actions {
		display: flex;
		flex-shrink: 0;
		gap: 0.35rem;
	}

	.stage {
		position: relative;
		flex: 1;
		min-height: 0;
		touch-action: none;
	}

	.fail {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1rem;
		text-align: center;
		color: var(--qx-muted);
	}

	.dock {
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		bottom: max(0.35rem, env(safe-area-inset-bottom));
		margin: 0;
		padding: 0.4rem 0.5rem 0.45rem;
		border-radius: 1rem;
		z-index: 10;
	}

	.hint {
		margin: 0 0 0.28rem;
		font-size: 0.75rem;
		color: var(--qx-muted);
	}

	.sku-row {
		display: flex;
		gap: 0.35rem;
		overflow-x: auto;
		padding-bottom: 0.15rem;
	}

	.sku-card {
		display: flex;
		min-height: 44px;
		min-width: 5.4rem;
		flex: 0 0 auto;
		flex-direction: column;
		align-items: flex-start;
		gap: 0;
		border-radius: 0.75rem;
		background: color-mix(in oklab, var(--qx-card) 42%, transparent);
		border: 1px solid color-mix(in oklab, white 32%, transparent);
		padding: 0.32rem 0.45rem 0.28rem;
		text-align: left;
		transition: box-shadow 160ms ease;
	}

	.sku-name {
		font-size: 0.82rem;
		font-weight: 650;
		line-height: 1.2;
	}

	.controls {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.4rem;
		align-items: stretch;
		margin-top: 0.4rem;
	}

	.controls :global(.ctrl) {
		width: 100%;
		height: 100%;
		min-height: 2.75rem;
		padding-inline: 0.55rem;
		white-space: normal;
		text-align: center;
		line-height: 1.2;
	}

	.truck-chip {
		position: absolute;
		top: 4.8rem;
		left: 50%;
		z-index: 12;
		margin: 0;
		transform: translateX(-50%);
		padding: 0.28rem 0.75rem;
		border-radius: 999px;
		background: color-mix(in oklab, var(--qx-card) 34%, transparent);
		border: 1px solid color-mix(in oklab, white 36%, transparent);
		backdrop-filter: blur(14px);
		font-weight: 750;
		pointer-events: none;
		white-space: nowrap;
	}

	@media (max-width: 430px) {
		.truck-chip {
			top: auto;
			bottom: 13.2rem;
		}
	}

	:global(.dark) .sku-card {
		background: color-mix(in oklab, #3d5270 82%, transparent);
		border-color: color-mix(in oklab, #e7f0ff 46%, transparent);
	}

	:global(.dark) .truck-chip {
		background: color-mix(in oklab, #31445f 86%, transparent);
		border-color: color-mix(in oklab, #e7f0ff 50%, transparent);
	}

	.sku-card-on {
		box-shadow: 0 0 0 2px var(--qx-primary);
		background: var(--qx-card);
	}

	.sku-low {
		box-shadow: 0 0 0 2px var(--qx-accent-coral);
	}

	.swatch {
		height: 0.45rem;
		width: 1.6rem;
		border-radius: 999px;
	}

	.meta {
		font-size: 0.75rem;
		color: var(--qx-muted);
	}

	.overlay {
		position: absolute;
		inset: 0;
		z-index: 20;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		background: color-mix(in srgb, var(--qx-bg) 72%, transparent);
		padding: 1rem;
		text-align: center;
	}

	@media (max-width: 430px) {
		.stats {
			flex: 1 1 100%;
			order: 3;
			justify-content: space-between;
			font-size: 0.9rem;
			padding-top: 0.2rem;
		}

		.top-actions {
			margin-left: auto;
		}

		.top-actions :global(button) {
			min-width: 0;
			padding-inline: 0.65rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sku-card {
			transition: none;
		}
	}
</style>
