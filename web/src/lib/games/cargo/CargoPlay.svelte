<script lang="ts">
	import { onMount } from 'svelte';
	import Button from '#lib/components/Button.svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import {
		playHaulScare,
		primeHaulAudio,
		setHaulEngine,
		setHaulMuted,
		stopHaulAudio,
		unlockHaulAudio
	} from './audio';
	import { readHaulSave, writeHaulSave } from './persist';
	import type { CargoScene } from './render';
	import {
		haulControlFromKeyboard,
		HAUL_HELP,
		recoverHaul,
		restartHaul,
		setHaulControl,
		stepHaul,
		type Biome,
		type HaulWorld
	} from './sim';
	import {
		createHaulPointers,
		emptyHaulSteerHeld,
		haulPointerActive,
		haulPointerCancelAll,
		haulPointerDown,
		haulPointerMove,
		haulPointerUp,
		haulSteerFromHeld,
		haulSteerFromPad,
		haulSteerKeyDown,
		haulSteerKeyUp,
		type HaulPointerKind,
		type HaulSteerHeld
	} from './touch';

	const BIOME_LABEL: Record<Biome, string> = {
		highway: '公路',
		city: '城市',
		country: '乡间'
	};

	let { title }: { title: string } = $props();

	let world = $state<HaulWorld>(readHaulSave());
	let sceneFailed = $state(false);
	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let stageEl = $state<HTMLDivElement | null>(null);
	let wheelEl = $state<HTMLDivElement | null>(null);
	let audioOn = $state(false);
	let heardScare = 0;
	const pointers = createHaulPointers();
	let sceneRef: CargoScene | null = null;
	let keyHeld: {
		steer: HaulSteerHeld;
		throttle: boolean;
		brake: boolean;
		handbrake: boolean;
	} = {
		steer: emptyHaulSteerHeld(),
		throttle: false,
		brake: false,
		handbrake: false
	};

	function save() {
		writeHaulSave(world);
	}

	function paint(canvas: HTMLCanvasElement | null = canvasEl) {
		if (!canvas) return;
		const active = haulPointerActive(pointers);
		canvas.dataset.speed = String(Math.round(world.speed * 10) / 10);
		canvas.dataset.yaw = String(Math.round(world.yaw * 1000) / 1000);
		canvas.dataset.x = String(Math.round(world.x * 10) / 10);
		canvas.dataset.z = String(Math.round(world.z * 10) / 10);
		canvas.dataset.biome = world.biome;
		canvas.dataset.onroad = world.onRoad ? '1' : '0';
		canvas.dataset.reverse = world.gear === 'reverse' ? '1' : '0';
		canvas.dataset.paused = world.paused ? '1' : '0';
		canvas.dataset.odometer = String(Math.round(world.odometer));
		canvas.dataset.km = String(Math.round((world.odometer / 1000) * 10) / 10);
		canvas.dataset.fork = world.forkNearby ? '1' : '0';
		canvas.dataset.exitside = world.exitSide;
		canvas.dataset.along = String(Math.round(world.along));
		canvas.dataset.plen = String(Math.round(world.pieceLength));
		canvas.dataset.drift = world.lateral > 1.4 ? 'left' : world.lateral < -1.4 ? 'right' : '';
		canvas.dataset.recover = String(world.recoverCount);
		canvas.dataset.anim = world.paused ? '0' : '1';
		canvas.dataset.detail = world.lowDetail ? 'low' : 'high';
		canvas.dataset.audio = audioOn ? '1' : '0';
		canvas.dataset.audioWanted = world.audioWanted ? '1' : '0';
		canvas.dataset.scare = world.scare?.kind ?? '';
		canvas.dataset.scareCount = String(world.scareCount);
		canvas.dataset.hidden = document.hidden ? '1' : '0';
		canvas.dataset.steer = String(Math.round(world.steerInput * 100) / 100);
		canvas.dataset.throttle = String(world.throttle);
		canvas.dataset.brake = String(world.brake);
		canvas.dataset.steerPtr = String(active.steerHeld ? 1 : 0);
		canvas.dataset.throttlePtr = String(active.throttleHeld ? 1 : 0);
		canvas.dataset.brakePtr = String(active.brakeHeld ? 1 : 0);
		const hud = sceneRef?.projectHud(world);
		if (hud) {
			canvas.dataset.hrNdc = String(Math.round(hud.hr * 1000) / 1000);
			canvas.dataset.hlNdc = String(Math.round(hud.hl * 1000) / 1000);
			canvas.dataset.truckNdc = String(Math.round(hud.truck * 1000) / 1000);
			canvas.dataset.camDet = String(Math.round(hud.det * 1000) / 1000);
		}
		if (wheelEl) {
			wheelEl.dataset.steer = canvas.dataset.steer;
			wheelEl.dataset.held = active.steerHeld ? '1' : '0';
		}
	}

	function applyPointers() {
		const active = haulPointerActive(pointers);
		if (world.paused) {
			setHaulControl(world, 'steer', 0);
			setHaulControl(world, 'throttle', 0);
			setHaulControl(world, 'brake', 0);
			setHaulControl(world, 'handbrake', 0);
			paint();
			return;
		}
		if (active.steerHeld) setHaulControl(world, 'steer', active.steer);
		else setHaulControl(world, 'steer', haulSteerFromHeld(keyHeld.steer));
		if (active.throttleHeld) setHaulControl(world, 'throttle', 1);
		else setHaulControl(world, 'throttle', keyHeld.throttle ? 1 : 0);
		if (active.brakeHeld) setHaulControl(world, 'brake', 1);
		else setHaulControl(world, 'brake', keyHeld.brake ? 1 : 0);
		paint();
	}

	function releaseTouch(reason: string) {
		haulPointerCancelAll(pointers);
		keyHeld = {
			steer: emptyHaulSteerHeld(),
			throttle: false,
			brake: false,
			handbrake: false
		};
		setHaulControl(world, 'steer', 0);
		setHaulControl(world, 'throttle', 0);
		setHaulControl(world, 'brake', 0);
		setHaulControl(world, 'handbrake', 0);
		if (canvasEl) canvasEl.dataset.release = reason;
		paint();
	}

	function capturePointer(event: PointerEvent) {
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			/* Playwright synthetic pointers are not active */
		}
	}

	function onSteerPointer(event: PointerEvent, phase: 'down' | 'move' | 'up') {
		if (phase === 'move' && !pointers.steer.has(event.pointerId)) return;
		event.preventDefault();
		event.stopPropagation();
		if (phase === 'down') {
			capturePointer(event);
			void ensureAudio();
		}
		const box = (wheelEl ?? (event.currentTarget as HTMLElement)).getBoundingClientRect();
		const steer = haulSteerFromPad(event.clientX, box.left, box.width);
		if (phase === 'down') haulPointerDown(pointers, 'steer', event.pointerId, steer);
		else if (phase === 'move') haulPointerMove(pointers, event.pointerId, steer);
		else haulPointerUp(pointers, event.pointerId);
		applyPointers();
		if (phase === 'up') save();
	}

	function onPedalPointer(
		kind: Exclude<HaulPointerKind, 'steer'>,
		event: PointerEvent,
		down: boolean
	) {
		event.preventDefault();
		event.stopPropagation();
		if (down) {
			capturePointer(event);
			void ensureAudio();
			haulPointerDown(pointers, kind, event.pointerId);
		} else {
			haulPointerUp(pointers, event.pointerId);
		}
		applyPointers();
		if (!down) save();
	}

	async function ensureAudio() {
		world.audioWanted = true;
		primeHaulAudio();
		if (audioOn) return;
		const ok = await unlockHaulAudio();
		if (!ok) return;
		audioOn = true;
		setHaulMuted(false);
		paint();
	}

	function noteScare() {
		if (world.scareCount === heardScare) return;
		if (world.scare && audioOn) {
			playHaulScare(world.scare.kind);
			heardScare = world.scareCount;
			return;
		}
		if (!world.scare) heardScare = world.scareCount;
	}

	function togglePause() {
		world.paused = !world.paused;
		if (world.paused) releaseTouch('pause');
		paint();
	}

	function toggleDock() {
		world.dockCollapsed = !world.dockCollapsed;
		save();
	}

	function restart() {
		releaseTouch('restart');
		restartHaul(world);
		save();
		paint();
	}

	function toggleReverse() {
		world.gear = world.gear === 'reverse' ? 'drive' : 'reverse';
		setHaulControl(world, 'reverse', world.gear === 'reverse' ? 1 : 0);
		paint();
	}

	function recover() {
		recoverHaul(world);
		save();
		paint();
	}

	function kmLabel(meters: number) {
		return `${(meters / 1000).toFixed(1)} km`;
	}

	const steerNow = $derived(world.steerInput);
	const steerLabel = $derived(steerNow === 0 ? '回正' : steerNow < 0 ? '左转' : '右转');

	onMount(() => {
		world = readHaulSave();
		world.audioWanted = true;
		void ensureAudio();
		if (window.matchMedia('(max-width: 320px)').matches) world.dockCollapsed = true;
		let scene: CargoScene | null = null;
		let raf = 0;
		let last = performance.now();
		const canvas = canvasEl;
		const stage = stageEl;
		if (!canvas || !stage) return;
		let resizeObserver: ResizeObserver | undefined;
		let cancelled = false;
		const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
		world.reducedMotion = motion.matches;

		const onKeyDown = (event: KeyboardEvent) => {
			void ensureAudio();
			if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
				return;
			const control = haulControlFromKeyboard(event);
			if (control.pause) {
				event.preventDefault();
				togglePause();
				return;
			}
			if (control.move === 'reverse') {
				if (!event.repeat) {
					event.preventDefault();
					toggleReverse();
				}
				return;
			}
			if (control.move) {
				event.preventDefault();
				if (control.move === 'steer') haulSteerKeyDown(keyHeld.steer, control.value ?? 0);
				if (control.move === 'throttle') keyHeld.throttle = true;
				if (control.move === 'brake') keyHeld.brake = true;
				if (control.move === 'handbrake') keyHeld.handbrake = true;
				if (!world.paused) {
					if (control.move === 'steer') {
						setHaulControl(world, 'steer', haulSteerFromHeld(keyHeld.steer));
					} else {
						setHaulControl(world, control.move, control.value ?? 1);
					}
				}
			}
			paint();
		};
		const onKeyUp = (event: KeyboardEvent) => {
			const control = haulControlFromKeyboard(event);
			if (control.move === 'steer') haulSteerKeyUp(keyHeld.steer, control.value ?? 0);
			if (control.move === 'throttle') keyHeld.throttle = false;
			if (control.move === 'brake') keyHeld.brake = false;
			if (control.move === 'handbrake') keyHeld.handbrake = false;
			applyPointers();
			if (control.move === 'handbrake') setHaulControl(world, 'handbrake', 0);
			paint();
		};

		void (async () => {
			const { mountCargoScene } = await import('./render');
			if (cancelled) return;
			scene = mountCargoScene(canvas);
			sceneRef = scene;
			if (!scene) sceneFailed = true;
			else scene.resize({ lowDetail: world.lowDetail });
			canvas.dataset.ready = '1';
			scene?.sync(world, { reducedMotion: motion.matches });
			paint();
			resizeObserver = new ResizeObserver(() => scene?.resize({ lowDetail: world.lowDetail }));
			resizeObserver.observe(stage);
			const loop = (now: number) => {
				const dt = Math.min(48, now - last);
				last = now;
				if (!world.paused && !document.hidden) {
					stepHaul(world, dt);
					setHaulEngine(world.speed, false);
				} else {
					setHaulEngine(world.speed, true);
				}
				scene?.sync(world, { reducedMotion: motion.matches });
				scene?.render(now);
				noteScare();
				paint(canvas);
				raf = requestAnimationFrame(loop);
			};
			raf = requestAnimationFrame(loop);
		})();

		const onVis = () => {
			if (document.hidden) releaseTouch('blur');
			else paint();
		};
		const onBlur = () => releaseTouch('blur');
		window.addEventListener('keydown', onKeyDown, true);
		window.addEventListener('keyup', onKeyUp, true);
		window.addEventListener('blur', onBlur);
		stage.focus({ preventScroll: true });
		document.addEventListener('visibilitychange', onVis);
		window.addEventListener('pagehide', save);
		const interval = setInterval(save, 4000);
		return () => {
			cancelled = true;
			cancelAnimationFrame(raf);
			clearInterval(interval);
			resizeObserver?.disconnect();
			window.removeEventListener('keydown', onKeyDown, true);
			window.removeEventListener('keyup', onKeyUp, true);
			window.removeEventListener('blur', onBlur);
			document.removeEventListener('visibilitychange', onVis);
			window.removeEventListener('pagehide', save);
			scene?.dispose();
			sceneRef = null;
			stopHaulAudio();
			save();
		};
	});
</script>

<svelte:head>
	<title>轻心 · {title}</title>
</svelte:head>

<div class="haul-play" class:dock-open={!world.dockCollapsed}>
	<header class="top qx-dock-glass" data-hud="top">
		<BackLink class="hud-back" href="/modules/games" label="← 返回目录" data-hud="back" />
		<h1 class="sr-only">{title}</h1>
		<ul class="stats" aria-label="重卡进度" data-hud="stats">
			<li data-hud="km">
				<b>{kmLabel(world.odometer)}</b><span>里程</span>
			</li>
			<li data-hud="speed">
				<b>{Math.abs(world.speed).toFixed(0)}</b><span>km 感</span>
			</li>
			<li data-hud="biome">
				<b>{BIOME_LABEL[world.biome]}</b><span>路况</span>
			</li>
		</ul>
		<div class="top-actions" data-hud="actions">
			<Button variant="secondary" class="hud-btn" onclick={togglePause}>
				{world.paused ? '继续' : '暂停'}
			</Button>
			<Button variant="secondary" class="hud-btn" onclick={toggleDock}>
				{world.dockCollapsed ? '展开操作' : '收起操作'}
			</Button>
		</div>
	</header>

	<div bind:this={stageEl} class="stage" data-play="cargo" tabindex="-1">
		<canvas bind:this={canvasEl} class="h-full w-full" aria-label="重卡公路"></canvas>
		{#if sceneFailed}
			<p class="fail">这台设备画不出公路。方向键仍可开车。</p>
		{/if}
		{#if world.scare}
			<div
				class="scare"
				class:still={world.reducedMotion}
				data-scare={world.scare.kind}
				role="status"
			>
				{#if world.scare.kind === 'ghost'}
					<div class="face ghost" aria-hidden="true">
						<span class="eye"></span>
						<span class="eye"></span>
						<span class="smile"></span>
					</div>
					<p>卡通幽灵：呀！</p>
				{:else}
					<div class="face alien" aria-hidden="true">
						<span class="ant"></span>
						<span class="ant right"></span>
						<span class="eye"></span>
						<span class="eye"></span>
						<span class="smile"></span>
					</div>
					<p>卡通外星人：嗨！</p>
				{/if}
			</div>
		{/if}
		<div
			bind:this={wheelEl}
			class="wheel"
			data-wheel="1"
			data-steer={steerNow}
			role="slider"
			aria-label="方向盘"
			aria-valuemin="-1"
			aria-valuemax="1"
			aria-valuenow={steerNow}
			aria-valuetext={steerLabel}
			tabindex="0"
			onpointerdown={(event) => onSteerPointer(event, 'down')}
			onpointermove={(event) => onSteerPointer(event, 'move')}
			onpointerup={(event) => onSteerPointer(event, 'up')}
			onpointercancel={(event) => onSteerPointer(event, 'up')}
			onlostpointercapture={(event) => onSteerPointer(event, 'up')}
		>
			<div class="wheel-face" style="transform: rotate({steerNow * 78}deg)">
				<span class="spoke"></span>
				<span class="spoke cross"></span>
				<span class="hub"></span>
			</div>
			<span class="wheel-label">{steerLabel}</span>
		</div>
		<div class="pedals">
			<button
				type="button"
				class="pedal go"
				aria-label="油门"
				data-throttle-held={world.throttle > 0 ? '1' : '0'}
				onpointerdown={(event) => onPedalPointer('throttle', event, true)}
				onpointerup={(event) => onPedalPointer('throttle', event, false)}
				onpointercancel={(event) => onPedalPointer('throttle', event, false)}
				onlostpointercapture={(event) => onPedalPointer('throttle', event, false)}
			>
				油门
			</button>
			<button
				type="button"
				class="pedal stop"
				aria-label="刹车"
				onpointerdown={(event) => onPedalPointer('brake', event, true)}
				onpointerup={(event) => onPedalPointer('brake', event, false)}
				onpointercancel={(event) => onPedalPointer('brake', event, false)}
				onlostpointercapture={(event) => onPedalPointer('brake', event, false)}
			>
				刹车
			</button>
			<button type="button" class="pedal rev" aria-label="倒车" onclick={toggleReverse}>
				{world.gear === 'reverse' ? '前进' : '倒车'}
			</button>
		</div>
	</div>

	{#if !world.dockCollapsed}
		<section class="dock qx-dock-glass" aria-label="重卡操作" data-haul-dock>
			<p class="hint" aria-live="polite">
				<span class="notice">{world.notice}</span>
				<span class="need">{HAUL_HELP}</span>
			</p>
			<div class="actions">
				<button type="button" class="dock-btn" onclick={recover}>回收</button>
				<button type="button" class="dock-btn" onclick={toggleReverse}>
					{world.gear === 'reverse' ? '挂前进' : '挂倒车'}
				</button>
				<button type="button" class="dock-btn" onclick={restart}>重新开始</button>
			</div>
		</section>
	{/if}
</div>

<style>
	.haul-play {
		position: relative;
		display: flex;
		flex-direction: column;
		height: 100dvh;
		min-height: 0;
		overflow: hidden;
		background: #1a1410;
	}

	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.4rem;
		margin: 0.28rem 0.45rem 0;
		padding: 0.18rem 0.45rem;
		padding-top: max(0.18rem, env(safe-area-inset-top));
		border-radius: 0.9rem;
		z-index: 12;
		flex-shrink: 0;
	}

	.top :global(a:not(.qx-back)),
	.top :global(button) {
		min-height: 1.8rem;
		padding-inline: 0.45rem;
		font-size: 0.78rem;
		line-height: 1.15;
		white-space: nowrap;
	}

	.haul-play :global(.hud-back) {
		flex: 0 0 auto;
	}

	.stats {
		display: flex;
		flex: 1 1 auto;
		justify-content: center;
		gap: 1rem;
		min-width: 0;
		font-variant-numeric: tabular-nums;
	}

	.stats li {
		display: flex;
		flex-direction: column;
		align-items: center;
		white-space: nowrap;
		font-size: 0.92rem;
		font-weight: 600;
		line-height: 1.05;
	}

	.stats span {
		font-size: 0.58rem;
		font-weight: 500;
		color: var(--qx-muted);
	}

	.top-actions {
		display: flex;
		gap: 0.35rem;
		flex-shrink: 0;
		margin-left: auto;
	}

	.stage {
		position: relative;
		flex: 1;
		min-height: 0;
		touch-action: none;
		outline: none;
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

	.scare {
		position: absolute;
		left: 50%;
		top: 40%;
		z-index: 7;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		min-width: 8.2rem;
		padding: 0.5rem 0.75rem 0.6rem;
		border-radius: 1.15rem;
		pointer-events: none;
		transform: translate(-50%, -50%);
		color: var(--qx-text);
		background: color-mix(in oklab, var(--qx-card) 84%, transparent);
		border: 2px solid color-mix(in oklab, var(--qx-text) 32%, transparent);
		box-shadow:
			0 18px 36px -18px rgb(0 0 0 / 0.45),
			inset 0 1px 0 color-mix(in oklab, white 60%, transparent);
		animation: spook-pop 0.28s cubic-bezier(0.16, 1.4, 0.4, 1) both;
	}

	.scare::before {
		content: '';
		position: absolute;
		inset: -1.5rem;
		z-index: -1;
		border-radius: 999px;
		background: radial-gradient(
			circle,
			color-mix(in oklab, #c4b5fd 72%, transparent),
			transparent 68%
		);
	}

	.scare[data-scare='alien']::before {
		background: radial-gradient(
			circle,
			color-mix(in oklab, #bef264 68%, transparent),
			transparent 68%
		);
	}

	.scare p {
		margin: 0;
		font-size: 0.92rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.face {
		position: relative;
		width: 4.4rem;
		height: 4.8rem;
	}

	.face.ghost {
		border-radius: 2.2rem 2.2rem 1.1rem 1.1rem;
		background: linear-gradient(#fff, #ddd6fe);
		box-shadow: inset 0 0 0 3px #5b21b6;
	}

	.face.alien {
		border-radius: 2.2rem 2.2rem 1.4rem 1.4rem;
		background: linear-gradient(#d9f99d, #84cc16);
		box-shadow: inset 0 0 0 3px #14532d;
	}

	.eye,
	.smile,
	.ant {
		position: absolute;
		display: block;
	}

	.ghost .eye {
		top: 1.35rem;
		width: 0.72rem;
		height: 0.9rem;
		border-radius: 999px;
		background: #312e81;
	}

	.ghost .eye:first-child {
		left: 0.85rem;
	}

	.ghost .eye:nth-child(2) {
		right: 0.85rem;
	}

	.alien .eye {
		top: 1.55rem;
		width: 0.85rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #0f172a;
		box-shadow: inset 0.16rem 0.18rem 0 #fff;
	}

	.alien .eye:nth-child(3) {
		left: 0.7rem;
	}

	.alien .eye:nth-child(4) {
		right: 0.7rem;
	}

	.ghost .smile,
	.alien .smile {
		left: 1.35rem;
		width: 1.55rem;
		height: 0.7rem;
		border: 3px solid #fb7185;
		border-top: 0;
		border-radius: 0 0 1rem 1rem;
		background: transparent;
	}

	.ghost .smile {
		top: 2.55rem;
	}

	.alien .smile {
		top: 2.85rem;
		border-color: #14532d;
	}

	.ant {
		top: 0.15rem;
		width: 3px;
		height: 0.7rem;
		border-radius: 999px;
		background: #14532d;
	}

	.ant::after {
		content: '';
		position: absolute;
		left: -0.18rem;
		top: -0.28rem;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #d9f99d;
		box-shadow: inset 0 0 0 2px #14532d;
	}

	.ant:not(.right) {
		left: 1.15rem;
	}

	.ant.right {
		right: 1.15rem;
	}

	@keyframes spook-pop {
		0% {
			transform: translate(-50%, -42%) scale(0.2) rotate(-8deg);
			opacity: 0;
		}
		60% {
			transform: translate(-50%, -50%) scale(1.08) rotate(3deg);
			opacity: 1;
		}
		100% {
			transform: translate(-50%, -50%) scale(1) rotate(0);
			opacity: 1;
		}
	}

	.wheel {
		display: none;
		position: absolute;
		left: 0.45rem;
		bottom: 0.65rem;
		width: 7.25rem;
		height: 7.25rem;
		z-index: 8;
		touch-action: none;
		pointer-events: auto;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		user-select: none;
	}

	.wheel-face {
		width: 5.6rem;
		height: 5.6rem;
		border-radius: 999px;
		border: 0.55rem solid color-mix(in srgb, var(--qx-primary) 82%, #0b1220);
		background: color-mix(in srgb, #111827 70%, transparent);
		box-shadow:
			0 8px 22px rgba(0, 0, 0, 0.35),
			inset 0 0 0 2px rgba(255, 255, 255, 0.18);
		position: relative;
		pointer-events: none;
	}

	.spoke {
		position: absolute;
		left: 50%;
		top: 18%;
		width: 0.38rem;
		height: 64%;
		margin-left: -0.19rem;
		border-radius: 999px;
		background: color-mix(in srgb, white 70%, var(--qx-primary));
	}

	.spoke.cross {
		transform: rotate(90deg);
	}

	.hub {
		position: absolute;
		inset: 34%;
		border-radius: 999px;
		background: color-mix(in srgb, var(--qx-accent-coral) 70%, #1e293b);
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.25);
	}

	.wheel-label {
		font-size: 0.72rem;
		font-weight: 700;
		color: white;
		text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
		pointer-events: none;
	}

	.pedals {
		display: none;
		position: absolute;
		right: 0.55rem;
		bottom: 0.7rem;
		flex-direction: column;
		gap: 0.4rem;
		z-index: 8;
		pointer-events: auto;
	}

	.pedal {
		min-width: 44px;
		min-height: 44px;
		padding: 0.55rem 0.85rem;
		border: 0;
		border-radius: 0.9rem;
		font-weight: 700;
		color: white;
		background: color-mix(in srgb, var(--qx-primary) 82%, black);
		touch-action: none;
	}

	.pedal.stop {
		background: color-mix(in srgb, var(--qx-accent-coral) 80%, black);
	}

	.pedal.rev {
		background: color-mix(in srgb, var(--qx-accent-teal) 70%, black);
	}

	.dock {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		bottom: max(0.28rem, env(safe-area-inset-bottom));
		margin: 0;
		padding: 0.26rem 0.48rem 0.3rem;
		border-radius: 0.9rem;
		z-index: 11;
	}

	.hint {
		margin: 0 0 0.18rem;
		font-size: 0.68rem;
		line-height: 1.25;
		color: var(--qx-muted);
		text-wrap: pretty;
	}

	.hint .need {
		font-weight: 700;
		color: var(--qx-text);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.28rem;
		margin: 0;
	}

	.dock-btn {
		min-height: 1.65rem;
		padding: 0.05rem 0.55rem;
		border-radius: 0.6rem;
		border: 1px solid color-mix(in oklab, white 34%, var(--qx-line));
		background: color-mix(in oklab, var(--qx-card) 46%, transparent);
		color: var(--qx-text);
		font-size: 0.72rem;
		font-weight: 700;
		line-height: 1.2;
	}

	.dock-btn:focus-visible {
		outline: 2px solid var(--qx-primary);
		outline-offset: 2px;
	}

	.scare.still {
		animation: none;
		transform: translate(-50%, -50%);
	}

	@media (prefers-reduced-motion: reduce) {
		.scare,
		.scare.still {
			animation: none;
			transform: translate(-50%, -50%);
		}
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	@media (pointer: coarse) {
		.wheel,
		.pedals {
			display: flex;
		}
	}

	@media (pointer: coarse), (max-width: 720px) {
		.dock-open .wheel,
		.dock-open .pedals {
			bottom: calc(4.15rem + env(safe-area-inset-bottom));
		}
	}

	@media (max-width: 720px) {
		.top {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			align-items: center;
			column-gap: 0.4rem;
			row-gap: 0.28rem;
		}

		.haul-play :global(.hud-back) {
			grid-column: 1;
			grid-row: 1;
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.top-actions {
			grid-column: 2;
			grid-row: 1;
			margin-left: 0;
		}

		.stats {
			grid-column: 1 / -1;
			grid-row: 2;
			justify-content: space-around;
			gap: 0.35rem;
			flex: 0 0 auto;
		}

		.wheel,
		.pedals {
			display: flex;
		}

		.top :global(.hud-btn) {
			min-width: 0;
			min-height: 1.75rem;
			padding-inline: 0.4rem;
			font-size: 0.75rem;
		}
	}

	@media (max-width: 320px) {
		.hint {
			display: none;
		}
	}

	@media (max-width: 430px) {
		.stats span {
			font-size: 0.58rem;
		}

		.dock {
			padding: 0.22rem 0.4rem 0.26rem;
		}

		.hint {
			font-size: 0.64rem;
		}

		.wheel {
			width: 6.6rem;
			height: 6.6rem;
		}

		.wheel-face {
			width: 5.1rem;
			height: 5.1rem;
		}
	}
</style>
