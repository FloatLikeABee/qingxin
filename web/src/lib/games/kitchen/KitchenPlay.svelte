<script lang="ts">
	import { onMount } from 'svelte';
	import Button from '#lib/components/Button.svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import { CONTROL_MIN_PX } from '#lib/ui/affordance';
	import { setKitchenMuted, setKitchenSizzle, stopKitchenAudio, unlockKitchenAudio } from './audio';
	import { readKitchenSave, writeKitchenSave } from './persist';
	import type { KitchenHit, KitchenScene } from './render';
	import {
		dropOnPan,
		dropOnPlate,
		FOOD_KINDS,
		FOOD_LABEL,
		FOOD_SHAPE,
		HEAT_LABEL,
		heldKind,
		isCompactKitchen,
		kitchenSteaming,
		maxDoneness,
		nearestPanPiece,
		PAN_CAP,
		pickBowl,
		pickPanPiece,
		pieceColor,
		PLATE_CAP,
		restartKitchen,
		serveLatest,
		setHeat,
		stepKitchen,
		stirPan,
		washPlates,
		type FoodKind,
		type Heat,
		type KitchenHitMode,
		type KitchenWorld
	} from './sim';
	import { TEXELS_PER_METER, VOXELS_PER_METER } from './pixels';

	const DRAG_PX = 12;
	const HEATS: Heat[] = ['low', 'high', 'off'];

	let { title }: { title: string } = $props();

	let world = $state<KitchenWorld>(readKitchenSave());
	let sceneFailed = $state(false);
	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let stageEl = $state<HTMLDivElement | null>(null);
	let audioOn = $state(false);
	let fpsLabel = $state('—');
	let bowlTags = $state<Array<{ kind: FoodKind; text: string; x: number; y: number }>>([]);
	let plateTags = $state<Array<{ slot: number; text: string; x: number; y: number }>>([]);

	function save() {
		writeKitchenSave(world);
	}

	function hex(color: number) {
		return `#${color.toString(16).padStart(6, '0')}`;
	}

	function heldText() {
		const kind = heldKind(world);
		if (!kind) return '空手';
		return FOOD_LABEL[kind];
	}

	function paint(canvas: HTMLCanvasElement | null = canvasEl, scene: KitchenScene | null = null) {
		if (!canvas) return;
		canvas.dataset.ready = canvas.dataset.ready || '0';
		canvas.dataset.pan = String(world.pan.length);
		canvas.dataset.plated = String(world.plated.length);
		canvas.dataset.heat = world.heat;
		canvas.dataset.doneness = String(Math.round(maxDoneness(world) * 1000) / 1000);
		canvas.dataset.held = world.held
			? world.held.source === 'bowl'
				? `bowl:${world.held.kind}`
				: `pan:${world.held.id}`
			: '';
		canvas.dataset.steam = kitchenSteaming(world) ? '1' : '0';
		canvas.dataset.notice = world.notice;
		canvas.dataset.anim = world.paused ? '0' : '1';
		canvas.dataset.detail = world.lowDetail ? 'low' : 'high';
		canvas.dataset.audio = audioOn ? '1' : '0';
		canvas.dataset.fps = fpsLabel;
		canvas.dataset.cap = String(PAN_CAP);
		canvas.dataset.platecap = String(PLATE_CAP);
		canvas.dataset.narrow = world.narrow ? '1' : '0';
		canvas.dataset.spoon = '1';
		canvas.dataset.voxelsPerM = String(VOXELS_PER_METER);
		canvas.dataset.texelsPerM = String(TEXELS_PER_METER);
		canvas.dataset.order = world.order?.label ?? '';
		canvas.dataset.service = String(world.service.length);
		canvas.dataset.lastTaste = world.service.at(-1)?.taste ?? '';
		canvas.dataset.lastReason = world.service.at(-1)?.reason ?? '';
		const w = canvas.clientWidth || 1;
		const h = canvas.clientHeight || 1;
		const pad = 28;
		let inbox = true;
		const nextBowls: Array<{ kind: FoodKind; text: string; x: number; y: number }> = [];
		const nextPlates: Array<{ slot: number; text: string; x: number; y: number }> = [];
		if (scene) {
			for (const kind of FOOD_KINDS) {
				const pt = scene.projectBowl(kind);
				if (pt) {
					canvas.setAttribute(`data-bx-${kind}`, String(Math.round(pt.x)));
					canvas.setAttribute(`data-by-${kind}`, String(Math.round(pt.y)));
					canvas.setAttribute(`data-shape-${kind}`, FOOD_SHAPE[kind]);
					if (pt.x < pad || pt.x > w - pad || pt.y < pad || pt.y > h - pad) inbox = false;
					nextBowls.push({
						kind,
						text: FOOD_LABEL[kind],
						x: pt.x,
						y: pt.y
					});
				} else inbox = false;
			}
			const pan = scene.projectPan();
			if (pan) {
				canvas.dataset.panx = String(Math.round(pan.x));
				canvas.dataset.pany = String(Math.round(pan.y));
				if (pan.x < pad || pan.x > w - pad || pan.y < pad || pan.y > h - pad) inbox = false;
			}
			for (let i = 0; i < 8; i++) {
				const pt = scene.projectPlate(i);
				if (pt) {
					canvas.dataset[`plx${i}`] = String(Math.round(pt.x));
					canvas.dataset[`ply${i}`] = String(Math.round(pt.y));
					if (pt.x < pad || pt.x > w - pad || pt.y < pad || pt.y > h - pad) inbox = false;
					const dish = world.plated.find((item) => item.slot === i);
					nextPlates.push({
						slot: i,
						text: dish?.label ?? `盘${i + 1}`,
						x: pt.x,
						y: Math.max(16, pt.y - 18)
					});
				} else inbox = false;
			}
			world.pan.forEach((piece, i) => {
				const pt = scene.projectPiece(piece.id);
				if (pt) {
					canvas.dataset[`px${i}`] = String(Math.round(pt.x));
					canvas.dataset[`py${i}`] = String(Math.round(pt.y));
				}
			});
		}
		canvas.dataset.inbox = inbox ? '1' : '0';
		bowlTags = nextBowls;
		plateTags = nextPlates;
	}

	function applyHit(hit: KitchenHit | null, moved: boolean, pickedThisDown: boolean) {
		if (!hit) {
			if (!pickedThisDown && world.held && !moved) world.held = null;
			return;
		}
		if (hit.zone === 'bowl' && !world.held) {
			pickBowl(world, hit.kind);
			return;
		}
		if (hit.zone === 'piece' && !world.held) {
			pickPanPiece(world, hit.id);
			return;
		}
		if (hit.zone === 'pan' && !world.held) {
			const piece = nearestPanPiece(world, hit.x, hit.z);
			if (piece) pickPanPiece(world, piece.id);
			return;
		}
		if (world.held?.source === 'bowl' && (hit.zone === 'pan' || hit.zone === 'piece')) {
			dropOnPan(world, hit.x, hit.z);
			return;
		}
		if (world.held?.source === 'pan' && hit.zone === 'pan') {
			if (moved) stirPan(world, world.held.id, hit.x, hit.z);
			dropOnPan(world, hit.x, hit.z);
			return;
		}
		if (world.held?.source === 'pan' && hit.zone === 'plate') {
			dropOnPlate(world, hit.slot);
			return;
		}
		if (world.held?.source === 'pan' && hit.zone === 'piece') {
			dropOnPan(world, hit.x, hit.z);
		}
	}

	function togglePause() {
		world.paused = !world.paused;
		paint();
	}

	function toggleDock() {
		world.dockCollapsed = !world.dockCollapsed;
		save();
	}

	function toggleDetail() {
		world.lowDetail = !world.lowDetail;
		save();
		paint();
	}

	async function toggleAudio() {
		if (!audioOn) {
			const ok = await unlockKitchenAudio();
			if (!ok) return;
			audioOn = true;
			world.audioWanted = true;
			setKitchenMuted(false);
			save();
			paint();
			return;
		}
		audioOn = false;
		world.audioWanted = false;
		setKitchenMuted(true);
		save();
		paint();
	}

	function restart() {
		restartKitchen(world);
		save();
		paint();
	}

	function serve() {
		serveLatest(world);
		save();
		paint();
	}

	function wash() {
		washPlates(world);
		save();
		paint();
	}

	function hitMode(): KitchenHitMode {
		if (world.held?.source === 'bowl') return 'drop-pan';
		if (world.held?.source === 'pan') return 'drop-plate';
		return 'pick';
	}

	function heatTo(next: Heat) {
		setHeat(world, next);
		save();
		paint();
	}

	function flatPick(kind: FoodKind) {
		pickBowl(world, kind);
		save();
		paint();
	}

	function flatPan() {
		if (world.held?.source === 'bowl') dropOnPan(world, 0, 0);
		save();
		paint();
	}

	function flatPlate(slot: number) {
		if (world.held?.source === 'pan') dropOnPlate(world, slot);
		else if (world.pan[0]) {
			pickPanPiece(world, world.pan[0].id);
			dropOnPlate(world, slot);
		}
		save();
		paint();
	}

	onMount(() => {
		world = readKitchenSave();
		if (world.audioWanted) world.audioWanted = false;
		let scene: KitchenScene | null = null;
		let raf = 0;
		let last = performance.now();
		let frames = 0;
		let fpsAt = performance.now();
		const canvas = canvasEl;
		const stage = stageEl;
		if (!canvas || !stage) return;
		let cancelled = false;
		let resizeObserver: ResizeObserver | undefined;
		const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

		let pointerDown = false;
		let pickedThisDown = false;
		let moved = false;
		let startX = 0;
		let startY = 0;

		const onDown = (event: PointerEvent) => {
			if (event.pointerType === 'mouse' && event.button !== 0) return;
			if (world.paused) return;
			pointerDown = true;
			moved = false;
			pickedThisDown = false;
			startX = event.clientX;
			startY = event.clientY;
			stage.setPointerCapture(event.pointerId);
			const hit = scene?.hit(event.clientX, event.clientY, hitMode()) ?? null;
			if (
				!world.held &&
				(hit?.zone === 'bowl' || hit?.zone === 'piece' || (hit?.zone === 'pan' && world.pan.length))
			) {
				applyHit(hit, false, true);
				pickedThisDown = true;
				save();
			}
			paint(canvas, scene);
		};
		const markMoved = (x: number, y: number) => {
			if (Math.hypot(x - startX, y - startY) > DRAG_PX) moved = true;
		};
		const onMove = (event: PointerEvent) => {
			if (!pointerDown) return;
			markMoved(event.clientX, event.clientY);
			if (moved && world.held?.source === 'pan') {
				const hit = scene?.hit(event.clientX, event.clientY, hitMode());
				if (hit?.zone === 'pan' || hit?.zone === 'piece')
					stirPan(world, world.held.id, hit.x, hit.z);
			}
		};
		const onUp = (event: PointerEvent) => {
			if (!pointerDown) return;
			markMoved(event.clientX, event.clientY);
			pointerDown = false;
			try {
				stage.releasePointerCapture(event.pointerId);
			} catch {
				// already released
			}
			if (world.paused) {
				paint(canvas, scene);
				return;
			}
			if (pickedThisDown && !moved) {
				paint(canvas, scene);
				return;
			}
			const hit = scene?.hit(event.clientX, event.clientY, hitMode()) ?? null;
			applyHit(hit, moved, pickedThisDown);
			save();
			paint(canvas, scene);
		};

		const onKeyDown = (event: KeyboardEvent) => {
			if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
				return;
			if (event.key === 'p' || event.key === 'P') togglePause();
		};

		void (async () => {
			const { mountKitchenScene } = await import('./render');
			if (cancelled) return;
			scene = mountKitchenScene(canvas);
			if (!scene) sceneFailed = true;
			else scene.resize();
			canvas.dataset.ready = '1';
			scene?.sync(world, { reducedMotion: motion.matches });
			paint(canvas, scene);
			world.narrow = isCompactKitchen(stage.clientWidth || window.innerWidth);
			resizeObserver = new ResizeObserver(() => {
				world.narrow = isCompactKitchen(stage.clientWidth || window.innerWidth);
				scene?.resize();
				scene?.sync(world, { reducedMotion: motion.matches });
				paint(canvas, scene);
			});
			resizeObserver.observe(stage);
			const loop = (now: number) => {
				const dt = Math.min(48, now - last);
				last = now;
				if (!world.paused && !document.hidden) stepKitchen(world, dt);
				scene?.sync(world, { reducedMotion: motion.matches });
				scene?.render(now);
				if (audioOn) setKitchenSizzle(world.heat, world.pan.length);
				frames += 1;
				if (now - fpsAt >= 1000) {
					fpsLabel = String(frames);
					frames = 0;
					fpsAt = now;
				}
				paint(canvas, scene);
				raf = requestAnimationFrame(loop);
			};
			raf = requestAnimationFrame(loop);
		})();

		window.addEventListener('keydown', onKeyDown);
		stage.addEventListener('pointerdown', onDown);
		stage.addEventListener('pointermove', onMove);
		window.addEventListener('pointermove', onMove);
		stage.addEventListener('pointerup', onUp);
		stage.addEventListener('pointercancel', onUp);
		window.addEventListener('pagehide', save);
		const interval = setInterval(save, 4000);
		return () => {
			cancelled = true;
			cancelAnimationFrame(raf);
			clearInterval(interval);
			resizeObserver?.disconnect();
			window.removeEventListener('keydown', onKeyDown);
			stage.removeEventListener('pointerdown', onDown);
			stage.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointermove', onMove);
			stage.removeEventListener('pointerup', onUp);
			stage.removeEventListener('pointercancel', onUp);
			window.removeEventListener('pagehide', save);
			scene?.dispose();
			stopKitchenAudio();
			save();
		};
	});
</script>

<svelte:head>
	<title>轻心 · {title}</title>
</svelte:head>

<div class="kitchen-play">
	<header class="top qx-glass" data-kitchen-top="1">
		<BackLink class="shrink-0" href="/modules/games" label="← 返回目录" />
		<h1 class="sr-only">{title}</h1>
		<ul class="stats" aria-label="厨房进度">
			<li><b>{world.pan.length}/{PAN_CAP}</b><span>锅里</span></li>
			<li><b>{heldText()}</b><span>手里</span></li>
			<li><b>{HEAT_LABEL[world.heat]}</b><span>火候</span></li>
			<li><b>{world.plated.length}/{PLATE_CAP}</b><span>盘子</span></li>
		</ul>
		<div class="top-actions">
			<Button variant="secondary" class="px-4" onclick={togglePause}>
				{world.paused ? '继续' : '暂停'}
			</Button>
			<Button variant="secondary" class="px-4" onclick={toggleDock}>
				{world.dockCollapsed ? '展开操作' : '收起操作'}
			</Button>
		</div>
	</header>

	<div bind:this={stageEl} class="stage" data-play="kitchen">
		<canvas bind:this={canvasEl} class="h-full w-full" aria-label="家庭厨房灶台"></canvas>
		{#each bowlTags as tag (tag.kind)}
			<span class="food-tag" data-bowl-label={tag.kind} style="left:{tag.x}px; top:{tag.y}px"
				>{tag.text}</span
			>
		{/each}
		{#each plateTags as tag (tag.slot)}
			<span class="plate-tag" data-plate-label={tag.slot} style="left:{tag.x}px; top:{tag.y}px"
				>{tag.text}</span
			>
		{/each}
		{#if world.held}
			<p class="held-chip" data-held-chip="1">手里：{heldText()}</p>
		{/if}
		<p class="sr-only" aria-live="polite">{world.notice}</p>
		{#if sceneFailed}
			<p class="fail">这台设备画不出三维灶台。仍可把食材点进锅里，熟了再盛盘。</p>
			<div class="flat" data-flat="1">
				<div class="flat-bowls">
					{#each FOOD_KINDS as kind (kind)}
						<button
							type="button"
							class="chip"
							style="background:{hex(pieceColor(kind, 0))}"
							onclick={() => flatPick(kind)}>{FOOD_LABEL[kind]}</button
						>
					{/each}
				</div>
				<button type="button" class="flat-pan" onclick={flatPan}>
					锅 {world.pan.length}/{PAN_CAP}
					{#each world.pan as piece (piece.id)}
						<span
							class="dot"
							style="background:{hex(
								pieceColor(piece.kind, piece.doneness)
							)}; transform: scaleY({0.55 + 0.45 * (1 - piece.doneness)})"
						></span>
					{/each}
				</button>
				<div class="flat-plates">
					{#each Array(PLATE_CAP) as _, slot (slot)}
						<button type="button" class="chip plate" onclick={() => flatPlate(slot)}>
							{world.plated.find((d) => d.slot === slot)?.label ?? `盘 ${slot + 1}`}
						</button>
					{/each}
				</div>
			</div>
		{/if}
	</div>

	{#if !world.dockCollapsed}
		<section class="dock qx-dock-glass" aria-label="厨房操作" data-kitchen-dock>
			<p class="notice" aria-live="polite">{world.notice}</p>
			<div class="order-line">
				<p data-order-label>客人想吃{world.order?.label ?? '家常菜'}</p>
				<button type="button" class="serve" onclick={serve}>端给客人</button>
			</div>
			<ul class="ratings" data-guest-log aria-label="客人评价">
				{#if world.service.length === 0}
					<li class="empty">端出去的菜会记在这里。</li>
				{/if}
				{#each world.service as note (note.id)}
					<li data-taste={note.taste} data-reason={note.reason}>
						{note.dish} · {note.taste === 'like' ? '喜欢' : '不太喜欢'} · {note.reason}
					</li>
				{/each}
			</ul>
			<p class="need">火候合适再盛盘端给客人。没有倒计时。</p>
			<div class="bar">
				<div class="heat" role="group" aria-label="火候">
					{#each HEATS as heat (heat)}
						<button
							type="button"
							class="heat-chip"
							class:on={world.heat === heat}
							style="min-width:{CONTROL_MIN_PX}px;min-height:{CONTROL_MIN_PX}px"
							aria-pressed={world.heat === heat}
							onclick={() => heatTo(heat)}
						>
							{HEAT_LABEL[heat]}
						</button>
					{/each}
				</div>
				<div class="actions">
					<Button class="min-h-11 px-3" variant="secondary" onclick={toggleDetail}>
						{world.lowDetail ? '高细腻' : '低细腻'}
					</Button>
					<Button class="min-h-11 px-3" variant="secondary" onclick={toggleAudio}>
						{audioOn ? '静音' : '锅气'}
					</Button>
					<Button class="min-h-11 px-3" variant="secondary" onclick={wash}>洗碗</Button>
					<Button class="min-h-11 px-3" variant="secondary" onclick={restart}>重新开始</Button>
				</div>
			</div>
		</section>
	{/if}
</div>

<style>
	.kitchen-play {
		position: relative;
		display: flex;
		flex-direction: column;
		height: 100dvh;
		min-height: 0;
		overflow: hidden;
		background: #f3e4c8;
		user-select: none;
		-webkit-user-select: none;
	}

	.top {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin: 0.4rem 0.65rem 0;
		padding: 0.4rem 0.6rem;
		padding-top: max(0.4rem, env(safe-area-inset-top, 0px));
		border-radius: 1.15rem;
		z-index: 10;
	}

	.stats {
		display: flex;
		flex: 1;
		justify-content: center;
		gap: 0.85rem;
		min-width: 0;
		font-variant-numeric: tabular-nums;
	}

	.stats li {
		display: flex;
		flex-direction: column;
		align-items: center;
		white-space: nowrap;
		font-weight: 600;
		line-height: 1.15;
	}

	.stats span {
		font-size: 0.65rem;
		font-weight: 500;
		color: var(--qx-muted);
	}

	.top-actions {
		display: flex;
		gap: 0.35rem;
		flex-shrink: 0;
	}

	@media (max-width: 640px) {
		.top {
			flex-wrap: wrap;
		}

		.stats {
			order: 3;
			flex: 1 0 100%;
			justify-content: space-around;
			gap: 0.35rem;
		}

		.top-actions {
			margin-left: auto;
		}
	}

	.stage {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow: hidden;
		touch-action: none;
		cursor: grab;
	}

	.stage:active {
		cursor: grabbing;
	}

	.food-tag,
	.plate-tag {
		position: absolute;
		transform: translate(-50%, 40%);
		pointer-events: none;
		z-index: 3;
		padding: 0.08rem 0.38rem;
		border-radius: 999px;
		background: #fff6e8;
		color: #4a2a12;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.02em;
		white-space: nowrap;
		box-shadow: 0 4px 10px rgb(80 40 10 / 0.16);
	}

	.plate-tag {
		font-size: 0.78rem;
		font-weight: 700;
		transform: translate(-50%, -100%);
		background: color-mix(in srgb, var(--qx-card) 88%, #fff6e8);
	}

	.held-chip {
		position: absolute;
		top: 0.4rem;
		right: 0.45rem;
		z-index: 4;
		margin: 0;
		padding: 0.22rem 0.55rem;
		border-radius: 999px;
		background: #e36b2a;
		color: white;
		font-size: 0.85rem;
		font-weight: 800;
		pointer-events: none;
		white-space: nowrap;
	}

	.fail {
		position: absolute;
		left: 0.8rem;
		right: 0.8rem;
		top: 0.6rem;
		margin: 0;
		text-wrap: pretty;
	}

	.flat {
		position: absolute;
		inset: 2.6rem 0.7rem 0.7rem;
		display: grid;
		gap: 0.6rem;
		grid-template-rows: auto 1fr auto;
	}

	.flat-bowls,
	.flat-plates,
	.heat,
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}

	.chip,
	.heat-chip {
		min-width: 44px;
		min-height: 44px;
		border-radius: 0.85rem;
		border: 0;
		padding: 0.35rem 0.7rem;
		font-weight: 600;
	}

	.flat-pan {
		border: 0;
		border-radius: 1.2rem;
		background: #2b2b2e;
		color: #f8efe2;
		min-height: 120px;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.35rem;
		padding: 0.8rem;
	}

	.dot {
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 999px;
		display: inline-block;
	}

	.dock {
		margin: 0 0.5rem 0.4rem;
		padding: 0.4rem 0.5rem;
		padding-bottom: max(0.4rem, env(safe-area-inset-bottom, 0px));
		border-radius: 1rem;
		z-index: 10;
	}

	.notice {
		margin: 0 0 0.2rem;
		font-size: 0.82rem;
		font-weight: 650;
		text-wrap: pretty;
	}

	.order-line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem;
	}

	.order-line p {
		margin: 0;
		font-weight: 750;
	}

	.serve {
		min-width: 44px;
		min-height: 44px;
		border: 0;
		border-radius: 0.85rem;
		padding: 0.3rem 0.7rem;
		background: #e36b2a;
		color: white;
		font-weight: 750;
	}

	.ratings {
		display: flex;
		gap: 0.35rem;
		overflow-x: auto;
		margin: 0.28rem 0;
		padding: 0;
		list-style: none;
	}

	.ratings li {
		flex: 0 0 auto;
		border-radius: 999px;
		background: color-mix(in oklab, white 30%, transparent);
		padding: 0.12rem 0.48rem;
		font-size: 0.75rem;
		font-weight: 750;
	}

	.ratings li[data-taste='like'] {
		color: #166534;
	}

	.ratings li[data-taste='dislike'] {
		color: #9f1239;
	}

	.ratings .empty {
		color: var(--qx-muted);
		font-weight: 600;
	}

	.need {
		margin: 0 0 0.35rem;
		color: var(--qx-muted);
		font-size: 0.75rem;
		text-wrap: pretty;
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		align-items: center;
	}

	.bar .heat,
	.bar .actions {
		flex-wrap: wrap;
	}

	.bar .heat-chip,
	.bar :global(button) {
		flex-shrink: 0;
		white-space: nowrap;
	}

	.heat-chip {
		background: color-mix(in srgb, var(--qx-card) 55%, transparent);
	}

	.heat-chip.on {
		background: #e36b2a;
		color: white;
	}

	@media (pointer: coarse) {
		.heat-chip,
		.chip {
			min-block-size: 44px;
			min-inline-size: 44px;
		}
	}
</style>
