<script lang="ts">
  import type { Gift } from '../shared/types';
  import { STATE_ICON, sortGifts } from '../shared/domain';

  /** Compact read-only gift list for overview screens. */
  let { gifts, empty = 'No gifts yet' }: { gifts: Gift[]; empty?: string } = $props();
</script>

{#if gifts.length === 0}
  <p class="muted none">{empty}</p>
{:else}
  <ul class="mini">
    {#each sortGifts(gifts) as g (g.id)}
      <li class:done={g.state === 'purchased'}><span class="icon">{STATE_ICON[g.state]}</span>{g.name}</li>
    {/each}
  </ul>
{/if}

<style>
  .mini {
    list-style: none;
    margin: 0.3rem 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }
  li {
    overflow-wrap: anywhere;
  }
  .icon {
    display: inline-block;
    width: 1.6em;
  }
  .done {
    color: var(--muted);
  }
  .none {
    margin: 0.3rem 0 0;
    font-size: 0.9rem;
  }
</style>
