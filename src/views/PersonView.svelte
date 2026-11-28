<script lang="ts">
  import { app } from '../store.svelte';
  import { href } from '../router.svelte';
  import {
    birthdayIn,
    defaultChristmasYear,
    formatBirthday,
    personBucket,
    personTimeline,
  } from '../shared/domain';
  import type { Gift } from '../shared/types';
  import GiftList from '../components/GiftList.svelte';
  import type { GiftAction } from '../components/types';

  let { id }: { id: string } = $props();
  const person = $derived(app.snapshot.people.find((p) => p.id === id));
  const bucket = $derived(person ? personBucket(app.snapshot, person.id) : []);
  const timeline = $derived(person ? personTimeline(app.snapshot, person.id) : []);

  const xmasYear = defaultChristmasYear();
  /** Year of this person's next birthday (today counts). */
  const nextBdayYear = $derived.by(() => {
    if (!person) return xmasYear;
    const now = new Date();
    const y = now.getFullYear();
    const { month, day } = birthdayIn(person, y);
    const passed = month < now.getMonth() + 1 || (month === now.getMonth() + 1 && day < now.getDate());
    return passed ? y + 1 : y;
  });

  const toBuckets = (g: Gift): GiftAction[] => [
    { label: '→ Future', title: "Move to this person's future bucket", run: (x) => app.moveGift(x.id, x.version, { location: 'personBucket', personId: id }) },
    { label: '→ Shared', title: 'Move to the shared ideas bucket', run: (x) => app.moveGift(x.id, x.version, { location: 'sharedBucket' }) },
  ];
  const bucketActions = (): GiftAction[] => [
    { label: '→ Shared', title: 'Move to the shared ideas bucket', run: (x) => app.moveGift(x.id, x.version, { location: 'sharedBucket' }) },
  ];
</script>

{#if !person}
  <p class="muted">{app.loaded ? 'Person not found.' : 'Loading…'}</p>
{:else}
  <header class="page-head">
    <h1>{person.name}</h1>
    <a class="btn small ghost" href={href.people()}>Edit people</a>
  </header>
  <p class="muted">
    🎂 {formatBirthday(person)}{person.nearChristmas ? ' · 🎄 near Christmas' : ''}{person.archived ? ' · archived' : ''}
  </p>
  <div class="quick">
    <a class="btn" href={href.plan(person.id, 'christmas', xmasYear)}>🎄 Plan Christmas {xmasYear}</a>
    <a class="btn" href={href.plan(person.id, 'birthday', nextBdayYear)}>🎂 Plan birthday {nextBdayYear}</a>
  </div>

  <div class="card">
    <GiftList
      title="🔮 Future ideas"
      subtitle={`Ideas for ${person.name}, not tied to an event yet.`}
      gifts={bucket}
      target={{ location: 'personBucket', personId: person.id }}
      actions={bucketActions}
      empty="No future ideas yet."
    />
  </div>

  <h2 class="section">History</h2>
  {#each timeline as grp (`${grp.year}-${grp.event}`)}
    <div class="card">
      <GiftList
        title={grp.event === 'christmas' ? `🎄 Christmas ${grp.year}` : `🎂 Birthday ${formatBirthday(person, grp.year)}`}
        gifts={grp.gifts}
        actions={toBuckets}
      />
      <a class="small" href={href.plan(person.id, grp.event, grp.year)}>Open plan ›</a>
    </div>
  {:else}
    <p class="muted">No event gifts yet.</p>
  {/each}
{/if}

<style>
  .quick {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }
  .section {
    font-size: 1.1rem;
    margin: 1.4rem 0 0.6rem;
  }
</style>
