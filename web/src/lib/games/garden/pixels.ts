import type { Bed, GardenState } from './sim';
import { BUFFER_H, BUFFER_W, createBuffer, fillRect, INK, plot } from '../pixel/stage';

const COLS = 4;
const CELL_W = 48;
const CELL_H = 40;

const FRUIT: Record<string, number> = {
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

export function potCell(id: number) {
	const col = id % COLS;
	const row = Math.floor(id / COLS);
	return { x: col * CELL_W, y: row * CELL_H, w: CELL_W, h: CELL_H };
}

export function potAt(x: number, y: number): number | null {
	if (x < 0 || y < 0 || x >= BUFFER_W || y >= BUFFER_H) return null;
	const col = Math.floor(x / CELL_W);
	const row = Math.floor(y / CELL_H);
	if (col < 0 || col >= COLS || row < 0 || row >= 3) return null;
	return row * COLS + col;
}

function plantMark(buf: Uint8Array, bed: Bed, cx: number, base: number) {
	const fruit = FRUIT[bed.plantId ?? ''] ?? INK.leaf;
	const grown = bed.stage === 'leaf' || bed.stage === 'bud' || bed.stage === 'bloom' || bed.stage === 'ripe';
	if (bed.stage === 'seed') {
		plot(buf, BUFFER_W, cx, base, BUFFER_H, fruit);
		plot(buf, BUFFER_W, cx + 1, base, BUFFER_H, fruit);
		return;
	}
	if (bed.stage === 'wilt') {
		fillRect(buf, BUFFER_W, BUFFER_H, cx - 1, base - 6, 3, 6, INK.soil);
		return;
	}
	fillRect(buf, BUFFER_W, BUFFER_H, cx, base - (grown ? 14 : 8), 2, grown ? 14 : 8, INK.leafDark);
	if (bed.stage === 'sprout') {
		plot(buf, BUFFER_W, cx - 2, base - 8, BUFFER_H, INK.leaf);
		plot(buf, BUFFER_W, cx + 3, base - 8, BUFFER_H, INK.leaf);
		return;
	}
	fillRect(buf, BUFFER_W, BUFFER_H, cx - 6, base - 12, 5, 4, INK.leaf);
	fillRect(buf, BUFFER_W, BUFFER_H, cx + 3, base - 14, 5, 4, INK.leafDark);
	if (bed.plantId === 'scallion') {
		for (let i = 0; i < 4; i++) fillRect(buf, BUFFER_W, BUFFER_H, cx - 4 + i * 2, base - 16, 1, 14, INK.leaf);
	}
	if (bed.plantId === 'cabbage' || bed.plantId === 'lettuce') {
		fillRect(buf, BUFFER_W, BUFFER_H, cx - 7, base - 12, 16, 8, bed.plantId === 'cabbage' ? INK.cabbage : INK.leaf);
	}
	if (bed.plantId === 'carrot' || bed.plantId === 'radish') {
		fillRect(buf, BUFFER_W, BUFFER_H, cx - 2, base - 4, 6, 6, fruit);
	}
	if (bed.stage === 'ripe' || bed.stage === 'bloom' || bed.stage === 'bud') {
		const blob = bed.stage === 'ripe' ? 4 : 2;
		fillRect(buf, BUFFER_W, BUFFER_H, cx - blob, base - 18, blob * 2, blob * 2, fruit);
	}
}

export function paintGarden(garden: GardenState, selected: number): Uint8Array {
	const buf = createBuffer();
	buf.fill(INK.sky);
	fillRect(buf, BUFFER_W, BUFFER_H, 0, 70, BUFFER_W, 50, INK.sill);
	fillRect(buf, BUFFER_W, BUFFER_H, 0, 0, BUFFER_W, 2, INK.ink);
	for (const bed of garden.beds) {
		const cell = potCell(bed.id);
		const cx = cell.x + 22;
		const base = cell.y + cell.h - 8;
		fillRect(buf, BUFFER_W, BUFFER_H, cell.x + 12, cell.y + 22, 24, 12, INK.soil);
		fillRect(buf, BUFFER_W, BUFFER_H, cell.x + 10, cell.y + 20, 28, 3, INK.rim);
		if (bed.plantId && bed.stage !== 'empty') plantMark(buf, bed, cx, base);
		if (bed.water < 1 && bed.stage !== 'empty') plot(buf, BUFFER_W, cell.x + 8, cell.y + 8, BUFFER_H, INK.water);
		if (bed.nutrient < 1 && bed.stage !== 'empty') plot(buf, BUFFER_W, cell.x + 12, cell.y + 8, BUFFER_H, INK.gold);
		if (bed.bugs.length) fillRect(buf, BUFFER_W, BUFFER_H, cell.x + 30, cell.y + 10, 3, 2, INK.tomato);
		if (bed.id === selected) {
			fillRect(buf, BUFFER_W, BUFFER_H, cell.x + 8, cell.y + 16, 32, 1, INK.water);
			fillRect(buf, BUFFER_W, BUFFER_H, cell.x + 8, cell.y + 34, 32, 1, INK.water);
		}
	}
	return buf;
}
