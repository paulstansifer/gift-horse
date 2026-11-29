<script lang="ts">
  import { app } from '../store.svelte';
  import { href } from '../router.svelte';
  import { birthdayIn, eventGifts, formatBirthday, personBucket, sharedBucket } from '../shared/domain';
  import YearNav from '../components/YearNav.svelte';
  import GiftList from '../components/GiftList.svelte';
  import StateSummary from '../components/StateSummary.svelte';

  let { year }: { year: number } = $props();

  const today = new Date();
  const todayKey = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();

  const rows = $derived(
    app.snapshot.people
      .filter((p) => !p.archived)
      .map((p) => {
        const { month, day } = birthdayIn(p, year);
        return {
          p,
          key: year * 10000 + month * 100 + day,
          gifts: eventGifts(app.snapshot, p.id, 'birthday', year),
          ideas: personBucket(app.snapshot, p.id),
        };
      })
      .sort((a, b) => a.key - b.key || a.p.name.localeCompare(b.p.name)),
  );
  const nextKey = $derived(rows.find((r) => r.key >= todayKey)?.key);
  const shared = $derived(sharedBucket(app.snapshot));
</script>

<header class="page-head">
  <h1>🎂 Birthdays</h1>
  <YearNav {year} hrefFor={href.birthdays} />
</header>

{#if rows.length > 0}
  <div class="card summary"><StateSummary gifts={rows.flatMap((r) => r.gifts)} /></div>
{/if}

{#each rows as r (r.p.id)}
  <div class="person-row">
    <div class="card" class:past={r.key < todayKey} class:next={r.key === nextKey}>
      <GiftList
        title={r.p.name}
        titleHref={href.person(r.p.id)}
        titleNote={`· ${formatBirthday(r.p)}${r.p.nearChristmas ? ' 🎄' : ''}`}
        gifts={r.gifts}
        target={{ location: 'event', personId: r.p.id, event: 'birthday', year }}
        empty="No gifts yet."
      />
    </div>
    <div class="card">
      <GiftList
        title={`Ideas for ${r.p.name}`}
        gifts={r.ideas}
        target={{ location: 'personBucket', personId: r.p.id }}
        empty="Nothing here yet."
      />
    </div>
  </div>
{:else}
  <p class="muted">No people yet. <a href={href.people()}>Add some people</a>.</p>
{/each}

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
