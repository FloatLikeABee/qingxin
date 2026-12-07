import { describe, expect, it } from 'vitest';
import { storeRoomPalette } from './lighting';

function luminance(hex: number) {
	const channel = (shift: number) => {
		const value = ((hex >> shift) & 255) / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}

function cssLuminance(color: string) {
	const hex = color.replace('#', '');
	return luminance(Number.parseInt(hex, 16));
}

describe('store room light', () => {
	it('keeps the shop lit when the page is dark', () => {
		const day = storeRoomPalette(false);
		const night = storeRoomPalette(true);
		expect(night).toBe(day);
		expect(night.mode).toBe('shop');
		expect(night.sun).toBeGreaterThanOrEqual(1.2);
		expect(night.hemi).toBeGreaterThanOrEqual(0.7);
		expect(night.exposure).toBeGreaterThanOrEqual(1);
		expect(luminance(night.wall)).toBeGreaterThan(0.55);
		expect(luminance(night.cream)).toBeGreaterThan(0.55);
		expect(luminance(night.background)).toBeGreaterThan(0.55);
		expect(luminance(night.asphalt)).toBeGreaterThan(0.45);
		expect(luminance(night.hemiGround)).toBeGreaterThan(0.45);
		expect(cssLuminance(night.floorA)).toBeGreaterThan(0.55);
		expect(cssLuminance(night.floorB)).toBeGreaterThan(0.55);
	});
});
