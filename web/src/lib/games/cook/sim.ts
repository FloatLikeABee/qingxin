import { plantById, VEG_IDS, type VegId } from '../garden/plants';

export interface CookState {
	veg: VegId;
	step: number;
	done: boolean;
	notice: string;
}

const ORDER = ['洗', '下锅', '出锅'] as const;
export type CookAction = (typeof ORDER)[number];

export function createCook(): CookState {
	return { veg: 'tomato', step: 0, done: false, notice: '先选一种菜。' };
}

export function chooseVeg(state: CookState, veg: VegId) {
	state.veg = veg;
	state.step = 0;
	state.done = false;
	state.notice = `准备${plantById(veg)?.name ?? '菜'}。`;
}

export function cookStep(state: CookState, action: CookAction) {
	if (state.done) return;
	if (action !== ORDER[state.step]) {
		state.step = 0;
		state.done = false;
		state.notice = '淡了点，再来。';
		return;
	}
	state.step += 1;
	if (state.step >= ORDER.length) {
		state.done = true;
		state.notice = '好了。';
		return;
	}
	state.notice = `下一步：${ORDER[state.step]}。`;
}

export function vegIds(): readonly VegId[] {
	return VEG_IDS;
}
