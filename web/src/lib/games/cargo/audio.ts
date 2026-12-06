type Graph = {
	ctx: AudioContext;
	master: GainNode;
	engine: OscillatorNode;
	rumble: OscillatorNode;
	gain: GainNode;
};

let graph: Graph | null = null;
let pendingCtx: AudioContext | null = null;
let unlocked = false;

export function haulAudioUnlocked() {
	return unlocked;
}

function audioContext() {
	const AudioCtx =
		window.AudioContext ||
		(window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
	if (!AudioCtx) return null;
	try {
		return new AudioCtx();
	} catch {
		return null;
	}
}

function sharedContext() {
	if (graph) return graph.ctx;
	if (!pendingCtx) pendingCtx = audioContext();
	return pendingCtx;
}

/** Resume inside a key or pointer handler so autoplay can start. */
export function primeHaulAudio() {
	try {
		const ctx = sharedContext();
		if (ctx && ctx.state === 'suspended') void ctx.resume();
	} catch {
		// autoplay policy
	}
}

export async function unlockHaulAudio() {
	const ctx = sharedContext();
	if (!ctx) return false;
	try {
		if (ctx.state === 'suspended') await ctx.resume();
	} catch {
		return false;
	}
	if (ctx.state !== 'running') return false;
	if (!graph) {
		const master = ctx.createGain();
		master.gain.value = 0.14;
		master.connect(ctx.destination);
		const gain = ctx.createGain();
		gain.gain.value = 0.04;
		const engine = ctx.createOscillator();
		engine.type = 'sawtooth';
		engine.frequency.value = 48;
		const rumble = ctx.createOscillator();
		rumble.type = 'triangle';
		rumble.frequency.value = 36;
		const filter = ctx.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.value = 220;
		engine.connect(filter);
		rumble.connect(filter);
		filter.connect(gain);
		gain.connect(master);
		engine.start();
		rumble.start();
		graph = { ctx, master, engine, rumble, gain };
	}
	unlocked = true;
	return true;
}

export function setHaulMuted(muted: boolean) {
	if (!graph) return;
	graph.master.gain.value = muted ? 0 : 0.14;
}

export function setHaulEngine(speed: number, paused: boolean) {
	if (!graph) return;
	const abs = Math.abs(speed);
	graph.engine.frequency.value = 42 + abs * 6.4;
	graph.rumble.frequency.value = 28 + abs * 1.8;
	graph.gain.gain.value = paused ? 0.01 : 0.03 + Math.min(0.09, abs * 0.004);
}

export function playHaulScare(kind: 'ghost' | 'alien') {
	if (!graph) return;
	const now = graph.ctx.currentTime;
	const osc = graph.ctx.createOscillator();
	const gain = graph.ctx.createGain();
	osc.type = 'sine';
	osc.frequency.setValueAtTime(kind === 'ghost' ? 494 : 660, now);
	osc.frequency.exponentialRampToValueAtTime(kind === 'ghost' ? 330 : 880, now + 0.16);
	gain.gain.setValueAtTime(0.0001, now);
	gain.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
	gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
	osc.connect(gain);
	gain.connect(graph.master);
	osc.start(now);
	osc.stop(now + 0.22);
}

export function stopHaulAudio() {
	pendingCtx = null;
	if (!graph) {
		unlocked = false;
		return;
	}
	try {
		graph.engine.stop();
		graph.rumble.stop();
		void graph.ctx.close();
	} catch {
		// already closed
	}
	graph = null;
	unlocked = false;
}
