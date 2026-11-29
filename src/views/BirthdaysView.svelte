<script lang="ts">
  import { app } from '../store.svelte';
  import { href } from '../router.svelte';
  import { birthdayRows, eventGifts, personBucket, sharedBucket } from '../shared/domain';
  import YearNav from '../components/YearNav.svelte';
  import GiftList from '../components/GiftList.svelte';
  import StateSummary from '../components/StateSummary.svelte';
  import Icon from '../components/Icon.svelte';

  let { year }: { year: number } = $props();

  const today = new Date();
  const todayKey = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();

  const rows = $derived(
    birthdayRows(app.snapshot.people, year).map((r) => ({
      ...r,
      gifts: eventGifts(app.snapshot, r.person.id, 'birthday', r.year),
      ideas: personBucket(app.snapshot, r.person.id),
    })),
  );
  const regularRows = $derived(rows.filter((r) => !r.person.nearChristmas));
  const nearChristmasRows = $derived(rows.filter((r) => r.person.nearChristmas));
  const nextKey = $derived(
    rows.reduce<number | undefined>(
      (best, r) => (r.key >= todayKey && (best === undefined || r.key < best) ? r.key : best),
      undefined,
    ),
  );
  const shared = $derived(sharedBucket(app.snapshot));
</script>

{#snippet personRow(r: (typeof rows)[number])}
  <div class="person-row">
    <div class="card" class:past={r.key < todayKey} class:next={r.key === nextKey}>
      <GiftList
        title={r.person.name}
        titleHref={href.person(r.person.id)}
        titleNote={`· ${r.dateLabel}`}
        titleNoteIcon={r.person.nearChristmas ? 'park' : undefined}
        gifts={r.gifts}
        target={{ location: 'event', personId: r.person.id, event: 'birthday', year: r.year }}
        empty="No gifts yet."
      />
    </div>
    <div class="card">
      <GiftList
        title={`Ideas for ${r.person.name}`}
        gifts={r.ideas}
        target={{ location: 'personBucket', personId: r.person.id }}
        empty="Nothing here yet."
      />
    </div>
  </div>
{/snippet}

<header class="page-head">
  <h1><Icon name="cake" /> Birthdays</h1>
  <YearNav {year} hrefFor={href.birthdays} />
</header>

{#if rows.length > 0}
  <div class="card summary"><StateSummary gifts={rows.flatMap((r) => r.gifts)} /></div>
{/if}

{#if rows.length === 0}
  <p class="muted">No people yet. <a href={href.people()}>Add some people</a>.</p>
{:else}
  {#each regularRows as r (r.person.id)}
    {@render personRow(r)}
  {/each}

  {#if nearChristmasRows.length > 0}
    <h2 class="divider"><span><Icon name="park" /> Near Christmas</span></h2>
    {#each nearChristmasRows as r (r.person.id)}
      {@render personRow(r)}
    {/each}
  {/if}
{/if}

<div class="card">
  <GiftList
    title="General ideas"
    gifts={shared}
    target={{ location: 'sharedBucket' }}
    empty="Nothing here yet."
  />
</div>

<style>
  .past {
    opacity: 0.6;
  }
  .next {
    border-color: var(--accent);
  }
</style>
