export const SEALS = [
	'tomato',
	'cucumber',
	'eggplant',
	'chili',
	'carrot',
	'radish',
	'cabbage',
	'lettuce',
	'spinach',
	'scallion'
] as const;

export type SealId = (typeof SEALS)[number];

export interface ShelfRound {
	gap: SealId;
	placed: SealId | null;
	over: boolean;
	notice: string;
}

export function createRound(seed = 0): ShelfRound {
	const gap = SEALS[Math.abs(seed) % SEALS.length] ?? 'tomato';
	return { gap, placed: null, over: false, notice: '看清货架，再补上缺的。' };
}

export function chooseSeal(round: ShelfRound, id: SealId) {
	if (id !== round.gap) {
		round.placed = null;
		round.over = false;
		round.notice = '不是这格。';
		return;
	}
	round.placed = id;
	round.notice = '补上了。';
}
