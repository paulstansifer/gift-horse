<script lang="ts">
  import type { Gift } from '../shared/types';
  import { GIFT_STATES } from '../shared/types';
  import { STATE_LABEL, stateCounts } from '../shared/domain';
  import StateIcon from './StateIcon.svelte';

  let { gifts }: { gifts: Gift[] } = $props();
  const counts = $derived(stateCounts(gifts));
</script>

<div class="summary" aria-label="Totals">
  {#each GIFT_STATES as s (s)}
    <span title={STATE_LABEL[s]} class:zero={counts[s] === 0}><StateIcon state={s} /> {counts[s]}</span>
  {/each}
</div>

<style>
  .summary {
    display: flex;
    gap: 0.9rem;
    font-variant-numeric: tabular-nums;
  }
  .zero {
    opacity: 0.4;
  }
</style>
