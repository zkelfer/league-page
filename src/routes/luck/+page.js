import { getLuckIndex } from '#lib/utils/helper';

export async function load() {
	return {
		luckData: getLuckIndex(),
	};
}
