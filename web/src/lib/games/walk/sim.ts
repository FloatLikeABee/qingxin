export interface WalkState {
	x: number;
	over: boolean;
}

export function createWalk(): WalkState {
	return { x: 16, over: false };
}

export function stepWalk(state: WalkState) {
	state.x += 4;
	if (state.x > 168) state.x = 16;
}

export function holdWalk(state: WalkState) {
	return state.x;
}
