<script lang="ts">
  import type { Gift } from '../shared/types';
  import { allowedStates, duplicatesOf, STATE_ICON, STATE_LABEL } from '../shared/domain';
  import { app } from '../store.svelte';
  import Linkify from './Linkify.svelte';
  import DuplicateBadge from './DuplicateBadge.svelte';
  import type { GiftAction } from './types';

  let { gift, actions = [] }: { gift: Gift; actions?: GiftAction[] } = $props();

  let editing = $state<null | 'name' | 'notes'>(null);
  let nameVal = $state('');
  let notesVal = $state('');
  let box: HTMLElement | undefined = $state();

  const states = $derived(allowedStates(gift));
  const rowActions = $derived(actions.filter((a) => !a.hover));
  const hoverActions = $derived(actions.filter((a) => a.hover));
  const others = $derived(duplicatesOf(app.snapshot, gift));

  function focusWhen(node: HTMLElement, active: boolean) {
    if (active) node.focus();
  }

  function start(focus: 'name' | 'notes') {
    nameVal = gift.name;
    notesVal = gift.notes;
    editing = focus;
  }

  function commit() {
    if (editing === null) return;
    const fields: { name?: string; notes?: string } = {};
    const name = nameVal.trim();
    if (name !== '' && name !== gift.name) fields.name = name;
    if (notesVal !== gift.notes) fields.notes = notesVal;
    editing = null;
    if (Object.keys(fields).length > 0) app.updateGift(gift.id, gift.version, fields);
  }

  function cancel() {
    editing = null;
  }

  /** Commit when focus leaves the card (not when it moves between the card's own fields/buttons). */
  function onfocusout(e: FocusEvent) {
    if (box && e.relatedTarget instanceof Node && box.contains(e.relatedTarget)) return;
    // Swapping the focused button for an input also fires focusout (relatedTarget null). Wait for the
    // DOM update and only commit if focus really ended up outside the card.
    setTimeout(() => {
      if (box && box.contains(document.activeElement)) return;
      commit();
    }, 0);
  }

  function nameKey(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') cancel();
  }
  function notesKey(e: KeyboardEvent) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') cancel();
  }
  function notesClick(e: MouseEvent) {
    if ((e.target as HTMLElement).closest('a')) return; // let links work
    start('notes');
  }

  function remove() {
    app.deleteGift(gift.id, gift.version);
  }
</script>

<li class="gift" class:purchased={gift.state === 'purchased'} bind:this={box} {onfocusout}>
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
    {#if editing}
      <input
        class="name-input"
        type="text"
        aria-label="Gift name"
        bind:value={nameVal}
        use:focusWhen={editing === 'name'}
        onkeydown={nameKey}
      />
    {:else}
      <button class="name" title="Click to edit" onclick={() => start('name')}>{gift.name}</button>
      {#if others.length > 0}<DuplicateBadge items={others} />{/if}
      <div class="hover-actions">
        {#each hoverActions as a (a.label)}
          <button class="btn small" title={a.title} onclick={() => a.run(gift)}>{a.label}</button>
        {/each}
        <button class="btn small icon" title="Delete" aria-label="Delete" onclick={remove}>
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4h11M6 4V2.5h4V4M3.8 4l.7 9.5h7l.7-9.5M6.7 7v4M9.3 7v4" /></svg>
        </button>
      </div>
    {/if}
  </div>

  {#if editing}
    <textarea
      class="notes-input"
      rows="3"
      placeholder="Notes, links…"
      aria-label="Notes"
      bind:value={notesVal}
      use:focusWhen={editing === 'notes'}
      onkeydown={notesKey}
    ></textarea>
    <div class="row">
      <button class="btn small primary" onmousedown={(e) => e.preventDefault()} onclick={commit}>Done</button>
      <button class="btn small" onmousedown={(e) => e.preventDefault()} onclick={cancel}>Cancel</button>
    </div>
  {:else}
    {#if gift.notes}
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="notes" title="Click to edit" onclick={notesClick}><Linkify text={gift.notes} /></div>
    {:else}
      <button class="notes-empty" title="Add notes" aria-label="Add notes" onclick={() => start('notes')}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h7" /></svg>
      </button>
    {/if}
    <div class="actions">
      {#each rowActions as a (a.label)}
        <button class="btn small" class:primary={a.primary} title={a.title} onclick={() => a.run(gift)}>{a.label}</button>
      {/each}
    </div>
  {/if}
</li>

<style>
  .gift {
    list-style: none;
    padding: 0.4rem 0.2rem 0.7rem;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .top {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .gift:not(:last-child)::after {
    content: '';
    width: 33%;
    border-bottom: 1px solid var(--line);
    align-self: center;
    margin-top: 0.45rem;
  }
  .hover-actions {
    position: absolute;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
    display: none;
    gap: 0.3rem;
    padding-left: 0.4rem;
    background: var(--card);
    box-shadow: -0.5rem 0 0.5rem var(--card);
  }
  .gift:hover .hover-actions,
  .gift:focus-within .hover-actions {
    display: flex;
  }
  @media (hover: none) {
    .hover-actions {
      display: flex;
    }
  }
  .icon {
    padding: 0.25rem 0.4rem;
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
    cursor: text;
    overflow-wrap: anywhere;
  }
  .purchased .name {
    color: var(--muted);
  }
  .name-input {
    flex: 1;
    min-width: 0;
    font-weight: 600;
  }
  .notes {
    font-size: 0.9rem;
    color: var(--muted);
    cursor: text;
  }
  .notes-empty {
    align-self: flex-start;
    border: none;
    background: none;
    padding: 0 0.2rem;
    font-size: 0.95rem;
    cursor: pointer;
    color: var(--muted);
    opacity: 0.6;
    line-height: 0;
  }
  .notes-empty:hover {
    opacity: 1;
  }
  .row {
    display: flex;
    gap: 0.5rem;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    align-items: center;
  }
</style>
