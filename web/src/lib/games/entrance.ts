import { BACK_LINK_CLASS } from '#lib/ui/backLink';

/** Catalog destination for every game entrance. */
export const ENTRANCE_BACK_HREF = '/modules/games';

/** Accessible name. The visible control reads 返回目录 beside a chevron mark. */
export const ENTRANCE_BACK_LABEL = '← 返回目录';

export const ENTRANCE_BACK_VISIBLE = '返回目录';

/** Glassy compact control, same family as the play docks. Not a text link. */
export const ENTRANCE_BACK_CLASS = BACK_LINK_CLASS;

/**
 * Entrance blurbs have to sit under a short preview on a phone and a laptop
 * without growing the page past the viewport.
 */
export const ENTRANCE_ABOUT_MAX = 140;

export function entranceAboutFits(about: string): boolean {
	return about.trim().length > 0 && [...about].length <= ENTRANCE_ABOUT_MAX;
}
