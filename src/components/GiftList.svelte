<script lang="ts">
  import type { Gift, Target } from '../shared/types';
  import { app } from '../store.svelte';
  import GiftCard from './GiftCard.svelte';
  import DeletedPanel from './DeletedPanel.svelte';
  import { compareGifts } from '../shared/domain';
  import GiftEditor from './GiftEditor.svelte';
  import type { GiftAction } from './types';

  let {
    title,
    subtitle = '',
    gifts,
    target = null,
    actions = () => [],
    empty = 'Nothing here yet.',
  }: {
    title?: string;
    subtitle?: string;
    gifts: Gift[];
    /** Where newly added gifts go; null hides the Add button. */
    target?: Target | null;
    actions?: (g: Gift) => GiftAction[];
    empty?: string;
  } = $props();

  let adding = $state(false);

  /** Gifts plus undo panels for recently deleted ones, in their original order. */
  const entries = $derived.by(() => {
    const deleted = target ? app.deletedFor(target) : [];
    const all = [
      ...gifts.map((g) => ({ gift: g, deleted: false })),
      ...deleted.map((t) => ({ gift: t.gift, deleted: true })),
    ];
    return deleted.length > 0 ? all.sort((a, b) => compareGifts(a.gift, b.gift)) : all;
  });
</script>

<section class="gift-list">
  {#if title}
    <div class="head">
      <h2>{title}</h2>
      {#if target && !adding}
        <button class="btn small primary" onclick={() => (adding = true)}>+ Add</button>
      {/if}
    </div>
  {/if}
  {#if subtitle}<p class="muted sub">{subtitle}</p>{/if}
  {#if adding && target}
    <div class="adder">
      <GiftEditor
        saveLabel="Add"
        onsave={(f) => {
          app.createGift({ ...f, state: 'idea' }, target);
          adding = false;
        }}
        oncancel={() => (adding = false)}
      />
    </div>
  {/if}
  {#if entries.length === 0}
    <p class="muted empty">{empty}</p>
  {:else}
    <ul>
      {#each entries as e (e.gift.id)}
        {#if e.deleted}
          <DeletedPanel gift={e.gift} />
        {:else}
          <GiftCard gift={e.gift} actions={actions(e.gift)} />
        {/if}
      {/each}
    </ul>
  {/if}
</section>

<style>
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  h2 {
    font-size: 1.05rem;
    margin: 0;
  }
  .sub {
    margin: 0.2rem 0 0;
    font-size: 0.85rem;
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0;
    margin: 0.6rem 0 0;
  }
  .adder {
    margin-top: 0.6rem;
    padding: 0.6rem;
    border: 1px dashed var(--line);
    border-radius: 10px;
  }
  .empty {
    margin: 0.6rem 0 0;
    font-size: 0.9rem;
  }
</style>
