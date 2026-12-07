/** Compact page action. Width follows the label; it never becomes a full-bleed bar. */
export const PAGE_ACTION_CLASS = 'qx-page-action';

/** Utility classes that stretch a control across its container or the viewport. */
const FULL_BLEED_WIDTH =
	/^(?:!)?(?:w-full|w-screen|w-dvw|w-svw|w-lvw|w-\[100%\]|w-\[100vw\]|w-\[100dvw\])(?:!)?$/;

/**
 * Drop full-bleed width utilities. If one was present, mark the control as a
 * page action so the shared style can keep it label-sized.
 * Unrelated classes (spacing, type scale, min height) stay intact.
 */
export function actionClass(className = ''): string {
	const tokens = className.split(/\s+/).filter(Boolean);
	const rest = tokens.filter((token) => !FULL_BLEED_WIDTH.test(token));
	const hadBleed = rest.length !== tokens.length;
	if (hadBleed && !rest.includes(PAGE_ACTION_CLASS)) rest.unshift(PAGE_ACTION_CLASS);
	return rest.join(' ');
}

export function isPageActionClass(className: string): boolean {
	return className.split(/\s+/).includes(PAGE_ACTION_CLASS);
}
