// Blitz animation helpers. Everything here is a no-op (or instant) when the
// user prefers reduced motion, so the site degrades to the calm static version.
import { browser } from '$app/environment';

export const reducedMotion = () =>
	browser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const BLITZ_COLORS = ['#FFD24A', '#FF8A00', '#3CE0FF', '#FF3CAC', '#5DFF9F', '#d68bff'];

/**
 * Tier-2 one-shot particle burst. Capped, never looping, stops itself.
 * Fire ONLY on a real event (champion reveal, dynasty #1, a win). No-op when
 * reduced motion is requested.
 * @param {{x?:number, y?:number, count?:number}} opts  origin (0-1) + particle cap
 */
export const burst = async ({ x = 0.5, y = 0.35, count = 90 } = {}) => {
	if (!browser || reducedMotion()) return;
	try {
		const confetti = (await import('canvas-confetti')).default;
		const particleCount = Math.min(count, 120); // hard cap for mobile perf
		confetti({
			particleCount,
			spread: 75,
			startVelocity: 42,
			origin: { x, y },
			colors: BLITZ_COLORS,
			scalar: 0.9,
			ticks: 160,
			disableForReducedMotion: true
		});
	} catch (e) {
		/* confetti is non-essential */
	}
};

/**
 * Brief screen-shake by toggling a body class (see blitz.css). One-shot.
 */
export const screenShake = (ms = 420) => {
	if (!browser || reducedMotion()) return;
	document.body.classList.add('blitz-shake');
	setTimeout(() => document.body.classList.remove('blitz-shake'), ms);
};

/**
 * Svelte action: count a number up to its target when it scrolls into view.
 * Reduced motion (or no IntersectionObserver) → show the final value instantly.
 * Usage: <span use:countUp={{ value: 1234, decimals: 0 }} />
 */
export const countUp = (node, params = {}) => {
	let { value = 0, decimals = 0, duration = 1100, prefix = '', suffix = '' } = params;
	const fmt = (n) =>
		prefix + Number(n).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;

	if (!browser || reducedMotion() || typeof IntersectionObserver === 'undefined') {
		node.textContent = fmt(value);
		return {
			update(p) { value = p.value ?? value; node.textContent = fmt(value); }
		};
	}

	let started = false;
	const run = () => {
		started = true;
		const start = performance.now();
		const from = 0;
		const tick = (now) => {
			const t = Math.min(1, (now - start) / duration);
			const eased = 1 - Math.pow(1 - t, 3);
			node.textContent = fmt(from + (value - from) * eased);
			if (t < 1) requestAnimationFrame(tick);
			else node.textContent = fmt(value);
		};
		requestAnimationFrame(tick);
	};

	node.textContent = fmt(0);
	const io = new IntersectionObserver((entries) => {
		if (entries[0].isIntersecting && !started) { run(); io.disconnect(); }
	}, { threshold: 0.4 });
	io.observe(node);

	return {
		update(p) { value = p.value ?? value; if (!started) node.textContent = fmt(0); },
		destroy() { io.disconnect(); }
	};
};
