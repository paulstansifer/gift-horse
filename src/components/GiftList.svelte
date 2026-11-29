<script lang="ts">
  import type { Gift, Target } from '../shared/types';
  import { app } from '../store.svelte';
  import GiftCard from './GiftCard.svelte';
  import DeletedPanel from './DeletedPanel.svelte';
  import MovedPanel from './MovedPanel.svelte';
  import { compareGifts, targetKey } from '../shared/domain';
  import { drag, dropZone } from '../dnd.svelte';
  import GiftEditor from './GiftEditor.svelte';
  import Icon, { type IconName } from './Icon.svelte';

  let {
    title,
    titleIcon,
    titleHref,
    titleNote = '',
    titleNoteIcon,
    subtitle = '',
    gifts,
    target = null,
    empty = 'Nothing here yet.',
  }: {
    title?: string;
    titleIcon?: IconName;
    titleHref?: string;
    titleNote?: string;
    titleNoteIcon?: IconName;
    subtitle?: string;
    gifts: Gift[];
    /** Where newly added gifts go; null hides the Add button. */
    target?: Target | null;
    empty?: string;
  } = $props();

  let adding = $state(false);

  const key = $derived(target ? targetKey(target) : null);
  /** The pointer is over this list during a drag (and the drop would change something). */
  const over = $derived(key !== null && drag.overKey === key);

  /** Gifts plus panels for gifts recently deleted from / dragged out of this list, in their original order. */
  const entries = $derived.by(() => {
    const tombs = target ? app.tombstonesFor(target) : [];
    const all = [
      ...gifts.map((g) => ({ gift: g, kind: 'gift' as const })),
      ...tombs.map((t) => ({ gift: t.gift, kind: t.kind })),
    ];
    return tombs.length > 0 ? all.sort((a, b) => compareGifts(a.gift, b.gift)) : all;
  });
</script>

<section class="gift-list" use:dropZone={target}>
  {#if title}
    <div class="head">
      <h2>
        {#if titleIcon}<Icon name={titleIcon} /> {/if}{#if titleHref}<a class="title-link" href={titleHref}>{title}</a>{:else}{title}{/if}{#if titleNote}<span class="muted note">{titleNote}{#if titleNoteIcon} <Icon name={titleNoteIcon} />{/if}</span>{/if}
      </h2>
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
    <p class="muted empty" class:over>{empty}</p>
  {:else}
    <ul>
      {#each entries as e (`${e.kind}:${e.gift.id}`)}
        {#if over && e.kind === 'gift' && drag.before === e.gift.id}<li class="drop-line" aria-hidden="true"></li>{/if}
        {#if e.kind === 'deleted'}
          <DeletedPanel gift={e.gift} />
        {:else if e.kind === 'moved'}
          <MovedPanel gift={e.gift} />
        {:else}
          <GiftCard gift={e.gift} draggable={target !== null} />
        {/if}
      {/each}
      {#if over && drag.before === null}<li class="drop-line" aria-hidden="true"></li>{/if}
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
  .title-link {
    color: inherit;
    text-decoration: none;
  }
  .title-link:hover {
    color: var(--accent);
    text-decoration: underline;
  }
  .note {
    font-size: 0.85rem;
    font-weight: 400;
    margin-left: 0.35rem;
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
  .empty.over {
    outline: 2px dashed var(--accent);
    outline-offset: 4px;
    border-radius: 4px;
  }
  /* Zero-height insertion marker; the negative margins cancel the extra flex gap it would add. */
  .drop-line {
    list-style: none;
    position: relative;
    height: 0;
    margin: -0.25rem 0;
  }
  .drop-line::before {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: -1.5px;
    height: 3px;
    border-radius: 2px;
    background: var(--accent);
  }
</style>
