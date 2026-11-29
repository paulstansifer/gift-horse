<script lang="ts">
  import { STATE_LABEL, type DuplicateInfo } from '../shared/domain';
  import { href } from '../router.svelte';
  import StateIcon from './StateIcon.svelte';
  import Icon from './Icon.svelte';

  let { items }: { items: DuplicateInfo[] } = $props();

  let hovered = $state(false);
  let pinned = $state(false);
  let root: HTMLElement | undefined = $state();

  const open = $derived(hovered || pinned);
  const same = $derived(items.some((i) => i.sameRecipient));
  const description = $derived(
    `${items.length} other cop${items.length === 1 ? 'y' : 'ies'} of this gift${same ? ', including one for the same person' : ''}`,
  );

  const link = (i: DuplicateInfo) => (i.gift.location === 'sharedBucket' ? href.ideas() : href.person(i.gift.personId));
</script>

<svelte:window
  onclick={(e) => {
    if (pinned && root && !root.contains(e.target as Node)) pinned = false;
  }}
  onkeydown={(e) => {
    if (e.key === 'Escape') {
      pinned = false;
      hovered = false;
    }
  }}
/>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<span
  class="dup"
  bind:this={root}
  onpointerenter={(e) => {
    if (e.pointerType === 'mouse') hovered = true;
  }}
  onpointerleave={() => (hovered = false)}
>
  <button
    class="badge"
    class:same
    type="button"
    aria-expanded={open}
    aria-label={description}
    title={description}
    onclick={() => (pinned = !pinned)}
  ><Icon name="filter_none" /> {items.length}</button>
  {#if open}
    <div class="pop" role="group" aria-label="Other locations">
      <div class="pop-title">Also in:</div>
      <ul>
        {#each items as i (i.gift.id)}
          <li class:same={i.sameRecipient}>
            <span class="st" title={STATE_LABEL[i.gift.state]}><StateIcon state={i.gift.state} /></span>
            <a href={link(i)} onclick={() => (pinned = false)}>{i.label}</a>
            {#if i.sameRecipient}<span class="chip">same person</span>{/if}
          </li>
        {/each}
      </ul>
    </div>
  {/if}
</span>

<style>
  .dup {
    display: inline-flex;
    flex-shrink: 0;
  }
  .badge {
    font: inherit;
    font-size: 0.75rem;
    line-height: 1.3;
    padding: 0.05rem 0.45rem;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: transparent;
    color: var(--muted);
    cursor: pointer;
  }
  .badge.same {
    background: var(--accent);
    border-color: var(--accent);
    color: white;
    font-weight: 700;
    box-shadow: 0 0 0 2px var(--accent-soft);
  }
  /* Positioned against the card's title row (.top), so it spans the card and never clips. */
  .pop {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(100% - 2px);
    z-index: 5;
    padding: 0.5rem 0.7rem;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--card);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.18);
    font-size: 0.88rem;
  }
  .pop-title {
    color: var(--muted);
    font-size: 0.78rem;
    margin-bottom: 0.2rem;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    flex-wrap: wrap;
  }
  li.same a {
    font-weight: 700;
  }
  .st {
    width: 1.3em;
  }
  a {
    color: var(--text);
    overflow-wrap: anywhere;
  }
  .chip {
    font-size: 0.7rem;
    padding: 0 0.4rem;
    border-radius: 999px;
    background: var(--accent);
    color: white;
  }
</style>
