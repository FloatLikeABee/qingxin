/** Glassy compact control, same family as the game-entrance back pill. */
export const BACK_LINK_CLASS = 'qx-dock-glass qx-back';

export interface BackLinkCopy {
	/** Accessible name. Keeps a leading ← so the name matches the old text link. */
	ariaLabel: string;
	/** Visible words. The chevron mark replaces a leading ←. */
	visible: string;
}

/**
 * Split a back label into the accessible name and the words beside the chevron.
 * `← 返回模块中心` stays the accessible name; the pill shows 返回模块中心.
 */
export function backLinkCopy(label: string): BackLinkCopy {
	const trimmed = label.trim();
	if (trimmed.startsWith('←')) {
		return { ariaLabel: trimmed, visible: trimmed.slice(1).trim() };
	}
	return { ariaLabel: `← ${trimmed}`, visible: trimmed };
}
