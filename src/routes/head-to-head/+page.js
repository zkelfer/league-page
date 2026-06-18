import { redirect } from '@sveltejs/kit';

// Head-to-Head now lives as a tab on the Rivalry page.
export function load() {
	throw redirect(308, '/rivalry?view=h2h');
}
