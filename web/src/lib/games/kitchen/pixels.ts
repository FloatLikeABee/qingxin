import type { FoodKind } from './sim';

/**
 * Kitchen pixel density.
 *
 * The previous food cubes were 0.034 m (~29 voxels per meter). Plate rims were
 * 0.052 m cubes (~19/m), bowl rims 0.045 m, and the wok rim 0.055 m, so each
 * circle was a handful of fat blocks with gaps between them.
 *
 * One voxel is now 0.01 m (100 per meter): 3.4× the old food grid and about
 * 5× the old plate-rim cube. Counter, floor, wall, and the table front use
 * 64 nearest-neighbor texels per meter, with mipmaps off.
 */
export const LEGACY_FOOD_VOXEL_M = 0.034;
export const LEGACY_PLATE_CUBE_M = 0.052;
export const LEGACY_BOWL_CUBE_M = 0.045;
export const LEGACY_WOK_CUBE_M = 0.055;

export const VOXEL_M = 0.01;
export const VOXELS_PER_METER = 100;
export const LOW_DETAIL_FACTOR = 2;

export const SURFACE_TEX_PX = 64;
export const SURFACE_TEXEL_M = 1 / 64;
export const TEXELS_PER_METER = 64;
export const PIXEL_FILTER: 'nearest' | 'linear' = 'nearest';
export const PIXEL_MIPMAPS = false;
export const PIXEL_ANISOTROPY = 1;

/** Fine-detail cell counts from the old 0.034 m `foodCells()` grid. */
export const LEGACY_FINE_FOOD_CELLS: Record<FoodKind, number> = {
	veg: 23,
	meat: 23,
	egg: 24,
	dough: 15,
	tofu: 18,
	shrimp: 16
};

export type Cell = readonly [number, number, number];

export interface VoxelMesh {
	voxel: number;
	cells: Cell[];
}

export interface FoodModel {
	voxel: number;
	body: Cell[];
	yolk: Cell[];
}

type Bag = Map<string, Cell>;

function put(bag: Bag, x: number, y: number, z: number) {
	const ix = Math.round(x);
	const iy = Math.round(y);
	const iz = Math.round(z);
	bag.set(`${ix},${iy},${iz}`, [ix, iy, iz]);
}

function bagCells(bag: Bag): Cell[] {
	return [...bag.values()];
}

function ellipsoid(
	bag: Bag,
	cx: number,
	cy: number,
	cz: number,
	rx: number,
	ry: number,
	rz: number
) {
	const x0 = Math.floor(cx - rx);
	const x1 = Math.ceil(cx + rx);
	const y0 = Math.floor(cy - ry);
	const y1 = Math.ceil(cy + ry);
	const z0 = Math.floor(cz - rz);
	const z1 = Math.ceil(cz + rz);
	for (let y = y0; y <= y1; y++) {
		for (let z = z0; z <= z1; z++) {
			for (let x = x0; x <= x1; x++) {
				const nx = (x - cx) / rx;
				const ny = (y - cy) / ry;
				const nz = (z - cz) / rz;
				if (nx * nx + ny * ny + nz * nz <= 1) put(bag, x, y, z);
			}
		}
	}
}

function fillBox(bag: Bag, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
	const xa = Math.min(x0, x1);
	const xb = Math.max(x0, x1);
	const ya = Math.min(y0, y1);
	const yb = Math.max(y0, y1);
	const za = Math.min(z0, z1);
	const zb = Math.max(z0, z1);
	for (let y = ya; y <= yb; y++) {
		for (let z = za; z <= zb; z++) {
			for (let x = xa; x <= xb; x++) put(bag, x, y, z);
		}
	}
}

function shell(bag: Bag, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
	for (let y = y0; y <= y1; y++) {
		for (let z = z0; z <= z1; z++) {
			for (let x = x0; x <= x1; x++) {
				const edge = x === x0 || x === x1 || y === y0 || y === y1 || z === z0 || z === z1;
				if (edge) put(bag, x, y, z);
			}
		}
	}
}

function fillDisc(bag: Bag, y: number, radiusM: number) {
	const r = radiusM / VOXEL_M;
	const r2 = r * r;
	const n = Math.floor(r);
	for (let z = -n; z <= n; z++) {
		for (let x = -n; x <= n; x++) {
			if (x * x + z * z <= r2) put(bag, x, y, z);
		}
	}
}

function fillAnnulus(bag: Bag, y0: number, y1: number, innerM: number, outerM: number) {
	const rOut = outerM / VOXEL_M;
	const rIn = innerM / VOXEL_M;
	const o2 = rOut * rOut;
	const i2 = rIn * rIn;
	const n = Math.floor(rOut);
	for (let y = y0; y <= y1; y++) {
		for (let z = -n; z <= n; z++) {
			for (let x = -n; x <= n; x++) {
				const d = x * x + z * z;
				if (d <= o2 && d >= i2) put(bag, x, y, z);
			}
		}
	}
}

function shiftToGround(body: Bag, yolk: Bag): { body: Cell[]; yolk: Cell[] } {
	let minY = Infinity;
	for (const cell of body.values()) if (cell[1] < minY) minY = cell[1];
	for (const cell of yolk.values()) if (cell[1] < minY) minY = cell[1];
	if (!Number.isFinite(minY)) return { body: [], yolk: [] };
	const move = (bag: Bag) => [...bag.values()].map(([x, y, z]) => [x, y - minY, z] as Cell);
	return { body: move(body), yolk: move(yolk) };
}

function veg(): { body: Cell[]; yolk: Cell[] } {
	const body: Bag = new Map();
	ellipsoid(body, 0, 1.2, 0, 11, 1.35, 4.4);
	ellipsoid(body, -5, 2.2, 2.2, 6.2, 1.15, 3);
	ellipsoid(body, 5.2, 2.2, -1.6, 5.4, 1.15, 2.8);
	for (let x = -8; x <= 8; x++) put(body, x, 4, 0);
	for (let z = -3; z <= 3; z++) put(body, 0, 4, z);
	for (let y = 1; y <= 5; y++) put(body, 0, y, 4);
	return shiftToGround(body, new Map());
}

function meat(): { body: Cell[]; yolk: Cell[] } {
	const body: Bag = new Map();
	ellipsoid(body, -0.5, 2.2, 1.2, 8.6, 2.4, 5.8);
	ellipsoid(body, 2.4, 2.2, -3, 7.2, 2.2, 5);
	return shiftToGround(body, new Map());
}

function egg(): { body: Cell[]; yolk: Cell[] } {
	const body: Bag = new Map();
	const yolk: Bag = new Map();
	ellipsoid(body, 0, 1.3, 0, 8.2, 1.25, 7.4);
	ellipsoid(yolk, 0.6, 3.1, 0.2, 3.5, 2.5, 3.5);
	for (const key of yolk.keys()) body.delete(key);
	return shiftToGround(body, yolk);
}

function dough(): { body: Cell[]; yolk: Cell[] } {
	const body: Bag = new Map();
	ellipsoid(body, 0, 4.6, 0, 4.7, 4.6, 4.7);
	return shiftToGround(body, new Map());
}

function tofu(): { body: Cell[]; yolk: Cell[] } {
	const body: Bag = new Map();
	fillBox(body, -5, 0, -5, 5, 5, 5);
	for (let z = -5; z <= 5; z++) body.delete(`0,5,${z}`);
	for (let x = -5; x <= 5; x++) body.delete(`${x},5,0`);
	return shiftToGround(body, new Map());
}

function shrimp(): { body: Cell[]; yolk: Cell[] } {
	const body: Bag = new Map();
	const steps = 16;
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const x = Math.sin(t * Math.PI) * 3.2 + (t - 0.5) * 18;
		const z = Math.cos(t * Math.PI) * 5.2;
		const rad = i === 0 ? 2.6 : i >= steps - 2 ? 1.5 : 1.8;
		ellipsoid(body, x, 3.2, z, rad, 3.2, rad);
	}
	ellipsoid(body, 10.4, 2.2, -5.2, 1.4, 1.6, 3.2);
	return shiftToGround(body, new Map());
}

const BUILD: Record<FoodKind, () => { body: Cell[]; yolk: Cell[] }> = {
	veg,
	meat,
	egg,
	dough,
	tofu,
	shrimp
};

export function coarsen(cells: readonly Cell[], factor = LOW_DETAIL_FACTOR): Cell[] {
	const bag: Bag = new Map();
	for (const [x, y, z] of cells) {
		put(bag, Math.trunc(x / factor), Math.trunc(y / factor), Math.trunc(z / factor));
	}
	return bagCells(bag);
}

export function foodMesh(kind: FoodKind, fine: boolean): FoodModel {
	const built = BUILD[kind]();
	if (fine) return { voxel: VOXEL_M, body: built.body, yolk: built.yolk };
	return {
		voxel: VOXEL_M * LOW_DETAIL_FACTOR,
		body: coarsen(built.body),
		yolk: coarsen(built.yolk)
	};
}

/** Plate outer rim matches the old 0.26 m ring plus a 0.052 m cube (0.286 m). */
export function plateCells(): VoxelMesh {
	const bag: Bag = new Map();
	fillDisc(bag, 0, 0.286);
	fillAnnulus(bag, 1, 4, 0.232, 0.286);
	return { voxel: VOXEL_M, cells: bagCells(bag) };
}

/** Bowl outer rim matches the old 0.20 m ring plus a 0.045 m cube. */
export function bowlCells(): VoxelMesh {
	const bag: Bag = new Map();
	fillDisc(bag, 0, 0.222);
	fillAnnulus(bag, 1, 4, 0.156, 0.222);
	return { voxel: VOXEL_M, cells: bagCells(bag) };
}

/** Wok wall tops out at 0.65 m, the old 0.62 m ring plus a 0.055 m cube. */
export function wokCells(): VoxelMesh {
	const bag: Bag = new Map();
	fillDisc(bag, 0, 0.5);
	const steps = 7;
	for (let s = 0; s <= steps; s++) {
		const t = s / steps;
		const outer = 0.5 + t * 0.15;
		const inner = Math.max(0.42, outer - 0.028);
		fillAnnulus(bag, s, s, inner, outer);
	}
	return { voxel: VOXEL_M, cells: bagCells(bag) };
}

export function wokHandleCells(): VoxelMesh {
	const bag: Bag = new Map();
	const x0 = Math.round(0.62 / VOXEL_M);
	const x1 = Math.round(1.1 / VOXEL_M);
	const y0 = Math.round(0.055 / VOXEL_M);
	const y1 = Math.round(0.105 / VOXEL_M);
	const z0 = Math.round(-0.035 / VOXEL_M);
	const z1 = Math.round(0.035 / VOXEL_M);
	fillBox(bag, x0, y0, z0, x1, y1, z1);
	return { voxel: VOXEL_M, cells: bagCells(bag) };
}

export interface CookParts {
	voxel: number;
	apron: Cell[];
	skin: Cell[];
	hair: Cell[];
	eyes: Cell[];
}

export function cookParts(): CookParts {
	const apron: Bag = new Map();
	const skin: Bag = new Map();
	const hair: Bag = new Map();
	const eyes: Bag = new Map();
	shell(apron, -13, 28, -8, 13, 64, 8);
	for (let y = 28; y <= 40; y++) {
		for (let z = -7; z <= 7; z++) {
			for (let x = -2; x <= 2; x++) apron.delete(`${x},${y},${z}`);
		}
	}
	fillBox(apron, -11, 40, 9, -7, 58, 13);
	fillBox(apron, 7, 40, 9, 11, 58, 13);
	shell(skin, -8, 66, -8, 8, 79, 8);
	shell(hair, -9, 80, -9, 9, 87, 9);
	for (const [x, y] of [
		[-4, 74],
		[-3, 74],
		[-4, 73],
		[-3, 73],
		[3, 74],
		[4, 74],
		[3, 73],
		[4, 73]
	] as const) {
		skin.delete(`${x},${y},8`);
		put(eyes, x, y, 8);
	}
	return {
		voxel: VOXEL_M,
		apron: bagCells(apron),
		skin: bagCells(skin),
		hair: bagCells(hair),
		eyes: bagCells(eyes)
	};
}

export interface SpoonParts {
	voxel: number;
	handle: Cell[];
	neck: Cell[];
	head: Cell[];
}

export function spoonParts(): SpoonParts {
	const handle: Bag = new Map();
	const neck: Bag = new Map();
	const head: Bag = new Map();
	fillBox(handle, 3, 6, -2, 93, 10, 2);
	fillBox(neck, -10, 5, -3, 6, 9, 3);
	const cx = -28;
	const cy = 5;
	const cz = 0;
	const rx = 18;
	const ry = 6;
	const rz = 14;
	for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
		for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) {
			for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
				const nx = (x - cx) / rx;
				const ny = (y - cy) / ry;
				const nz = (z - cz) / rz;
				const n = nx * nx + ny * ny + nz * nz;
				if (n <= 1 && (n >= 0.42 || y <= cy - 1)) put(head, x, y, z);
			}
		}
	}
	return {
		voxel: VOXEL_M,
		handle: bagCells(handle),
		neck: bagCells(neck),
		head: bagCells(head)
	};
}

export function modelBounds(cells: readonly Cell[], voxel: number) {
	let minX = Infinity;
	let minY = Infinity;
	let minZ = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	let maxZ = -Infinity;
	for (const [x, y, z] of cells) {
		if (x < minX) minX = x;
		if (y < minY) minY = y;
		if (z < minZ) minZ = z;
		if (x > maxX) maxX = x;
		if (y > maxY) maxY = y;
		if (z > maxZ) maxZ = z;
	}
	const span = (min: number, max: number) => (cells.length === 0 ? 0 : (max - min + 1) * voxel);
	return {
		width: span(minX, maxX),
		height: span(minY, maxY),
		depth: span(minZ, maxZ),
		count: cells.length,
		minY,
		maxY
	};
}

export function outerRadius(cells: readonly Cell[], voxel: number) {
	let radius = 0;
	for (const [x, , z] of cells) {
		const edge = Math.hypot(x * voxel, z * voxel) + voxel * 0.5;
		if (edge > radius) radius = edge;
	}
	return radius;
}

export interface VoxelQuad {
	/** Outward axis normal. */
	normal: Cell;
	/**
	 * CCW corners in mesh space. A cell at integer (x, y, z) fills
	 * [x, x+1] × [y, y+1] × [z, z+1]. Render maps that box onto the same
	 * world cube as an instanced unit box centered at (x, y+0.5, z).
	 */
	corners: [Cell, Cell, Cell, Cell];
}

/**
 * Exposed voxel faces, with coplanar runs merged into rectangles.
 * The silhouette stays the voxel grid; faces hidden against a neighbor are omitted.
 */
export function voxelQuads(cells: readonly Cell[]): VoxelQuad[] {
	if (cells.length === 0) return [];
	const solid = new Set<string>();
	const min: [number, number, number] = [Infinity, Infinity, Infinity];
	const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
	for (const [x, y, z] of cells) {
		solid.add(`${x},${y},${z}`);
		if (x < min[0]) min[0] = x;
		if (y < min[1]) min[1] = y;
		if (z < min[2]) min[2] = z;
		if (x > max[0]) max[0] = x;
		if (y > max[1]) max[1] = y;
		if (z > max[2]) max[2] = z;
	}
	const has = (x: number, y: number, z: number) => solid.has(`${x},${y},${z}`);
	const quads: VoxelQuad[] = [];
	const axes: Array<{ d: 0 | 1 | 2; u: 0 | 1 | 2; v: 0 | 1 | 2 }> = [
		{ d: 0, u: 1, v: 2 },
		{ d: 1, u: 0, v: 2 },
		{ d: 2, u: 0, v: 1 }
	];

	const emit = (
		d: 0 | 1 | 2,
		sign: 1 | -1,
		plane: number,
		u0: number,
		v0: number,
		w: number,
		h: number,
		u: 0 | 1 | 2,
		v: 0 | 1 | 2
	) => {
		const at = (iu: number, iv: number): Cell => {
			const corner: [number, number, number] = [0, 0, 0];
			corner[d] = plane;
			corner[u] = iu;
			corner[v] = iv;
			return corner;
		};
		const a = at(u0, v0);
		const b = at(u0 + w, v0);
		const c = at(u0 + w, v0 + h);
		const e = at(u0, v0 + h);
		const winding = (q: [Cell, Cell, Cell, Cell]) => {
			const e1x = q[1][0] - q[0][0];
			const e1y = q[1][1] - q[0][1];
			const e1z = q[1][2] - q[0][2];
			const e2x = q[3][0] - q[0][0];
			const e2y = q[3][1] - q[0][1];
			const e2z = q[3][2] - q[0][2];
			const cx = e1y * e2z - e1z * e2y;
			const cy = e1z * e2x - e1x * e2z;
			const cz = e1x * e2y - e1y * e2x;
			const nx = d === 0 ? sign : 0;
			const ny = d === 1 ? sign : 0;
			const nz = d === 2 ? sign : 0;
			return cx * nx + cy * ny + cz * nz;
		};
		const forward: [Cell, Cell, Cell, Cell] = [a, b, c, e];
		const corners = winding(forward) > 0 ? forward : ([a, e, c, b] as [Cell, Cell, Cell, Cell]);
		const normal: [number, number, number] = [0, 0, 0];
		normal[d] = sign;
		quads.push({ normal, corners });
	};

	const merge = (
		mask: Uint8Array,
		nu: number,
		nv: number,
		d: 0 | 1 | 2,
		sign: 1 | -1,
		plane: number,
		u: 0 | 1 | 2,
		v: 0 | 1 | 2
	) => {
		for (let j = 0; j < nv; j++) {
			for (let i = 0; i < nu;) {
				if (!mask[j * nu + i]) {
					i += 1;
					continue;
				}
				let w = 1;
				while (i + w < nu && mask[j * nu + i + w]) w += 1;
				let h = 1;
				while (j + h < nv) {
					let row = true;
					for (let k = 0; k < w; k++) {
						if (!mask[(j + h) * nu + i + k]) {
							row = false;
							break;
						}
					}
					if (!row) break;
					h += 1;
				}
				emit(d, sign, plane, min[u] + i, min[v] + j, w, h, u, v);
				for (let y = 0; y < h; y++) {
					for (let x = 0; x < w; x++) mask[(j + y) * nu + i + x] = 0;
				}
				i += w;
			}
		}
	};

	for (const { d, u, v } of axes) {
		const nu = max[u] - min[u] + 1;
		const nv = max[v] - min[v] + 1;
		for (const sign of [1, -1] as const) {
			for (let slice = min[d]; slice <= max[d]; slice++) {
				const mask = new Uint8Array(nu * nv);
				let any = false;
				for (let j = 0; j < nv; j++) {
					for (let i = 0; i < nu; i++) {
						const c: [number, number, number] = [0, 0, 0];
						c[d] = slice;
						c[u] = min[u] + i;
						c[v] = min[v] + j;
						if (!has(c[0], c[1], c[2])) continue;
						const n: [number, number, number] = [c[0], c[1], c[2]];
						n[d] = slice + sign;
						if (has(n[0], n[1], n[2])) continue;
						mask[j * nu + i] = 1;
						any = true;
					}
				}
				if (!any) continue;
				merge(mask, nu, nv, d, sign, sign > 0 ? slice + 1 : slice, u, v);
			}
		}
	}
	return quads;
}

export function surfaceRepeat(worldU: number, worldV: number) {
	const tile = SURFACE_TEX_PX * SURFACE_TEXEL_M;
	return { u: worldU / tile, v: worldV / tile };
}

export type SurfaceKind = 'counter' | 'apron' | 'floor' | 'wall';

function wobble(x: number, y: number) {
	let n = (x + 1) * 374761393 + (y + 1) * 668265263;
	n = (n ^ (n >>> 13)) >>> 0;
	return (n % 13) - 6;
}

function clampByte(n: number) {
	return Math.max(0, Math.min(255, n));
}

/** Tileable RGB bytes, one texel per pixel, no filtered edges. */
export function surfacePixels(kind: SurfaceKind): Uint8Array {
	const data = new Uint8Array(SURFACE_TEX_PX * SURFACE_TEX_PX * 3);
	const set = (x: number, y: number, r: number, g: number, b: number) => {
		const i = (y * SURFACE_TEX_PX + x) * 3;
		data[i] = clampByte(r);
		data[i + 1] = clampByte(g);
		data[i + 2] = clampByte(b);
	};
	for (let y = 0; y < SURFACE_TEX_PX; y++) {
		for (let x = 0; x < SURFACE_TEX_PX; x++) {
			const n = wobble(x, y);
			if (kind === 'counter' || kind === 'apron') {
				const dark = kind === 'apron';
				const gap = y % 8 === 0 || x % 32 === 0;
				const base = dark ? [90, 52, 28] : [139, 90, 50];
				const ink = gap ? (dark ? [58, 32, 16] : [96, 58, 30]) : base;
				set(x, y, ink[0] + n, ink[1] + n, ink[2] + Math.round(n * 0.6));
			} else if (kind === 'floor') {
				const grout = x % 16 === 0 || y % 16 === 0;
				const ink = grout ? [196, 176, 148] : [232, 217, 192];
				set(x, y, ink[0] + n, ink[1] + n, ink[2] + n);
			} else {
				const course = y % 16 === 0;
				const ink = course ? [214, 196, 168] : [247, 234, 210];
				set(x, y, ink[0] + n, ink[1] + n, ink[2] + n);
			}
		}
	}
	return data;
}
