<script lang="ts">
  import Icon from './Icon.svelte';

  let { year, hrefFor }: { year: number; hrefFor: (y: number) => string } = $props();
</script>

<nav class="year-nav" aria-label="Year">
  <a class="btn small ghost" href={hrefFor(year - 1)} aria-label="Previous year"><Icon name="chevron_left" /></a>
  <span class="year">{year}</span>
  <a class="btn small ghost" href={hrefFor(year + 1)} aria-label="Next year"><Icon name="chevron_right" /></a>
</nav>

<style>
  .year-nav {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }
  .year {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    min-width: 3.2em;
    text-align: center;
  }
</style>
