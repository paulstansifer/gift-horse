<script lang="ts">
  import type { Gift } from '../shared/types';
  import { locationLabel } from '../shared/domain';
  import { app } from '../store.svelte';
  import Icon from './Icon.svelte';

  /** Left behind in a list after a gift is dragged out of it. `gift` is the gift as it was here. */
  let { gift }: { gift: Gift } = $props();

  const now = $derived(app.snapshot.gifts.find((g) => g.id === gift.id));
  const dest = $derived(now ? locationLabel(app.snapshot, now) : '');
</script>

<li class="moved" role="status">
  <span class="msg"><Icon name="subdirectory_arrow_right" /> Moved <strong>{now?.name ?? gift.name}</strong>{#if dest} to {dest}{/if}</span>
  <button class="btn small" onclick={() => app.leaveCopy(gift.id)}>Leave a copy behind</button>
  <button class="x" type="button" aria-label="Dismiss" title="Dismiss" onclick={() => app.dismissMoved(gift.id)}><Icon name="close" /></button>
</li>

<style>
  .moved {
    position: relative;
    list-style: none;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.3rem 0.7rem;
    padding: 0.6rem 2.2rem 0.6rem 0.7rem;
    border: 1px dashed var(--line);
    border-radius: 10px;
    background: transparent;
    color: var(--muted);
  }
  .msg {
    overflow-wrap: anywhere;
  }
  .msg strong {
    color: var(--text);
    font-weight: 600;
  }
  .x {
    position: absolute;
    top: 0.2rem;
    right: 0.25rem;
    border: none;
    background: transparent;
    color: var(--muted);
    font-size: 0.95rem;
    line-height: 1;
    padding: 0.3rem 0.4rem;
    border-radius: 6px;
    cursor: pointer;
  }
  .x:hover {
    background: var(--accent-soft);
    color: var(--text);
  }
</style>
