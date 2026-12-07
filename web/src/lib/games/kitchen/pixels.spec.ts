import { describe, expect, it } from 'vitest';
import { FOOD_KINDS, type FoodKind } from './sim';
import {
	LEGACY_BOWL_CUBE_M,
	LEGACY_FINE_FOOD_CELLS,
	LEGACY_FOOD_VOXEL_M,
	LEGACY_PLATE_CUBE_M,
	LEGACY_WOK_CUBE_M,
	LOW_DETAIL_FACTOR,
	PIXEL_ANISOTROPY,
	PIXEL_FILTER,
	PIXEL_MIPMAPS,
	SURFACE_TEX_PX,
	SURFACE_TEXEL_M,
	TEXELS_PER_METER,
	VOXEL_M,
	VOXELS_PER_METER,
	bowlCells,
	cookParts,
	foodMesh,
	modelBounds,
	outerRadius,
	plateCells,
	spoonParts,
	surfacePixels,
	surfaceRepeat,
	voxelQuads,
	wokCells,
	wokHandleCells
} from './pixels';

const LEGACY_SPAN: Record<FoodKind, { width: number; depth: number; height: number }> = {
	veg: {
		width: 7 * LEGACY_FOOD_VOXEL_M,
		depth: 3 * LEGACY_FOOD_VOXEL_M,
		height: 2 * LEGACY_FOOD_VOXEL_M
	},
	meat: {
		width: 5 * LEGACY_FOOD_VOXEL_M,
		depth: 5 * LEGACY_FOOD_VOXEL_M,
		height: 2 * LEGACY_FOOD_VOXEL_M
	},
	egg: {
		width: 5 * LEGACY_FOOD_VOXEL_M,
		depth: 5 * LEGACY_FOOD_VOXEL_M,
		height: 2 * LEGACY_FOOD_VOXEL_M
	},
	dough: {
		width: 3 * LEGACY_FOOD_VOXEL_M,
		depth: 3 * LEGACY_FOOD_VOXEL_M,
		height: 3 * LEGACY_FOOD_VOXEL_M
	},
	tofu: {
		width: 3 * LEGACY_FOOD_VOXEL_M,
		depth: 3 * LEGACY_FOOD_VOXEL_M,
		height: 2 * LEGACY_FOOD_VOXEL_M
	},
	shrimp: {
		width: 8 * LEGACY_FOOD_VOXEL_M,
		depth: 4 * LEGACY_FOOD_VOXEL_M,
		height: 2 * LEGACY_FOOD_VOXEL_M
	}
};

function near(actual: number, legacy: number, slop = 0.22, label = '') {
	expect(actual, `${label} actual ${actual} vs legacy ${legacy}`).toBeGreaterThan(
		legacy * (1 - slop)
	);
	expect(actual, `${label} actual ${actual} vs legacy ${legacy}`).toBeLessThan(legacy * (1 + slop));
}

function index(cells: readonly (readonly [number, number, number])[]) {
	return new Set(cells.map(([x, y, z]) => `${x},${y},${z}`));
}

describe('kitchen pixel density', () => {
	it('uses a finer voxel than the old food cubes and plate rims', () => {
		expect(VOXEL_M).toBe(0.01);
		expect(VOXELS_PER_METER).toBe(100);
		expect(VOXELS_PER_METER).toBeGreaterThan((1 / LEGACY_FOOD_VOXEL_M) * 3);
		expect(VOXEL_M).toBeLessThanOrEqual(LEGACY_PLATE_CUBE_M / 5);
		expect(VOXEL_M).toBeLessThan(LEGACY_WOK_CUBE_M / 5);
		expect(VOXEL_M).toBeLessThan(LEGACY_BOWL_CUBE_M / 4);
		expect(LOW_DETAIL_FACTOR).toBe(2);
		expect(VOXEL_M * LOW_DETAIL_FACTOR).toBeLessThan(LEGACY_FOOD_VOXEL_M);
	});

	it('paints large surfaces as nearest texels, without mip blur', () => {
		expect(TEXELS_PER_METER).toBe(64);
		expect(SURFACE_TEXEL_M).toBeCloseTo(1 / 64);
		expect(SURFACE_TEXEL_M).toBeLessThan(LEGACY_PLATE_CUBE_M / 3);
		expect(PIXEL_FILTER).toBe('nearest');
		expect(PIXEL_MIPMAPS).toBe(false);
		expect(PIXEL_ANISOTROPY).toBe(1);
		const repeat = surfaceRepeat(7.2, 4.1);
		expect(repeat.u * SURFACE_TEX_PX * SURFACE_TEXEL_M).toBeCloseTo(7.2);
		expect(repeat.v * SURFACE_TEX_PX * SURFACE_TEXEL_M).toBeCloseTo(4.1);
	});

	it('builds tileable pixel textures with real plank and grout contrast', () => {
		for (const kind of ['counter', 'apron', 'floor', 'wall'] as const) {
			const rgb = surfacePixels(kind);
			expect(rgb.length).toBe(SURFACE_TEX_PX * SURFACE_TEX_PX * 3);
			const colors = new Set<string>();
			for (let i = 0; i < rgb.length; i += 3) {
				colors.add(`${rgb[i]},${rgb[i + 1]},${rgb[i + 2]}`);
			}
			expect(colors.size).toBeGreaterThan(8);
		}
		const counter = surfacePixels('counter');
		const lum = (x: number, y: number) => {
			const i = (y * SURFACE_TEX_PX + x) * 3;
			return (counter[i] ?? 0) + (counter[i + 1] ?? 0) + (counter[i + 2] ?? 0);
		};
		let gap = 0;
		let face = 0;
		const n = SURFACE_TEX_PX;
		for (let x = 0; x < n; x++) {
			gap += lum(x, 0);
			face += lum(x, 3);
		}
		expect(gap / n).toBeLessThan(face / n - 40);
	});
});

describe('kitchen voxel models', () => {
	it('keeps food footprints near the old cubes while using many more voxels', () => {
		for (const kind of FOOD_KINDS) {
			const fine = foodMesh(kind, true);
			const bounds = modelBounds([...fine.body, ...fine.yolk], fine.voxel);
			const legacy = LEGACY_SPAN[kind];
			near(bounds.width, legacy.width, 0.22, `${kind} width`);
			near(bounds.depth, legacy.depth, 0.22, `${kind} depth`);
			near(bounds.height, legacy.height, 0.28, `${kind} height`);
			expect(bounds.minY, kind).toBe(0);
			expect(fine.body.every((cell) => cell[1] >= 0)).toBe(true);
			expect(fine.body.length + fine.yolk.length).toBeGreaterThan(LEGACY_FINE_FOOD_CELLS[kind] * 4);
			const coarse = foodMesh(kind, false);
			expect(coarse.voxel).toBe(VOXEL_M * 2);
			expect(coarse.body.length).toBeLessThan(fine.body.length);
			expect(coarse.body.length + coarse.yolk.length).toBeGreaterThan(LEGACY_FINE_FOOD_CELLS[kind]);
			const coarseBounds = modelBounds([...coarse.body, ...coarse.yolk], coarse.voxel);
			near(coarseBounds.width, bounds.width, 0.35);
		}
	});

	it('reads each ingredient from its silhouette', () => {
		const veg = foodMesh('veg', true);
		const vegBox = modelBounds(veg.body, veg.voxel);
		expect(vegBox.width).toBeGreaterThan(vegBox.depth * 1.45);
		expect(veg.yolk).toHaveLength(0);

		const dough = foodMesh('dough', true);
		const doughBox = modelBounds(dough.body, dough.voxel);
		expect(Math.abs(doughBox.width - doughBox.depth)).toBeLessThan(0.02);
		expect(doughBox.height).toBeGreaterThan(vegBox.height);

		const tofu = foodMesh('tofu', true);
		const tofuBox = modelBounds(tofu.body, tofu.voxel);
		expect(Math.abs(tofuBox.width - tofuBox.depth)).toBeLessThan(0.02);
		const top = tofu.body.filter(
			(cell) => cell[1] === Math.max(...tofu.body.map((item) => item[1]))
		);
		const tops = index(top);
		expect(tops.has('0,5,1')).toBe(false);
		expect(tops.has('1,5,1')).toBe(true);
		expect(tops.has('1,5,2')).toBe(true);

		const egg = foodMesh('egg', true);
		expect(egg.yolk.length).toBeGreaterThan(20);
		const body = modelBounds(egg.body, egg.voxel);
		let sx = 0;
		let sz = 0;
		for (const [x, , z] of egg.yolk) {
			sx += x;
			sz += z;
		}
		expect(Math.abs((sx / egg.yolk.length) * egg.voxel)).toBeLessThan(0.03);
		expect(Math.abs((sz / egg.yolk.length) * egg.voxel)).toBeLessThan(0.03);
		expect(body.width).toBeGreaterThan(0.12);

		const shrimp = foodMesh('shrimp', true);
		const meanZ = (pred: (x: number) => boolean) => {
			let sum = 0;
			let n = 0;
			for (const [x, , z] of shrimp.body) {
				if (!pred(x * shrimp.voxel)) continue;
				sum += z * shrimp.voxel;
				n += 1;
			}
			return sum / n;
		};
		expect(Math.abs(meanZ((x) => x < -0.04) - meanZ((x) => x > 0.05))).toBeGreaterThan(0.02);
		expect(modelBounds(shrimp.body, shrimp.voxel).width).toBeGreaterThan(
			modelBounds(shrimp.body, shrimp.voxel).depth
		);
	});

	it('closes plate, bowl, and wok circles with small voxels', () => {
		const plate = plateCells();
		const bowl = bowlCells();
		const wok = wokCells();
		expect(plate.cells.length).toBeGreaterThan(1000);
		expect(bowl.cells.length).toBeGreaterThan(400);
		expect(wok.cells.length).toBeGreaterThan(1000);
		expect(wokHandleCells().cells.length).toBeGreaterThan(80);
		expect(outerRadius(plate.cells, plate.voxel)).toBeGreaterThan(0.27);
		expect(outerRadius(plate.cells, plate.voxel)).toBeLessThan(0.31);
		expect(outerRadius(bowl.cells, bowl.voxel)).toBeGreaterThan(0.2);
		expect(outerRadius(bowl.cells, bowl.voxel)).toBeLessThan(0.25);
		expect(outerRadius(wok.cells, wok.voxel)).toBeGreaterThan(0.62);
		expect(outerRadius(wok.cells, wok.voxel)).toBeLessThan(0.68);
		const plateSet = index(plate.cells);
		expect(plateSet.has('0,0,0')).toBe(true);
		for (let i = 0; i < 36; i++) {
			const angle = (i / 36) * Math.PI * 2;
			const hit = plate.cells.some(([x, , z]) => {
				const rad = Math.hypot(x, z) * plate.voxel;
				const turn = Math.atan2(z, x);
				const delta = Math.atan2(Math.sin(turn - angle), Math.cos(turn - angle));
				return rad > 0.24 && Math.abs(delta) < 0.22;
			});
			expect(hit).toBe(true);
		}
		const well = Math.floor(0.2 / plate.voxel);
		for (let z = -well; z <= well; z++) {
			for (let x = -well; x <= well; x++) {
				if (x * x + z * z <= well * well) expect(plateSet.has(`${x},0,${z}`)).toBe(true);
			}
		}
	});

	it('builds a cook and spoon from many small voxels, not three boxes', () => {
		const cook = cookParts();
		expect(cook.apron.length).toBeGreaterThan(400);
		expect(cook.skin.length).toBeGreaterThan(80);
		expect(cook.hair.length).toBeGreaterThan(80);
		expect(cook.eyes.length).toBeGreaterThanOrEqual(8);
		const apron = modelBounds(cook.apron, cook.voxel);
		expect(apron.width).toBeGreaterThan(0.2);
		expect(apron.width).toBeLessThan(0.32);
		expect(apron.height).toBeGreaterThan(0.3);
		const spoon = spoonParts();
		expect(spoon.head.length).toBeGreaterThan(200);
		expect(spoon.handle.length).toBeGreaterThan(200);
		const head = modelBounds(spoon.head, spoon.voxel);
		expect(head.width).toBeGreaterThan(0.3);
		expect(head.width).toBeLessThan(0.46);
	});

	it('merges coplanar voxel faces and keeps outward winding', () => {
		const one = voxelQuads([[0, 0, 0]]);
		expect(one).toHaveLength(6);
		const row = voxelQuads([
			[0, 0, 0],
			[1, 0, 0]
		]);
		const top = row.filter((quad) => quad.normal[1] === 1);
		expect(top).toHaveLength(1);
		const xs = top[0]!.corners.map((corner) => corner[0]);
		const zs = top[0]!.corners.map((corner) => corner[2]);
		expect(Math.min(...xs)).toBe(0);
		expect(Math.max(...xs)).toBe(2);
		expect(Math.min(...zs)).toBe(0);
		expect(Math.max(...zs)).toBe(1);
		expect(top[0]!.corners.every((corner) => corner[1] === 1)).toBe(true);
		for (const quad of [...one, ...row]) {
			const [a, b, , e] = quad.corners;
			const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
			const e2 = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
			const cross = [
				e1[1] * e2[2] - e1[2] * e2[1],
				e1[2] * e2[0] - e1[0] * e2[2],
				e1[0] * e2[1] - e1[1] * e2[0]
			];
			const dot = cross[0] * quad.normal[0] + cross[1] * quad.normal[1] + cross[2] * quad.normal[2];
			expect(dot).toBeGreaterThan(0);
		}
		const plate = plateCells();
		const plateQuads = voxelQuads(plate.cells);
		expect(plateQuads.length).toBeLessThan(plate.cells.length);
		expect(plateQuads.length).toBeGreaterThan(40);
		const wok = wokCells();
		expect(voxelQuads(wok.cells).length).toBeLessThan(wok.cells.length / 2);
	});
});
