<script>
  // Dev-only: re-roll the projection by POSTing to /api/regenerate-projection.
  // The endpoint is built separately; if it 404s in prod that's fine since this
  // component is only rendered when `dev` is true (gated by the parent).
  export let lastGenerated; // ISO string of current meta.generatedAt

  let loading = false;
  let result = null; // { ok, message, generatedAt? }

  const fmt = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    return isNaN(d.getTime()) ? "—" : d.toLocaleString("en-US");
  };

  async function regenerate() {
    if (loading) return;
    loading = true;
    result = null;
    try {
      const res = await fetch("/api/regenerate-projection", { method: "POST" });
      let body = null;
      try {
        body = await res.json();
      } catch (e) {
        /* non-JSON response */
      }
      if (res.ok) {
        result = {
          ok: true,
          message:
            body?.message ??
            "Projection regenerated. Reload to see the new roll.",
          generatedAt: body?.generatedAt ?? body?.meta?.generatedAt ?? null,
        };
      } else {
        result = {
          ok: false,
          message: `Failed (${res.status}). Endpoint may not be wired yet.`,
        };
      }
    } catch (err) {
      result = {
        ok: false,
        message: `Request error: ${err?.message ?? "unknown"}`,
      };
    } finally {
      loading = false;
    }
  }
</script>

<section class="regen">
  <div class="regen-row">
    <button class="btn" on:click={regenerate} disabled={loading}>
      {#if loading}
        <span class="spinner" aria-hidden="true"></span> Regenerating…
      {:else}
        🎲 Regenerate Projection
      {/if}
    </button>
    <span class="meta blitz-mono"
      >Last generated: {fmt(result?.generatedAt ?? lastGenerated)}</span
    >
  </div>
  {#if result}
    <p class="result" class:ok={result.ok} class:err={!result.ok}>
      {result.message}
    </p>
  {/if}
  <p class="note">Dev-only control — not shown in production.</p>
</section>

<style>
  .regen {
    margin: 1.6em 0 0.5em;
    padding: 0.9em 1em;
    border: 1px dashed var(--border-hot);
    border-radius: var(--radius);
    background: var(--surface-2);
  }
  .regen-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.8em;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5em;
    padding: 0.55em 1em;
    border: none;
    border-radius: var(--radius-sm);
    background: var(--purple-light);
    color: #fff;
    font-family: "Oswald", sans-serif;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    font-weight: 600;
    cursor: pointer;
    transition: filter 0.14s ease;
  }
  .btn:hover:not(:disabled) {
    filter: brightness(1.12);
  }
  .btn:disabled {
    opacity: 0.7;
    cursor: progress;
  }
  .spinner {
    width: 14px;
    height: 14px;
    border: 2px solid rgba(255, 255, 255, 0.4);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  .meta {
    font-size: 0.66rem;
    color: var(--g999);
  }
  .result {
    margin: 0.7em 0 0;
    font-size: 0.88rem;
  }
  .result.ok {
    color: var(--lime);
  }
  .result.err {
    color: var(--pink);
  }
  .note {
    margin: 0.5em 0 0;
    font-size: 0.66rem;
    color: var(--g999);
    font-style: italic;
  }
  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation: none;
    }
  }
</style>
