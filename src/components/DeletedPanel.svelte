<script lang="ts">
  import type { Gift } from '../shared/types';
  import { app } from '../store.svelte';
  import Icon from './Icon.svelte';

  let { gift }: { gift: Gift } = $props();
</script>

<li class="deleted" role="status">
  <span class="msg"><Icon name="delete" /> Deleted <strong>{gift.name}</strong></span>
  <button class="btn small" onclick={() => app.undoDelete(gift.id)}><Icon name="undo" /> Undo</button>
  <button class="x" type="button" aria-label="Dismiss" title="Dismiss" onclick={() => app.dismissDeleted(gift.id)}><Icon name="close" /></button>
</li>

<style>
  .deleted {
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
