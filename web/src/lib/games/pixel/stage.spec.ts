import { describe, expect, it } from 'vitest';
import { BUFFER_W, createBuffer, INKS, integerScale, plot } from './stage';

describe('pixel stage', () => {
	it('scales a 390px phone by 2 to 384 CSS pixels', () => {
		expect(integerScale(390, 844)).toBe(2);
		expect(BUFFER_W * integerScale(390, 844)).toBe(384);
	});

	it('rejects a 17th ink', () => {
		const buf = createBuffer(4, 4);
		expect(INKS).toHaveLength(16);
		expect(() => plot(buf, 4, 0, 0, 4, 16)).toThrow(/ink/);
	});
});
