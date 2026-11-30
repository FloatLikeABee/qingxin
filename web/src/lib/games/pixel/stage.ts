export const BUFFER_W = 192;
export const BUFFER_H = 120;

export const INKS = [
	'#7ec8f0',
	'#f4e7c8',
	'#243044',
	'#8a4b2a',
	'#3f8f3a',
	'#1f5c2e',
	'#e23d3d',
	'#2f8f45',
	'#6b3fa0',
	'#f97316',
	'#e07a2f',
	'#f4a4b8',
	'#d5e48a',
	'#3b82f6',
	'#eab308',
	'#fff6d8'
] as const;

export const INK = {
	sky: 0,
	sill: 1,
	ink: 2,
	soil: 3,
	leaf: 4,
	leafDark: 5,
	tomato: 6,
	cucumber: 7,
	eggplant: 8,
	chili: 9,
	carrot: 10,
	radish: 11,
	cabbage: 12,
	water: 13,
	gold: 14,
	rim: 15
} as const;

const RGB = INKS.map((hex) => {
	const n = Number.parseInt(hex.slice(1), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
});

export function integerScale(maxW: number, maxH: number): number {
	if (maxW < BUFFER_W || maxH < BUFFER_H) return 1;
	return Math.max(1, Math.floor(Math.min(maxW / BUFFER_W, maxH / BUFFER_H)));
}

export function createBuffer(w = BUFFER_W, h = BUFFER_H): Uint8Array {
	return new Uint8Array(w * h);
}

export function plot(buf: Uint8Array, w: number, x: number, y: number, h: number, ink: number) {
	if (ink < 0 || ink > 15) throw new Error('ink');
	if (x < 0 || y < 0 || x >= w || y >= h) return;
	buf[y * w + x] = ink;
}

export function fillRect(
	buf: Uint8Array,
	w: number,
	h: number,
	x: number,
	y: number,
	rw: number,
	rh: number,
	ink: number
) {
	for (let yy = y; yy < y + rh; yy++) {
		for (let xx = x; xx < x + rw; xx++) plot(buf, w, xx, yy, h, ink);
	}
}

export function blit(ctx: CanvasRenderingContext2D, buf: Uint8Array, w: number, h: number) {
	const image = ctx.createImageData(w, h);
	for (let i = 0; i < buf.length; i++) {
		const rgb = RGB[buf[i] ?? 0] ?? RGB[0];
		const p = i * 4;
		image.data[p] = rgb[0];
		image.data[p + 1] = rgb[1];
		image.data[p + 2] = rgb[2];
		image.data[p + 3] = 255;
	}
	ctx.imageSmoothingEnabled = false;
	ctx.putImageData(image, 0, 0);
}

export function fitPixelCanvas(canvas: HTMLCanvasElement, maxW: number, maxH: number): number {
	const scale = integerScale(maxW, maxH);
	canvas.width = BUFFER_W;
	canvas.height = BUFFER_H;
	canvas.style.width = `${BUFFER_W * scale}px`;
	canvas.style.height = `${BUFFER_H * scale}px`;
	const ctx = canvas.getContext('2d');
	if (ctx) ctx.imageSmoothingEnabled = false;
	return scale;
}
