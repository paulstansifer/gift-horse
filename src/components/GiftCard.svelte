<script lang="ts">
  import type { Gift } from '../shared/types';
  import { allowedStates, STATE_ICON, STATE_LABEL } from '../shared/domain';
  import { app } from '../store.svelte';
  import Linkify from './Linkify.svelte';
  import GiftEditor from './GiftEditor.svelte';
  import type { GiftAction } from './types';

  let { gift, actions = [] }: { gift: Gift; actions?: GiftAction[] } = $props();
  let editing = $state(false);
  let expanded = $state(false);

  const states = $derived(allowedStates(gift));
  const preview = $derived(gift.notes.split('\n')[0]);
  const hasMore = $derived(gift.notes.includes('\n') || gift.notes.length > 80);

  function remove() {
    if (confirm(`Delete "${gift.name}"?`)) app.deleteGift(gift.id, gift.version);
  }
</script>

<li class="gift" class:purchased={gift.state === 'purchased'}>
  {#if editing}
    <GiftEditor
      name={gift.name}
      notes={gift.notes}
      onsave={(f) => {
        app.updateGift(gift.id, gift.version, f);
        editing = false;
      }}
      oncancel={() => (editing = false)}
    />
  {:else}
    <div class="top">
      <div class="states" role="group" aria-label="State">
        {#each states as s (s)}
          <button
            class="state"
            class:on={gift.state === s}
            title={STATE_LABEL[s]}
            aria-label={STATE_LABEL[s]}
            aria-pressed={gift.state === s}
            onclick={() => gift.state !== s && app.updateGift(gift.id, gift.version, { state: s })}
          >{STATE_ICON[s]}</button>
        {/each}
      </div>
      <button class="name" onclick={() => (expanded = !expanded)} title="Show notes">{gift.name}</button>
    </div>
    {#if gift.notes}
      <div class="notes" class:clamp={!expanded}>
        <Linkify text={expanded ? gift.notes : preview} />{#if !expanded && hasMore}…{/if}
      </div>
    {/if}
    <div class="actions">
      {#each actions as a (a.label)}
        <button class="btn small" class:primary={a.primary} title={a.title} onclick={() => a.run(gift)}>{a.label}</button>
      {/each}
      <span class="spacer"></span>
      <button class="btn small ghost" title="Edit" aria-label="Edit" onclick={() => (editing = true)}>✏️</button>
      <button class="btn small ghost" title="Delete" aria-label="Delete" onclick={remove}>🗑️</button>
    </div>
  {/if}
</li>

<style>
  .gift {
    list-style: none;
    padding: 0.6rem 0.7rem;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--card);
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .states {
    display: flex;
    flex-shrink: 0;
    border: 1px solid var(--line);
    border-radius: 999px;
    overflow: hidden;
  }
  .state {
    border: none;
    background: transparent;
    padding: 0.2rem 0.35rem;
    font-size: 1.05rem;
    filter: grayscale(1);
    opacity: 0.35;
    cursor: pointer;
  }
  .state.on {
    filter: none;
    opacity: 1;
    background: var(--accent-soft);
  }
  .name {
    border: none;
    background: none;
    padding: 0;
    font: inherit;
    font-weight: 600;
    text-align: left;
    color: inherit;
    cursor: pointer;
    overflow-wrap: anywhere;
  }
  .purchased .name {
    color: var(--muted);
  }
  .notes {
    font-size: 0.9rem;
    color: var(--muted);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    align-items: center;
  }
  .spacer {
    flex: 1;
  }
</style>
