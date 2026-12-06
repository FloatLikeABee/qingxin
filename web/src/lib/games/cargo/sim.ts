export const DT_CAP = 48;
export const ROAD_POOL = 12;
export const TREE_POOL = 80;
export const BUILDING_POOL = 40;
export const CAR_POOL = 6;
export const SPOOK_POOL = 10;
export const SCARE_MS = 1600;
export const HAUL_HELP = 'A/D 转，W 油，S 刹，R 倒。';
export const WHEELBASE = 6.4;
export const MAX_SPEED = 26;
export const MAX_REVERSE = 7;
export const MIN_RADIUS = 18;

export type Biome = 'highway' | 'city' | 'country';
export type Gear = 'drive' | 'reverse';
export type HaulControl = 'throttle' | 'brake' | 'steer' | 'reverse' | 'handbrake';

export type Sample = { x: number; z: number; yaw: number; s: number };

export type RoadPiece = {
	id: string;
	seq: number;
	biome: Biome;
	width: number;
	length: number;
	angle: number;
	startX: number;
	startZ: number;
	startYaw: number;
	endX: number;
	endZ: number;
	endYaw: number;
	samples: Sample[];
	exits: string[];
	parentId: string | null;
	branch: 'main' | 'exit' | 'only';
	frontier: boolean;
	exitSide: 'left' | 'right' | '';
};

export type SceneryBit = {
	id: string;
	kind: 'tree' | 'building' | 'sign' | 'field';
	x: number;
	z: number;
	yaw: number;
	biome: Biome;
	pieceId: string;
};

export type DummyCar = {
	id: string;
	pieceId: string;
	s: number;
	lane: number;
	speed: number;
};

export type SpookKind = 'ghost' | 'alien';

export type RoadSpook = {
	id: string;
	kind: SpookKind;
	pieceId: string;
	s: number;
	lane: number;
};

export type HaulScare = {
	kind: SpookKind;
	until: number;
};

export function haulResumeNotice(odometer: number) {
	if (odometer > 40) return `已开 ${(odometer / 1000).toFixed(1)} 公里。`;
	return '弯要提前打。';
}

export type HaulWorld = {
	seed: number;
	seq: number;
	pieces: RoadPiece[];
	trees: SceneryBit[];
	buildings: SceneryBit[];
	cars: DummyCar[];
	spooks: RoadSpook[];
	scare: HaulScare | null;
	scareCount: number;
	x: number;
	z: number;
	yaw: number;
	speed: number;
	steer: number;
	steerInput: number;
	throttle: number;
	brake: number;
	handbrake: boolean;
	gear: Gear;
	trailerYaw: number;
	odometer: number;
	onRoad: boolean;
	biome: Biome;
	forkNearby: boolean;
	exitSide: 'left' | 'right' | '';
	along: number;
	pieceLength: number;
	pieceId: string;
	lateral: number;
	notice: string;
	paused: boolean;
	lowDetail: boolean;
	reducedMotion: boolean;
	audioWanted: boolean;
	dockCollapsed: boolean;
	recovered: boolean;
	recoverCount: number;
	stuckT: number;
	offRoadT: number;
	t: number;
	cargoLog: string[];
	checkpoint: { x: number; z: number; yaw: number; trailerYaw: number; biome: Biome };
	freeRoad: string[];
	freeTree: string[];
	freeBuild: string[];
	freeCar: string[];
	freeSpook: string[];
	nextRoad: number;
	nextTree: number;
	nextBuild: number;
	nextCar: number;
	nextSpook: number;
	rng: () => number;
};

const WIDTH: Record<Biome, number> = { highway: 16.5, city: 12.2, country: 8.8 };
const LEN: Record<Biome, number> = { highway: 92, city: 74, country: 84 };

function wrap(a: number) {
	while (a > Math.PI) a -= Math.PI * 2;
	while (a < -Math.PI) a += Math.PI * 2;
	return a;
}

/** Three.js-native heading: yaw 0 faces world −Z, driver right is +X. */
export function haulAhead(yaw: number) {
	return { x: Math.sin(yaw), z: -Math.cos(yaw) };
}

export function haulRight(yaw: number) {
	return { x: Math.cos(yaw), z: Math.sin(yaw) };
}

function clamp(n: number, min: number, max: number) {
	return Math.min(max, Math.max(min, n));
}

function mulberry32(seed: number) {
	let a = seed >>> 0;
	return () => {
		a += 0x6d2b79f5;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function nextBiome(b: Biome): Biome {
	if (b === 'highway') return 'city';
	if (b === 'city') return 'country';
	return 'highway';
}

function alloc(
	free: string[],
	prefix: string,
	world: HaulWorld,
	kind: 'road' | 'tree' | 'build' | 'car' | 'spook'
) {
	const reused = free.pop();
	if (reused) return reused;
	if (kind === 'road') {
		world.nextRoad += 1;
		return `${prefix}${world.nextRoad}`;
	}
	if (kind === 'tree') {
		world.nextTree += 1;
		return `${prefix}${world.nextTree}`;
	}
	if (kind === 'build') {
		world.nextBuild += 1;
		return `${prefix}${world.nextBuild}`;
	}
	if (kind === 'car') {
		world.nextCar += 1;
		return `${prefix}${world.nextCar}`;
	}
	world.nextSpook += 1;
	return `${prefix}${world.nextSpook}`;
}

export function minPieceRadius(piece: RoadPiece) {
	if (Math.abs(piece.angle) < 0.02) return 400;
	return piece.length / Math.abs(piece.angle);
}

export function pieceConnected(world: HaulWorld, id: string) {
	const piece = world.pieces.find((p) => p.id === id);
	if (!piece) return false;
	if (piece.frontier) return true;
	return piece.exits.some((ex) => world.pieces.some((p) => p.id === ex));
}

export function haulSpineDepth(world: HaulWorld) {
	const here = world.pieces.find((p) => p.id === world.pieceId);
	if (!here) return 0;
	let depth = 0;
	let piece: RoadPiece | null = here;
	while (piece && depth < 8) {
		const child = mainChild(world, piece);
		if (!child) break;
		depth += 1;
		piece = child;
	}
	return depth;
}

export function haulJointGaps(world: HaulWorld) {
	const gaps: number[] = [];
	for (const piece of world.pieces) {
		for (const id of piece.exits) {
			const child = world.pieces.find((p) => p.id === id);
			if (!child) continue;
			gaps.push(Math.hypot(child.startX - piece.endX, child.startZ - piece.endZ));
		}
	}
	return gaps;
}

function mainChild(world: HaulWorld, piece: RoadPiece) {
	const kids = piece.exits
		.map((id) => world.pieces.find((p) => p.id === id))
		.filter((p): p is RoadPiece => Boolean(p));
	return kids.find((p) => p.branch !== 'exit') ?? kids[0] ?? null;
}

function keepPieceIds(world: HaulWorld, here: RoadPiece) {
	const keep = new Set<string>([here.id]);
	if (here.parentId) {
		keep.add(here.parentId);
		const parent = world.pieces.find((p) => p.id === here.parentId);
		if (parent) {
			for (const id of parent.exits) keep.add(id);
		}
	}
	for (const id of here.exits) keep.add(id);
	let piece: RoadPiece | null = here;
	for (let i = 0; i < 6; i++) {
		if (!piece) break;
		keep.add(piece.id);
		for (const id of piece.exits) keep.add(id);
		piece = mainChild(world, piece);
	}
	return keep;
}

function fillSamples(piece: RoadPiece) {
	const n = Math.max(6, Math.ceil(piece.length / 4));
	const ds = piece.length / n;
	const k = piece.angle / piece.length;
	const samples: Sample[] = [];
	let x = piece.startX;
	let z = piece.startZ;
	let yaw = piece.startYaw;
	for (let i = 0; i <= n; i++) {
		samples.push({ x, z, yaw, s: i * ds });
		yaw += k * ds;
		const ahead = haulAhead(yaw);
		x += ahead.x * ds;
		z += ahead.z * ds;
	}
	const last = samples[samples.length - 1]!;
	piece.samples = samples;
	piece.endX = last.x;
	piece.endZ = last.z;
	piece.endYaw = last.yaw;
}

function makePiece(
	world: HaulWorld,
	from: { x: number; z: number; yaw: number },
	biome: Biome,
	opts: { angle: number; length?: number; parentId: string | null; branch: RoadPiece['branch'] }
): RoadPiece {
	const length = opts.length ?? LEN[biome];
	const absA = Math.abs(opts.angle);
	const minR = biome === 'highway' ? 28 : biome === 'country' ? 22 : MIN_RADIUS;
	const angle =
		absA < 0.02 ? 0 : absA < length / minR ? opts.angle : (Math.sign(opts.angle) * length) / minR;
	const piece: RoadPiece = {
		id: alloc(world.freeRoad, 'r', world, 'road'),
		seq: world.seq,
		biome,
		width: WIDTH[biome],
		length,
		angle,
		startX: from.x,
		startZ: from.z,
		startYaw: from.yaw,
		endX: from.x,
		endZ: from.z,
		endYaw: from.yaw,
		samples: [],
		exits: [],
		parentId: opts.parentId,
		branch: opts.branch,
		frontier: true,
		exitSide: ''
	};
	world.seq += 1;
	fillSamples(piece);
	world.pieces.push(piece);
	return piece;
}

function link(parent: RoadPiece, child: RoadPiece) {
	parent.exits.push(child.id);
	parent.frontier = false;
}

function scatterScenery(world: HaulWorld, piece: RoadPiece) {
	const treeN = world.lowDetail ? 2 : piece.biome === 'city' ? 2 : 5;
	const buildN = world.lowDetail
		? 1
		: piece.biome === 'city'
			? 4
			: piece.biome === 'highway'
				? 1
				: 2;
	for (let i = 0; i < treeN && world.trees.length < TREE_POOL; i++) {
		const s = piece.samples[1 + Math.floor(world.rng() * (piece.samples.length - 2))]!;
		const side = world.rng() < 0.5 ? -1 : 1;
		const lat = side * (piece.width / 2 + 6 + world.rng() * 10);
		const right = haulRight(s.yaw);
		world.trees.push({
			id: alloc(world.freeTree, 't', world, 'tree'),
			kind: piece.biome === 'country' ? 'field' : 'tree',
			x: s.x + right.x * lat,
			z: s.z + right.z * lat,
			yaw: s.yaw,
			biome: piece.biome,
			pieceId: piece.id
		});
	}
	for (let i = 0; i < buildN && world.buildings.length < BUILDING_POOL; i++) {
		const s = piece.samples[1 + Math.floor(world.rng() * (piece.samples.length - 2))]!;
		const side = i % 2 === 0 ? 1 : -1;
		const lat = side * (piece.width / 2 + 10 + world.rng() * 8);
		const right = haulRight(s.yaw);
		world.buildings.push({
			id: alloc(world.freeBuild, 'b', world, 'build'),
			kind: piece.biome === 'city' ? 'building' : 'sign',
			x: s.x + right.x * lat,
			z: s.z + right.z * lat,
			yaw: s.yaw,
			biome: piece.biome,
			pieceId: piece.id
		});
	}
	if (world.cars.length < CAR_POOL && piece.seq > 2 && world.rng() > 0.55) {
		world.cars.push({
			id: alloc(world.freeCar, 'c', world, 'car'),
			pieceId: piece.id,
			s: 8 + world.rng() * (piece.length - 16),
			lane: world.rng() < 0.5 ? -1 : 1,
			speed: 9 + world.rng() * 6
		});
	}
	placeSpook(world, piece);
}

function spookPlan(piece: RoadPiece): { kind: SpookKind; s: number } | null {
	if (piece.branch === 'exit') return null;
	if (piece.seq === 0) return { kind: 'ghost', s: Math.min(72, piece.length * 0.64) };
	if (piece.seq === 1) return { kind: 'alien', s: piece.length * 0.5 };
	if (piece.seq % 4 !== 0) return null;
	return { kind: piece.seq % 8 === 0 ? 'alien' : 'ghost', s: piece.length * 0.58 };
}

function placeSpook(world: HaulWorld, piece: RoadPiece) {
	const plan = spookPlan(piece);
	if (!plan || world.spooks.length >= SPOOK_POOL) return;
	if (world.spooks.some((spook) => spook.pieceId === piece.id)) return;
	world.spooks.push({
		id: alloc(world.freeSpook, 's', world, 'spook'),
		kind: plan.kind,
		pieceId: piece.id,
		s: plan.s,
		lane: 0
	});
}

function recyclePiece(world: HaulWorld, piece: RoadPiece) {
	world.pieces = world.pieces.filter((p) => p.id !== piece.id);
	world.freeRoad.push(piece.id);
	const dropTrees = world.trees.filter((t) => t.pieceId === piece.id);
	for (const t of dropTrees) world.freeTree.push(t.id);
	world.trees = world.trees.filter((t) => t.pieceId !== piece.id);
	const dropB = world.buildings.filter((b) => b.pieceId === piece.id);
	for (const b of dropB) world.freeBuild.push(b.id);
	world.buildings = world.buildings.filter((b) => b.pieceId !== piece.id);
	const dropC = world.cars.filter((c) => c.pieceId === piece.id);
	for (const c of dropC) world.freeCar.push(c.id);
	world.cars = world.cars.filter((c) => c.pieceId !== piece.id);
	const dropS = world.spooks.filter((spook) => spook.pieceId === piece.id);
	for (const spook of dropS) world.freeSpook.push(spook.id);
	world.spooks = world.spooks.filter((spook) => spook.pieceId !== piece.id);
	for (const other of world.pieces) {
		other.exits = other.exits.filter((id) => id !== piece.id);
	}
}

export type RoadHit = {
	piece: RoadPiece;
	sample: Sample;
	lateral: number;
	along: number;
	dist: number;
};

export function projectPoint(
	world: HaulWorld,
	x: number,
	z: number,
	yaw = world.yaw
): RoadHit | null {
	let best: RoadHit | null = null;
	const here = world.pieces.find((p) => p.id === world.pieceId);
	const preferred = new Set<string>();
	if (here) {
		preferred.add(here.id);
		for (const id of here.exits) preferred.add(id);
		if (here.parentId) preferred.add(here.parentId);
	}
	for (const piece of world.pieces) {
		for (const sample of piece.samples) {
			const dx = x - sample.x;
			const dz = z - sample.z;
			let dist = dx * dx + dz * dz;
			const align = Math.cos(wrap(sample.yaw - yaw));
			if (align < 0.2) dist += 80;
			else dist -= align * 6;
			if (preferred.has(piece.id)) dist -= 18;
			if (best && dist >= best.dist) continue;
			const right = haulRight(sample.yaw);
			const ahead = haulAhead(sample.yaw);
			const lat = dx * right.x + dz * right.z;
			const along = dx * ahead.x + dz * ahead.z;
			best = { piece, sample, lateral: lat, along, dist };
		}
	}
	return best;
}

function growFrom(world: HaulWorld, parent: RoadPiece) {
	if (parent.exits.length > 0) return;
	const from = { x: parent.endX, z: parent.endZ, yaw: parent.endYaw };
	let biome = parent.biome;
	if (parent.branch !== 'exit' && Math.floor(parent.seq / 3) !== Math.floor((parent.seq + 1) / 3)) {
		biome = nextBiome(parent.biome);
	}
	const fork = (parent.seq === 1 || parent.seq % 3 === 2) && parent.branch !== 'exit';
	const bend = (world.rng() - 0.5) * 0.1;
	const main = makePiece(world, from, biome, {
		angle: bend,
		parentId: parent.id,
		branch: fork ? 'main' : 'only'
	});
	link(parent, main);
	scatterScenery(world, main);
	if (fork) {
		const side: 'left' | 'right' = world.rng() < 0.5 ? 'left' : 'right';
		const exit = makePiece(world, from, nextBiome(biome), {
			angle: side === 'left' ? 0.4 : -0.4,
			length: 88,
			parentId: parent.id,
			branch: 'exit'
		});
		exit.exitSide = side;
		main.exitSide = side;
		parent.exitSide = side;
		link(parent, exit);
		scatterScenery(world, exit);
	}
}

function ensureAhead(world: HaulWorld) {
	const hit = projectPoint(world, world.x, world.z);
	const here = hit?.piece ?? world.pieces[0];
	if (!here) return;
	let piece: RoadPiece | null = here;
	for (let i = 0; i < 6; i++) {
		if (!piece) break;
		if (piece.exits.length === 0) growFrom(world, piece);
		const kids = piece.exits
			.map((id) => world.pieces.find((p) => p.id === id))
			.filter((p): p is RoadPiece => Boolean(p));
		for (const kid of kids) {
			if (kid.exits.length === 0) growFrom(world, kid);
		}
		piece = mainChild(world, piece);
	}
	const parent = world.pieces.find((p) => p.id === here.parentId);
	for (const near of [here, parent]) {
		if (!near) continue;
		for (const id of near.exits) {
			const child = world.pieces.find((p) => p.id === id);
			if (child && child.exits.length === 0) growFrom(world, child);
		}
	}
	const keep = keepPieceIds(world, here);
	for (const extra of [...world.pieces]) {
		if (keep.has(extra.id)) continue;
		if (extra.seq < here.seq - 1) recyclePiece(world, extra);
	}
	while (world.pieces.length > ROAD_POOL) {
		const drop = world.pieces.filter((p) => !keep.has(p.id)).sort((a, b) => a.seq - b.seq)[0];
		if (!drop) break;
		recyclePiece(world, drop);
	}
}

export function poseOnPiece(piece: RoadPiece, s: number, lane = 0) {
	const t = clamp(s / piece.length, 0, 1);
	const idx = Math.min(piece.samples.length - 1, Math.floor(t * (piece.samples.length - 1)));
	const sample = piece.samples[idx]!;
	const lat = lane * 5.4;
	const right = haulRight(sample.yaw);
	return {
		x: sample.x + right.x * lat,
		z: sample.z + right.z * lat,
		yaw: sample.yaw
	};
}

export function dummyCarPose(world: HaulWorld, car: DummyCar) {
	const piece = world.pieces.find((p) => p.id === car.pieceId);
	if (!piece) return null;
	return poseOnPiece(piece, car.s, car.lane);
}

export function spookPose(world: HaulWorld, spook: RoadSpook) {
	const piece = world.pieces.find((p) => p.id === spook.pieceId);
	if (!piece) return null;
	return poseOnPiece(piece, spook.s, spook.lane);
}

export function haulPools(world: HaulWorld) {
	return {
		roads: world.pieces.length,
		trees: world.trees.length,
		buildings: world.buildings.length,
		cars: world.cars.length,
		spooks: world.spooks.length
	};
}

export function createHaul(
	seed = 1,
	opts?: { biome?: Biome; x?: number; z?: number; yaw?: number }
): HaulWorld {
	const rng = mulberry32(seed);
	const world: HaulWorld = {
		seed,
		seq: 0,
		pieces: [],
		trees: [],
		buildings: [],
		cars: [],
		spooks: [],
		scare: null,
		scareCount: 0,
		x: 0,
		z: 0,
		yaw: 0,
		speed: 7,
		steer: 0,
		steerInput: 0,
		throttle: 0,
		brake: 0,
		handbrake: false,
		gear: 'drive',
		trailerYaw: 0,
		odometer: 0,
		onRoad: true,
		biome: opts?.biome ?? 'highway',
		forkNearby: false,
		exitSide: '',
		along: 0,
		pieceLength: 110,
		pieceId: '',
		lateral: 0,
		notice: haulResumeNotice(0),
		paused: false,
		lowDetail: false,
		reducedMotion: false,
		audioWanted: true,
		dockCollapsed: false,
		recovered: false,
		recoverCount: 0,
		stuckT: 0,
		offRoadT: 0,
		t: 0,
		cargoLog: [],
		checkpoint: { x: 0, z: 8, yaw: 0, trailerYaw: 0, biome: 'highway' },
		freeRoad: [],
		freeTree: [],
		freeBuild: [],
		freeCar: [],
		freeSpook: [],
		nextRoad: 0,
		nextTree: 0,
		nextBuild: 0,
		nextCar: 0,
		nextSpook: 0,
		rng
	};
	const first = makePiece(
		world,
		{ x: opts?.x ?? 0, z: opts?.z ?? 0, yaw: opts?.yaw ?? 0 },
		opts?.biome ?? 'highway',
		{ angle: 0, length: 110, parentId: null, branch: 'only' }
	);
	scatterScenery(world, first);
	const pose = poseOnPiece(first, 12);
	world.x = pose.x;
	world.z = pose.z;
	world.yaw = pose.yaw;
	world.trailerYaw = pose.yaw;
	world.checkpoint = {
		x: world.x,
		z: world.z,
		yaw: world.yaw,
		trailerYaw: world.trailerYaw,
		biome: first.biome
	};
	world.pieceId = first.id;
	ensureAhead(world);
	return world;
}

export function setHaulControl(world: HaulWorld, control: HaulControl, value: number) {
	if (control === 'throttle') world.throttle = clamp(value, 0, 1);
	if (control === 'brake') world.brake = clamp(value, 0, 1);
	if (control === 'steer') world.steerInput = clamp(value, -1, 1);
	if (control === 'handbrake') world.handbrake = value > 0.5;
	if (control === 'reverse') world.gear = value > 0.5 ? 'reverse' : 'drive';
}

export function haulControlFromKeyboard(event: { key: string; code: string }): {
	move?: HaulControl;
	pause?: boolean;
	value?: number;
} {
	const key = event.key;
	if (key === 'a' || key === 'A' || key === 'ArrowLeft') return { move: 'steer', value: -1 };
	if (key === 'd' || key === 'D' || key === 'ArrowRight') return { move: 'steer', value: 1 };
	if (key === 'w' || key === 'W' || key === 'ArrowUp') return { move: 'throttle', value: 1 };
	if (key === 's' || key === 'S' || key === 'ArrowDown') return { move: 'brake', value: 1 };
	if (key === 'r' || key === 'R') return { move: 'reverse', value: 1 };
	if (key === ' ' || event.code === 'Space') return { move: 'handbrake', value: 1 };
	if (key === 'p' || key === 'P') return { pause: true };
	return {};
}

export function recoverHaul(world: HaulWorld) {
	const hit =
		projectPoint(world, world.checkpoint.x, world.checkpoint.z, world.checkpoint.yaw) ??
		projectPoint(world, world.x, world.z);
	if (hit) {
		world.x = hit.sample.x;
		world.z = hit.sample.z;
		world.yaw = hit.sample.yaw;
		world.trailerYaw = hit.sample.yaw;
		world.pieceId = hit.piece.id;
		world.biome = hit.piece.biome;
		world.checkpoint = {
			x: hit.sample.x,
			z: hit.sample.z,
			yaw: hit.sample.yaw,
			trailerYaw: hit.sample.yaw,
			biome: hit.piece.biome
		};
	} else {
		world.x = world.checkpoint.x;
		world.z = world.checkpoint.z;
		world.yaw = world.checkpoint.yaw;
		world.trailerYaw = world.checkpoint.trailerYaw;
		world.biome = world.checkpoint.biome;
	}
	world.speed = 5;
	world.steer = 0;
	world.steerInput = 0;
	world.throttle = 0;
	world.brake = 0;
	world.gear = 'drive';
	world.stuckT = 0;
	world.offRoadT = 0;
	world.recoverCount += 1;
	world.notice = '回到路面了。里程还在。';
	world.onRoad = true;
	ensureAhead(world);
}

function tickCars(world: HaulWorld, dt: number) {
	for (const car of world.cars) {
		car.s += car.speed * (dt / 1000);
		const piece = world.pieces.find((p) => p.id === car.pieceId);
		if (!piece) continue;
		if (car.s > piece.length) {
			const nextId = piece.exits[0];
			const next = world.pieces.find((p) => p.id === nextId);
			if (next) {
				car.pieceId = next.id;
				car.s = 2;
			} else car.s = piece.length - 2;
		}
	}
}

function truckTouches(world: HaulWorld, x: number, z: number) {
	const ahead = haulAhead(world.yaw);
	const nose = Math.hypot(x - (world.x + ahead.x * 2.1), z - (world.z + ahead.z * 2.1));
	const body = Math.hypot(x - world.x, z - world.z);
	return Math.min(nose, body) < 3.1;
}

function bumpSpooks(world: HaulWorld) {
	if (world.scare || Math.abs(world.speed) < 1.6) return;
	for (const spook of world.spooks) {
		const pose = spookPose(world, spook);
		if (!pose || !truckTouches(world, pose.x, pose.z)) continue;
		world.spooks = world.spooks.filter((item) => item.id !== spook.id);
		world.freeSpook.push(spook.id);
		world.scare = { kind: spook.kind, until: world.t + SCARE_MS };
		world.scareCount += 1;
		return;
	}
}

function tick(world: HaulWorld, dt: number) {
	if (world.scare && world.t >= world.scare.until) world.scare = null;
	const sec = dt / 1000;
	world.t += dt;
	const hit = projectPoint(world, world.x, world.z);
	const width = hit?.piece.width ?? 10;
	const lateral = hit?.lateral ?? 99;
	world.onRoad = Boolean(hit && Math.abs(lateral) < width / 2 + 2.6);
	world.biome = hit?.piece.biome ?? world.biome;
	if (hit) world.pieceId = hit.piece.id;
	const forkChild = hit?.piece.exits
		.map((id) => world.pieces.find((p) => p.id === id))
		.find((p) => p?.branch === 'exit');
	world.forkNearby = Boolean(forkChild) || hit?.piece.branch === 'exit';
	world.exitSide = forkChild?.exitSide || hit?.piece.exitSide || '';
	world.along = hit?.sample.s ?? 0;
	world.pieceLength = hit?.piece.length ?? 0;
	world.lateral = hit?.lateral ?? 0;

	if (world.gear === 'reverse' && world.speed > 1.4) {
		world.brake = Math.max(world.brake, 0.4);
	}

	const accel = world.gear === 'reverse' ? -world.throttle * 6.2 : world.throttle * 7.4;
	world.speed += accel * sec;
	const stop = world.brake * 11 + (world.handbrake ? 14 : 0) + 1.15;
	if (world.speed > 0) world.speed = Math.max(0, world.speed - stop * sec);
	else world.speed = Math.min(0, world.speed + stop * sec);
	if (world.gear === 'reverse') world.speed = clamp(world.speed, -MAX_REVERSE, 4);
	else world.speed = clamp(world.speed, -2, MAX_SPEED);

	if (!world.onRoad) {
		world.speed *= Math.max(0, 1 - 1.8 * sec);
		world.notice = '轧到路肩了。';
		world.offRoadT += dt;
		if (Math.abs(world.speed) < 2.2) world.stuckT += dt;
		if (hit && Math.abs(world.speed) > 1) {
			const pull = clamp(-hit.lateral * 0.12, -0.4, 0.4);
			world.yaw = wrap(world.yaw + pull * sec);
		}
	} else {
		world.stuckT = 0;
		world.offRoadT = 0;
		if (world.notice.startsWith('轧到')) world.notice = haulResumeNotice(world.odometer);
		if (Math.abs(world.speed) > 3) {
			world.checkpoint = {
				x: world.x,
				z: world.z,
				yaw: world.yaw,
				trailerYaw: world.trailerYaw,
				biome: world.biome
			};
		}
	}

	const jack = Math.abs(wrap(world.yaw - world.trailerYaw));
	if (world.stuckT > 2200 || world.offRoadT > 3800 || jack > 2.05) {
		recoverHaul(world);
		return;
	}

	const steerMax = 0.7 * (0.18 + 0.82 / (1 + Math.abs(world.speed) * 0.11));
	world.steer += (world.steerInput * steerMax - world.steer) * Math.min(1, 8 * sec);
	const tan = Math.tan(world.steer);
	world.yaw = wrap(world.yaw + (world.speed / WHEELBASE) * tan * sec);
	const go = haulAhead(world.yaw);
	world.x += go.x * world.speed * sec;
	world.z += go.z * world.speed * sec;
	world.trailerYaw = wrap(
		world.trailerYaw + wrap(world.yaw - world.trailerYaw) * Math.min(1, 2.4 * sec)
	);
	world.odometer += Math.abs(world.speed) * sec;

	for (const car of world.cars) {
		const piece = world.pieces.find((p) => p.id === car.pieceId);
		if (!piece) continue;
		const pose = poseOnPiece(piece, car.s, car.lane);
		if (Math.hypot(pose.x - world.x, pose.z - world.z) < 2.3 && Math.abs(world.speed) > 8) {
			world.notice = '蹭到了旁车。';
			world.speed *= 0.72;
		}
	}

	bumpSpooks(world);
	tickCars(world, dt);
	ensureAhead(world);
}

export function stepHaul(world: HaulWorld, dt: number) {
	if (world.paused) return;
	let left = Math.max(0, dt);
	while (left > 0) {
		const slice = Math.min(DT_CAP, left);
		tick(world, slice);
		left -= slice;
	}
}

export function autoFollowHaul(world: HaulWorld, prefer: 'main' | 'exit' = 'main') {
	world.gear = 'drive';
	world.handbrake = false;
	const hit = projectPoint(world, world.x, world.z);
	if (!hit) {
		world.throttle = 0.7;
		return;
	}
	let sample = hit.sample;
	let approaching = false;
	if (hit.piece.exits.length) {
		const kids = hit.piece.exits
			.map((id) => world.pieces.find((p) => p.id === id))
			.filter((p): p is RoadPiece => Boolean(p));
		const chosen =
			kids.find((p) => (prefer === 'exit' ? p.branch === 'exit' : p.branch !== 'exit')) ?? kids[0];
		if (chosen && hit.sample.s > hit.piece.length * 0.84) {
			approaching = true;
			sample = chosen.samples[Math.min(3, chosen.samples.length - 1)]!;
		}
	}
	if (!approaching) {
		const idx = Math.max(
			0,
			hit.piece.samples.findIndex((s) => s.s >= hit.sample.s)
		);
		sample = hit.piece.samples[Math.min(idx + 2, hit.piece.samples.length - 1)]!;
	}
	world.throttle = approaching || world.speed > 18 ? 0.55 : 0.8;
	world.brake = approaching && world.speed > 12 ? 0.35 : 0;
	const dx = world.x - sample.x;
	const dz = world.z - sample.z;
	const right = haulRight(sample.yaw);
	const lat = dx * right.x + dz * right.z;
	const yawErr = wrap(sample.yaw - world.yaw);
	world.steerInput = clamp(-lat * 0.16 - yawErr * 1.45, -1, 1);
}

export function generateHaulMeters(world: HaulWorld, meters: number) {
	let left = meters;
	let guard = 0;
	while (left > 0 && guard < 20_000) {
		guard += 1;
		ensureAhead(world);
		const hit = projectPoint(world, world.x, world.z);
		const piece = hit?.piece ?? world.pieces[0];
		if (!piece) break;
		const step = Math.min(left, piece.length * 0.85);
		const pose = poseOnPiece(piece, Math.min(piece.length - 2, (hit?.sample.s ?? 0) + step));
		world.x = pose.x;
		world.z = pose.z;
		world.yaw = pose.yaw;
		world.trailerYaw = pose.yaw;
		world.odometer += step;
		left -= step;
		if (piece.exits.length === 0) growFrom(world, piece);
		const kids = piece.exits
			.map((id) => world.pieces.find((p) => p.id === id))
			.filter((p): p is RoadPiece => Boolean(p));
		const next = kids.find((p) => p.branch !== 'exit') ?? kids[0];
		if (next && (hit?.sample.s ?? 0) + step > piece.length - 8) {
			const start = next.samples[1] ?? next.samples[0]!;
			world.x = start.x;
			world.z = start.z;
			world.yaw = start.yaw;
		}
		ensureAhead(world);
	}
}

export function simulateHaulMeters(world: HaulWorld, meters: number) {
	generateHaulMeters(world, meters);
	autoFollowHaul(world, 'main');
	stepHaul(world, 240);
}

export function restartHaul(world: HaulWorld) {
	const next = createHaul(world.seed);
	next.lowDetail = world.lowDetail;
	next.audioWanted = world.audioWanted;
	next.dockCollapsed = world.dockCollapsed;
	Object.assign(world, next);
}
