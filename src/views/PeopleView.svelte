<script lang="ts">
  import { app } from '../store.svelte';
  import { href } from '../router.svelte';
  import { formatBirthday, sortPeople } from '../shared/domain';
  import type { Person } from '../shared/types';
  import PersonForm from '../components/PersonForm.svelte';
  import Icon from '../components/Icon.svelte';

  let adding = $state(false);
  let editingId = $state<string | null>(null);
  let deleting = $state<Person | null>(null);
  let confirmText = $state('');

  const people = $derived(sortPeople(app.snapshot.people));
  const giftCount = (p: Person) => app.snapshot.gifts.filter((g) => g.personId === p.id).length;

  function startDelete(p: Person) {
    deleting = p;
    confirmText = '';
  }
  function doDelete() {
    if (!deleting || confirmText.trim() !== deleting.name) return;
    app.deletePerson(deleting.id, deleting.version);
    deleting = null;
    editingId = null;
  }
</script>

<header class="page-head">
  <h1><Icon name="group" /> People</h1>
  {#if !adding}
    <button class="btn primary" onclick={() => (adding = true)}>+ Add person</button>
  {/if}
</header>

{#if adding}
  <div class="card">
    <PersonForm
      onsave={(f) => {
        app.createPerson(f);
        adding = false;
      }}
      oncancel={() => (adding = false)}
    />
  </div>
{/if}

{#each people as p (p.id)}
  <section class="card" class:archived={p.archived}>
    {#if editingId === p.id}
      <PersonForm
        person={p}
        onsave={(f) => {
          app.updatePerson(p.id, p.version, f);
          editingId = null;
        }}
        oncancel={() => (editingId = null)}
      />
      {#if deleting?.id === p.id}
        <div class="danger">
          <p>
            This permanently deletes <strong>{p.name}</strong> and all {giftCount(p)} of their gifts (including their future
            ideas). Type <strong>{p.name}</strong> to confirm.
          </p>
          <input type="text" bind:value={confirmText} placeholder={p.name} aria-label="Type name to confirm" />
          <div class="row">
            <button class="btn danger-btn" disabled={confirmText.trim() !== p.name} onclick={doDelete}>Delete forever</button>
            <button class="btn" onclick={() => (deleting = null)}>Cancel</button>
          </div>
        </div>
      {:else}
        <button class="btn small ghost delete" onclick={() => startDelete(p)}><Icon name="delete" /> Delete person…</button>
      {/if}
    {:else}
      <div class="row-head">
        <a class="who" href={href.person(p.id)}>{p.name}</a>
        <button class="btn small ghost" onclick={() => (editingId = p.id)}><Icon name="edit" /> Edit</button>
      </div>
      <div class="muted small">
        <Icon name="cake" /> {formatBirthday(p)}{#if p.nearChristmas} · <Icon name="park" /> near Christmas{/if}{p.archived ? ' · archived' : ''}
      </div>
    {/if}
  </section>
{:else}
  {#if !adding}<p class="muted">No people yet.</p>{/if}
{/each}

<style>
  .archived {
    opacity: 0.6;
  }
  .who {
    color: inherit;
    font-weight: 600;
    text-decoration: none;
  }
  .delete {
    margin-top: 0.8rem;
  }
  .danger {
    margin-top: 0.8rem;
    padding: 0.7rem;
    border: 1px solid var(--danger);
    border-radius: 10px;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .danger p {
    margin: 0;
  }
  .row {
    display: flex;
    gap: 0.5rem;
  }
</style>
