<script>
  // Persistent, always-visible disclaimer. Sticks to the top of the viewport so
  // that NO scenario, table, or bracket on this page can ever be mistaken for a
  // real result. This is the deliberate exception to the site's real-data rule.
</script>

<div
  class="projection-banner"
  role="note"
  aria-label="This page is a projection, not real results"
>
  <div class="ticker" aria-hidden="true">
    <span class="run">
      PROJECTION · NOT REAL RESULTS · FOR FUN · PROJECTION · NOT REAL RESULTS ·
      FOR FUN · PROJECTION · NOT REAL RESULTS · FOR FUN ·
    </span>
    <span class="run">
      PROJECTION · NOT REAL RESULTS · FOR FUN · PROJECTION · NOT REAL RESULTS ·
      FOR FUN · PROJECTION · NOT REAL RESULTS · FOR FUN ·
    </span>
  </div>
  <div class="static-label">
    <span class="dot" aria-hidden="true"></span>
    PROJECTION · NOT REAL RESULTS · FOR FUN
  </div>
</div>

<style>
  .projection-banner {
    position: sticky;
    top: 0;
    z-index: 30;
    width: 100%;
    background: repeating-linear-gradient(
      -45deg,
      var(--pink) 0,
      var(--pink) 18px,
      #1c0833 18px,
      #1c0833 36px
    );
    border-bottom: 2px solid var(--gold);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
    overflow: hidden;
  }

  /* Scrolling caution-tape ticker (wide screens) */
  .ticker {
    display: flex;
    white-space: nowrap;
    background: rgba(28, 8, 51, 0.78);
  }
  .run {
    display: inline-block;
    padding: 0.35em 0;
    font-family: "Roboto Mono", monospace;
    text-transform: uppercase;
    letter-spacing: 0.18em;
    font-weight: 700;
    font-size: 0.74rem;
    color: var(--gold-bright);
    text-shadow: 0 0 8px rgba(255, 210, 74, 0.35);
    animation: marquee 22s linear infinite;
  }

  /* Static fallback label so the message is ALWAYS legible, even when
	   the marquee is paused for reduced-motion users / on small screens. */
  .static-label {
    display: none;
    align-items: center;
    justify-content: center;
    gap: 0.5em;
    padding: 0.4em 0.75em;
    background: rgba(28, 8, 51, 0.88);
    font-family: "Roboto Mono", monospace;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    font-weight: 700;
    font-size: 0.7rem;
    color: var(--gold-bright);
    text-align: center;
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--pink);
    box-shadow: 0 0 8px var(--pink);
    animation: pulse 1.6s ease-in-out infinite;
  }

  @keyframes marquee {
    from {
      transform: translateX(0);
    }
    to {
      transform: translateX(-100%);
    }
  }
  @keyframes pulse {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.35;
    }
  }

  @media (max-width: 620px) {
    .ticker {
      display: none;
    }
    .static-label {
      display: flex;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ticker {
      display: none;
    }
    .static-label {
      display: flex;
    }
    .dot {
      animation: none;
    }
  }
</style>
