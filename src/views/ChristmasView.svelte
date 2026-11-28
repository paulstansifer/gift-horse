<script lang="ts">
  import { app } from '../store.svelte';
  import { href } from '../router.svelte';
  import { christmasBirthdayYear, eventGifts, formatBirthday, sortPeople } from '../shared/domain';
  import YearNav from '../components/YearNav.svelte';
  import MiniGiftList from '../components/MiniGiftList.svelte';
  import StateSummary from '../components/StateSummary.svelte';

  let { year }: { year: number } = $props();

  const rows = $derived(
    sortPeople(app.snapshot.people.filter((p) => !p.archived)).map((p) => {
      const xmas = eventGifts(app.snapshot, p.id, 'christmas', year);
      const bdayYear = p.nearChristmas ? christmasBirthdayYear(p, year) : null;
      const bday = bdayYear === null ? [] : eventGifts(app.snapshot, p.id, 'birthday', bdayYear);
      return { p, xmas, bdayYear, bday };
    }),
  );
  const all = $derived(rows.flatMap((r) => [...r.xmas, ...r.bday]));
</script>

<header class="page-head">
  <h1>🎄 Christmas</h1>
  <YearNav {year} hrefFor={href.christmas} />
</header>

{#if rows.length > 0}
  <div class="card summary"><StateSummary gifts={all} /></div>
{/if}

{#each rows as r (r.p.id)}
  <section class="card">
    <a class="row-link" href={href.plan(r.p.id, 'christmas', year)}>
      <div class="row-head">
        <span class="who">{r.p.name}</span>
        <span class="go">Plan ›</span>
      </div>
      <MiniGiftList gifts={r.xmas} />
    </a>
    {#if r.bdayYear !== null}
      <a class="row-link sub" href={href.plan(r.p.id, 'birthday', r.bdayYear)}>
        <div class="row-head">
          <span class="who small">🎂 Birthday · {formatBirthday(r.p, r.bdayYear)}</span>
          <span class="go">Plan ›</span>
        </div>
        <MiniGiftList gifts={r.bday} />
      </a>
    {/if}
  </section>
{:else}
  <p class="muted">No people yet. <a href={href.people()}>Add some people</a> to start planning.</p>
{/each}
