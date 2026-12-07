import { error } from '@sveltejs/kit';
import { getModule, MODULES } from '#lib/modules';
import type { EntryGenerator, PageLoad } from './$types';

// Every catalog slug now has its own route. An empty entries() list cannot be
// prerendered, and the shell is only a client fallback for an unknown slug.
export const prerender = false;

export const entries: EntryGenerator = () =>
	MODULES.filter(
		(item) =>
			![
				'mood',
				'hustle',
				'finance',
				'elder',
				'pet',
				'local',
				'health',
				'create',
				'shangban',
				'jimutai',
				'study',
				'ai',
				'secrets',
				'games'
			].includes(item.slug)
	).map((item) => ({
		slug: item.slug
	}));

export const load: PageLoad = ({ params }) => {
	const module = getModule(params.slug);
	if (!module) error(404, '未找到该模块');
	return { module };
};
