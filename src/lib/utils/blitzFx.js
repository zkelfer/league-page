// ============================================================================
// Blitz animation layer — ONE shared module. Every page imports from here so
// timing/easing live in one place and the reduced-motion gate is consistent.
//
// GOLDEN RULES:
//  • Animate on reveal/interaction, never on idle. The only allowed idle loops
//    are: the #1 all-time record shimmer, the reigning-champion float, and the
//    hero lightning (all CSS, in blitz.css).
//  • `reducedMotion()` is a hard gate — every effect below early-returns on it,
//    and every CSS keyframe is disabled in blitz.css's reduced-motion block.
//  • Particles run on canvas-confetti's SINGLE global canvas + rAF loop (capped,
//    self-stopping). No per-component rAF loops.
//
// ADDING A NEW ANIMATED ELEMENT:
//  - Reveal-on-scroll: `use:reveal` (optionally `use:reveal={{ effect, delay }}`).
//  - A number: `use:countUp={{ value, decimals }}`.
//  - A one-shot celebration: call `burst()` / `confettiRain()` / `screenShake()`
//    from a real-data event handler only.
//  - New CSS motion: add the keyframe in blitz.css AND disable it in the
//    reduced-motion block there. Pull timing from TIMING below.
// ============================================================================
import { browser } from '$app/environment';

export const reducedMotion = () =>
	browser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Theme color mirror (canvas can't cheaply read CSS vars). Keep in sync with
// the Blitz tokens in src/theme.
export const BLITZ_COLORS = ['#FFD24A', '#FF8A00', '#3CE0FF', '#FF3CAC', '#5DFF9F', '#d68bff'];

// Centralized timing/easing (ms). One source of truth.
export const TIMING = {
	reveal: 520,
	stagger: 80,
	countUp: 1100,
	glint: 750,
	wipe: 260,
	shake: { light: 280, medium: 420, heavy: 600 },
	overshoot: 'cubic-bezier(0.2, 1.4, 0.4, 1)',
	easeOut: 'cubic-bezier(0.2, 1, 0.3, 1)'
};

// ── particles (canvas-confetti — single global canvas/loop, capped) ──────────

// Global confetti cooldown: never fire more than once per this window, so
// scrolling/navigating between pages doesn't spam confetti. Explicit user
// actions (a click, the Konami code) can bypass with { force: true }.
const CONFETTI_COOLDOWN_MS = 15000;
let _lastConfetti = -Infinity;
const confettiAllowed = (force = false) => {
	if (!browser || reducedMotion()) return false;
	const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
	if (!force && now - _lastConfetti < CONFETTI_COOLDOWN_MS) return false;
	_lastConfetti = now;
	return true;
};

/** Tier-2 one-shot burst. Real events only (win, champion reveal, #1). */
export const burst = async ({ x = 0.5, y = 0.35, colors = BLITZ_COLORS, count = 90, force = false } = {}) => {
	if (!confettiAllowed(force)) return;
	try {
		const confetti = (await import('canvas-confetti')).default;
		confetti({
			particleCount: Math.min(count, 120),
			spread: 75,
			startVelocity: 42,
			origin: { x, y },
			colors,
			scalar: 0.9,
			ticks: 160,
			disableForReducedMotion: true
		});
	} catch (e) {
		/* non-essential */
	}
};

/** Tier-2 confetti rain from the top. Bounded duration → self-stopping. */
export const confettiRain = async ({ colors = BLITZ_COLORS, count = 160, duration = 1800, force = false } = {}) => {
	if (!confettiAllowed(force)) return;
	try {
		const confetti = (await import('canvas-confetti')).default;
		const perFrame = Math.max(2, Math.min(6, Math.round(count / 30)));
		const end = performance.now() + duration;
		const frame = (now) => {
			confetti({
				particleCount: perFrame,
				angle: 90,
				spread: 60,
				startVelocity: 28,
				gravity: 1.15,
				origin: { x: Math.random(), y: -0.1 },
				colors,
				scalar: 0.9,
				ticks: 220,
				disableForReducedMotion: true
			});
			if (now < end) requestAnimationFrame(frame);
		};
		requestAnimationFrame(frame);
	} catch (e) {
		/* non-essential */
	}
};

// ── screen shake (one-shot) ──────────────────────────────────────────────────
/** intensity: 'light' | 'medium' | 'heavy' (or a number = ms, back-compat). */
export const screenShake = (intensity = 'medium') => {
	if (!browser || reducedMotion()) return;
	const ms = typeof intensity === 'number' ? intensity : TIMING.shake[intensity] || TIMING.shake.medium;
	const cls = typeof intensity === 'string' && intensity !== 'medium' ? `blitz-shake-${intensity}` : 'blitz-shake';
	document.body.classList.add(cls);
	setTimeout(() => document.body.classList.remove(cls), ms);
};

// ── count-up action (overshoot then settle; instant under reduced motion) ─────
export const countUp = (node, params = {}) => {
	let { value = 0, decimals = 0, duration = TIMING.countUp, prefix = '', suffix = '' } = params;
	const fmt = (n) =>
		prefix + Number(n).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;

	if (!browser || reducedMotion() || typeof IntersectionObserver === 'undefined') {
		node.textContent = fmt(value);
		return { update(p) { value = p.value ?? value; node.textContent = fmt(value); } };
	}

	let started = false;
	const run = () => {
		started = true;
		const start = performance.now();
		const c1 = 1.0, c3 = c1 + 1; // mild easeOutBack → slight overshoot, settles to exact value
		const tick = (now) => {
			const t = Math.min(1, (now - start) / duration);
			const eased = t >= 1 ? 1 : 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
			node.textContent = fmt(value * eased);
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

// ── reveal-on-scroll action (fires once) ─────────────────────────────────────
/**
 * use:reveal — fades/rises a node in once it scrolls into view, and optionally
 * fires one JS effect. Reduced motion → shown instantly, no transition.
 * @param {{ effect?: (node)=>void, delay?: number, threshold?: number }} params
 */
export const reveal = (node, params = {}) => {
	let { effect = null, delay = 0, threshold = 0.2 } = params;

	if (!browser || reducedMotion() || typeof IntersectionObserver === 'undefined') {
		node.classList.add('reveal-shown');
		return { update(p) { effect = p?.effect ?? effect; } };
	}

	node.classList.add('reveal-init');
	if (delay) node.style.setProperty('--reveal-delay', `${delay}ms`);
	let done = false;
	const io = new IntersectionObserver((entries) => {
		if (entries[0].isIntersecting && !done) {
			done = true;
			node.classList.add('reveal-shown');
			if (effect) { try { effect(node); } catch (e) { /* */ } }
			io.disconnect();
		}
	}, { threshold });
	io.observe(node);

	return {
		update(p) { effect = p?.effect ?? effect; },
		destroy() { io.disconnect(); }
	};
};

/** Container action: stagger direct children's reveal by TIMING.stagger. */
export const revealGroup = (node, params = {}) => {
	const { stagger = TIMING.stagger, threshold = 0.15 } = params;
	const kids = Array.from(node.children);
	const cleanups = kids.map((kid, i) => {
		const r = reveal(kid, { delay: i * stagger, threshold });
		return r?.destroy;
	});
	return { destroy() { cleanups.forEach((c) => c && c()); } };
};

// ── 3D tilt-on-hover action (no-op under reduced motion) ─────────────────────
export const tilt = (node, params = {}) => {
	const { max = 10, perspective = 600 } = params;
	if (!browser || reducedMotion()) return {};
	node.style.willChange = 'transform';
	const onMove = (e) => {
		const r = node.getBoundingClientRect();
		const px = (e.clientX - r.left) / r.width - 0.5;
		const py = (e.clientY - r.top) / r.height - 0.5;
		node.style.transform = `perspective(${perspective}px) rotateY(${px * max}deg) rotateX(${-py * max}deg)`;
	};
	const onLeave = () => { node.style.transform = ''; };
	node.addEventListener('pointermove', onMove);
	node.addEventListener('pointerleave', onLeave);
	return { destroy() { node.removeEventListener('pointermove', onMove); node.removeEventListener('pointerleave', onLeave); } };
};

// ── Konami code → brief "arcade overdrive" ───────────────────────────────────
export const arcadeOverdrive = () => {
	if (!browser || reducedMotion()) return;
	document.body.classList.add('blitz-overdrive');
	burst({ y: 0.5, count: 120, force: true });
	confettiRain({ count: 140, duration: 1400, force: true });
	screenShake('heavy');
	setTimeout(() => document.body.classList.remove('blitz-overdrive'), 900);
};

/** Attach the Konami listener; returns a cleanup fn. Call once (in layout). */
export const initKonami = (onTrigger = arcadeOverdrive) => {
	if (!browser) return () => {};
	const seq = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
	let idx = 0;
	const onKey = (e) => {
		const k = (e.key || '').toLowerCase();
		idx = k === seq[idx] ? idx + 1 : k === seq[0] ? 1 : 0;
		if (idx === seq.length) { idx = 0; onTrigger(); }
	};
	window.addEventListener('keydown', onKey);
	return () => window.removeEventListener('keydown', onKey);
};
