import { sveltekit } from '@sveltejs/kit/vite';
import vercel from '@sveltejs/adapter-vercel';
import node from '@sveltejs/adapter-node';

const dockerBuild = process.env.DOCKER_BUILD;

/** @type {import('vite').UserConfig} */
const config = {
	plugins: [
		sveltekit({
			adapter: dockerBuild ? node() : vercel()
		})
	]
};

export default config;
