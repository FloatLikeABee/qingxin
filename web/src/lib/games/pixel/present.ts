export function markPixelCanvas(canvas: HTMLCanvasElement) {
	canvas.style.imageRendering = 'pixelated';
}

export function pixelBlock(cssW: number, cssH: number): number {
	const byW = Math.floor(cssW / 192);
	const byH = Math.floor(cssH / 120);
	return Math.max(1, Math.min(byW || 1, byH || 1));
}

export function sizePixelRenderer(
	renderer: {
		setPixelRatio(n: number): void;
		setSize(w: number, h: number, updateStyle?: boolean): void;
	},
	cssW: number,
	cssH: number
) {
	const block = pixelBlock(cssW, cssH);
	renderer.setPixelRatio(1);
	renderer.setSize(Math.max(1, Math.floor(cssW / block)), Math.max(1, Math.floor(cssH / block)), false);
}
