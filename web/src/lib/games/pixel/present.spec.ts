import { describe, expect, it } from 'vitest';
import { pixelBlock } from './present';

describe('pixel present', () => {
	it('uses whole pixels that fit a 390-wide phone', () => {
		expect(pixelBlock(390, 500)).toBe(2);
		expect(Math.floor(390 / pixelBlock(390, 500))).toBeLessThanOrEqual(195);
	});

	it('stays chunky on a desktop stage', () => {
		expect(pixelBlock(1280, 700)).toBe(5);
	});
});
