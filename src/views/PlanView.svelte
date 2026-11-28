<script lang="ts">
  import { app } from '../store.svelte';
  import { href } from '../router.svelte';
  import { eventGifts, formatBirthday, personBucket, sharedBucket } from '../shared/domain';
  import type { EventKind, Gift, Target } from '../shared/types';
  import GiftList from '../components/GiftList.svelte';
  import YearNav from '../components/YearNav.svelte';
  import type { GiftAction } from '../components/types';

  let { personId, event, year }: { personId: string; event: EventKind; year: number } = $props();

  const person = $derived(app.snapshot.people.find((p) => p.id === personId));
  const here = $derived<Target>({ location: 'event', personId, event, year });
  const gifts = $derived(eventGifts(app.snapshot, personId, event, year));
  const future = $derived(personBucket(app.snapshot, personId));
  const shared = $derived(sharedBucket(app.snapshot));

  const eventActions = (): GiftAction[] => [
    { label: '→ Future', title: "Move to this person's future bucket", run: (g) => app.moveGift(g.id, g.version, { location: 'personBucket', personId }) },
    { label: '→ Shared', title: 'Move to the shared ideas bucket', run: (g) => app.moveGift(g.id, g.version, { location: 'sharedBucket' }) },
  ];
  const bucketActions = (_g: Gift): GiftAction[] => [
    { label: 'Move here', primary: true, title: 'Move into this event', run: (g) => app.moveGift(g.id, g.version, here) },
    { label: 'Copy here', title: 'Copy into this event (the original stays in the bucket)', run: (g) => app.copyGift(g.id, here) },
  ];
</script>

{#if !person}
  <p class="muted">{app.loaded ? 'Person not found.' : 'Loading…'}</p>
{:else}
  <header class="page-head">
    <h1>
      <a href={href.person(person.id)}>{person.name}</a>
      <span class="muted">· {event === 'christmas' ? '🎄 Christmas' : `🎂 Birthday · ${formatBirthday(person, year)}`}</span>
    </h1>
    <YearNav {year} hrefFor={(y) => href.plan(personId, event, y)} />
  </header>

  <div class="plan-grid">
    <div class="card main">
      <GiftList
        title={event === 'christmas' ? `Christmas ${year}` : `Birthday ${year}`}
        {gifts}
        target={here}
        actions={eventActions}
        empty="No gifts planned yet. Add one, or pull from the buckets."
      />
    </div>
    <div class="buckets">
      <div class="card">
        <GiftList
          title={`🔮 ${person.name}'s future ideas`}
          gifts={future}
          target={{ location: 'personBucket', personId }}
          actions={bucketActions}
          empty="Empty."
        />
      </div>
      <div class="card">
        <GiftList
          title="🧺 Shared ideas"
          gifts={shared}
          target={{ location: 'sharedBucket' }}
          actions={bucketActions}
          empty="Empty."
        />
      </div>
    </div>
  </div>
{/if}

<style>
  h1 a {
    color: inherit;
    text-decoration: none;
  }
  h1 .muted {
    font-weight: 400;
    font-size: 0.8em;
  }
  .plan-grid {
    display: grid;
    gap: 0.9rem;
  }
  .buckets {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }
  .buckets .card,
  .main {
    margin: 0;
  }
  @media (min-width: 860px) {
    .plan-grid {
      grid-template-columns: 1.3fr 1fr;
      align-items: start;
    }
  }
</style>
