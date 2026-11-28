<script lang="ts">
  import { app } from '../store.svelte';
  import { href } from '../router.svelte';
  import { formatBirthday, personBucket, personPlan, sharedBucket } from '../shared/domain';
  import type { EventKind, Target } from '../shared/types';
  import GiftList from '../components/GiftList.svelte';

  let { id }: { id: string } = $props();

  const now = new Date();
  const person = $derived(app.snapshot.people.find((p) => p.id === id));
  const plan = $derived(person ? personPlan(app.snapshot, person, now) : { years: [], targets: [] });
  const future = $derived(person ? personBucket(app.snapshot, person.id) : []);
  const shared = $derived(sharedBucket(app.snapshot));

  const eventTarget = (event: EventKind, year: number): Target => ({ location: 'event', personId: id, event, year });
</script>

{#if !person}
  <p class="muted">{app.loaded ? 'Person not found.' : 'Loading…'}</p>
{:else}
  <header class="page-head">
    <h1>{person.name}</h1>
    <a class="btn small ghost" href={href.people()}>Edit people</a>
  </header>
  <p class="muted info">
    🎂 {formatBirthday(person)}{person.nearChristmas ? ' · 🎄 near Christmas' : ''}{person.archived ? ' · archived' : ''}
  </p>

  <div class="person-grid">
    <div class="buckets">
      <div class="card">
        <GiftList
          title={`${person.name}'s future ideas`}
          gifts={future}
          target={{ location: 'personBucket', personId: person.id }}
          empty="Nothing here yet."
        />
      </div>
      <div class="card">
        <GiftList
          title="Shared ideas"
          gifts={shared}
          target={{ location: 'sharedBucket' }}
          empty="Nothing here yet."
        />
      </div>
    </div>

    <div class="years">
      {#each plan.years as y (y.year)}
        <h2 class="divider"><span>{y.year}</span></h2>
        {#each y.events as ev (ev.event)}
          <div class="card">
            <GiftList
              title={ev.event === 'christmas' ? 'Christmas' : `🎂 Birthday · ${formatBirthday(person, y.year)}`}
              gifts={ev.gifts}
              target={eventTarget(ev.event, y.year)}
              empty="No gifts yet."
            />
          </div>
        {/each}
      {/each}
    </div>
  </div>
{/if}

<style>
  .info {
    margin: 0 0 0.9rem;
  }
  .person-grid {
    display: grid;
    gap: 0.9rem;
  }
  .buckets {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }
  .buckets .card {
    margin: 0;
  }
  .divider {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin: 1.1rem 0 0.7rem;
    font-size: 1rem;
    font-weight: 700;
    color: var(--muted);
  }
  .divider:first-child {
    margin-top: 0;
  }
  .divider::before,
  .divider::after {
    content: '';
    flex: 1;
    border-top: 1px solid var(--line);
  }
  /* Wide screens: years on the left, buckets as a side column. Narrow: buckets are sections on top. */
  @media (min-width: 860px) {
    .person-grid {
      grid-template-columns: 1.3fr 1fr;
      align-items: start;
    }
    .years {
      grid-column: 1;
      grid-row: 1;
    }
    .buckets {
      grid-column: 2;
      grid-row: 1;
    }
  }
</style>
