export const SKUS = [
	'water',
	'bread',
	'milk',
	'snacks',
	'bento',
	'noodles',
	'soda',
	'coffee',
	'icecream',
	'chocolate'
] as const;
export type SkuId = (typeof SKUS)[number];

export const ORIGINAL_SKUS = ['water', 'bread', 'milk', 'snacks', 'bento'] as const;

export interface GoodsDef {
	id: SkuId;
	name: string;
	price: number;
	crateCost: number;
	crateSize: number;
	color: string;
	chilled?: boolean;
}

export const GOODS: Record<SkuId, GoodsDef> = {
	water: { id: 'water', name: '矿泉水', price: 3, crateCost: 8, crateSize: 8, color: '#3B82F6' },
	bread: { id: 'bread', name: '吐司', price: 6, crateCost: 14, crateSize: 6, color: '#EAB308' },
	milk: {
		id: 'milk',
		name: '鲜奶',
		price: 8,
		crateCost: 18,
		crateSize: 6,
		color: '#14B8A6',
		chilled: true
	},
	snacks: { id: 'snacks', name: '零食', price: 5, crateCost: 12, crateSize: 8, color: '#F97316' },
	bento: { id: 'bento', name: '便当', price: 16, crateCost: 28, crateSize: 4, color: '#C45C6A' },
	noodles: { id: 'noodles', name: '泡面', price: 7, crateCost: 15, crateSize: 6, color: '#EF4444' },
	soda: { id: 'soda', name: '汽水', price: 4, crateCost: 10, crateSize: 8, color: '#22C55E' },
	coffee: { id: 'coffee', name: '咖啡', price: 10, crateCost: 20, crateSize: 6, color: '#92400E' },
	icecream: {
		id: 'icecream',
		name: '冰淇淋',
		price: 8,
		crateCost: 18,
		crateSize: 4,
		color: '#F472B6',
		chilled: true
	},
	chocolate: {
		id: 'chocolate',
		name: '巧克力',
		price: 9,
		crateCost: 16,
		crateSize: 6,
		color: '#6D28D9'
	}
};

export function isSku(value: string): value is SkuId {
	return (SKUS as readonly string[]).includes(value);
}

export function emptyStock(): Record<SkuId, number> {
	return {
		water: 0,
		bread: 0,
		milk: 0,
		snacks: 0,
		bento: 0,
		noodles: 0,
		soda: 0,
		coffee: 0,
		icecream: 0,
		chocolate: 0
	};
}

export function defaultStorage(): Record<SkuId, number> {
	return {
		water: 10,
		bread: 8,
		milk: 8,
		snacks: 10,
		bento: 6,
		noodles: 6,
		soda: 8,
		coffee: 4,
		icecream: 4,
		chocolate: 6
	};
}

export function resolveStorage(partial?: Partial<Record<SkuId, number>>): Record<SkuId, number> {
	if (!partial) return defaultStorage();
	const out = emptyStock();
	for (const sku of SKUS) {
		const n = partial[sku];
		if (typeof n === 'number' && Number.isFinite(n)) out[sku] = Math.max(0, Math.floor(n));
	}
	return out;
}

export function totalUnits(stock: Record<SkuId, number>): number {
	return SKUS.reduce((sum, sku) => sum + (stock[sku] ?? 0), 0);
}
