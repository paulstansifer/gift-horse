<script lang="ts">
  import { app } from '../store.svelte';
  import { href } from '../router.svelte';
  import { birthdayIn, eventGifts, formatBirthday } from '../shared/domain';
  import YearNav from '../components/YearNav.svelte';
  import MiniGiftList from '../components/MiniGiftList.svelte';
  import StateSummary from '../components/StateSummary.svelte';

  let { year }: { year: number } = $props();

  const today = new Date();
  const todayKey = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();

  const rows = $derived(
    app.snapshot.people
      .filter((p) => !p.archived)
      .map((p) => {
        const { month, day } = birthdayIn(p, year);
        return { p, key: year * 10000 + month * 100 + day, gifts: eventGifts(app.snapshot, p.id, 'birthday', year) };
      })
      .sort((a, b) => a.key - b.key || a.p.name.localeCompare(b.p.name)),
  );
  const nextKey = $derived(rows.find((r) => r.key >= todayKey)?.key);
</script>

<header class="page-head">
  <h1>🎂 Birthdays</h1>
  <YearNav {year} hrefFor={href.birthdays} />
</header>

{#if rows.length > 0}
  <div class="card summary"><StateSummary gifts={rows.flatMap((r) => r.gifts)} /></div>
{/if}

{#each rows as r (r.p.id)}
  <section class="card" class:past={r.key < todayKey} class:next={r.key === nextKey}>
    <a class="row-link" href={href.plan(r.p.id, 'birthday', year)}>
      <div class="row-head">
        <span class="who">
          {r.p.name}
          <span class="muted small">· {formatBirthday(r.p)}{r.p.nearChristmas ? ' 🎄' : ''}</span>
        </span>
        <span class="go">Plan ›</span>
      </div>
      <MiniGiftList gifts={r.gifts} />
    </a>
  </section>
{:else}
  <p class="muted">No people yet. <a href={href.people()}>Add some people</a>.</p>
{/each}

<style>
  .past {
    opacity: 0.6;
  }
  .next {
    border-color: var(--accent);
  }
</style>
