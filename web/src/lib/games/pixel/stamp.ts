import { createBuffer, fillRect, INK } from './stage';

const STAMP = 32;

export function paintStamp(motif: string): Uint8Array | null {
	if (motif !== 'garden' && motif !== 'cloud' && motif !== 'shelf' && motif !== 'cook') return null;
	const buf = createBuffer(STAMP, STAMP);
	buf.fill(INK.sky);
	if (motif === 'garden' || motif === 'cook') {
		fillRect(buf, STAMP, STAMP, 4, 20, 24, 8, INK.sill);
		fillRect(buf, STAMP, STAMP, 10, 16, 12, 8, INK.soil);
		fillRect(buf, STAMP, STAMP, 14, 8, 4, 10, INK.leafDark);
		fillRect(buf, STAMP, STAMP, 12, 6, 8, 6, motif === 'cook' ? INK.tomato : INK.leaf);
	} else if (motif === 'cloud') {
		fillRect(buf, STAMP, STAMP, 4, 18, 24, 4, INK.rim);
		fillRect(buf, STAMP, STAMP, 8, 8, 10, 6, INK.rim);
		fillRect(buf, STAMP, STAMP, 18, 10, 3, 8, INK.ink);
	} else {
		fillRect(buf, STAMP, STAMP, 6, 8, 20, 4, INK.soil);
		fillRect(buf, STAMP, STAMP, 6, 16, 20, 4, INK.soil);
		fillRect(buf, STAMP, STAMP, 8, 18, 4, 3, INK.tomato);
		fillRect(buf, STAMP, STAMP, 14, 18, 4, 3, INK.leaf);
		fillRect(buf, STAMP, STAMP, 20, 18, 4, 3, INK.gold);
	}
	return buf;
}

export const STAMP_SIZE = STAMP;
