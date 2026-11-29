<script lang="ts">
  import { app } from '../store.svelte';
  import { href } from '../router.svelte';
  import {
    christmasBirthdayYear,
    eventGifts,
    formatBirthday,
    personBucket,
    sharedBucket,
    sortPeople,
  } from '../shared/domain';
  import YearNav from '../components/YearNav.svelte';
  import GiftList from '../components/GiftList.svelte';
  import StateSummary from '../components/StateSummary.svelte';
  import Icon from '../components/Icon.svelte';

  let { year }: { year: number } = $props();

  const rows = $derived(
    sortPeople(app.snapshot.people.filter((p) => !p.archived)).map((p) => {
      const xmas = eventGifts(app.snapshot, p.id, 'christmas', year);
      const bdayYear = p.nearChristmas ? christmasBirthdayYear(p, year) : null;
      const bday = bdayYear === null ? [] : eventGifts(app.snapshot, p.id, 'birthday', bdayYear);
      const ideas = personBucket(app.snapshot, p.id);
      return { p, xmas, bdayYear, bday, ideas };
    }),
  );
  const all = $derived(rows.flatMap((r) => [...r.xmas, ...r.bday]));
  const shared = $derived(sharedBucket(app.snapshot));
</script>

<header class="page-head">
  <h1><Icon name="park" /> Christmas</h1>
  <YearNav {year} hrefFor={href.christmas} />
</header>

{#if rows.length > 0}
  <div class="card summary"><StateSummary gifts={all} /></div>
{/if}

{#each rows as r (r.p.id)}
  <div class="person-row">
    <div class="card">
      <GiftList
        title={r.p.name}
        titleHref={href.person(r.p.id)}
        gifts={r.xmas}
        target={{ location: 'event', personId: r.p.id, event: 'christmas', year }}
        empty="No gifts yet."
      />
      {#if r.bdayYear !== null}
        <div class="sub-list">
          <GiftList
            titleIcon="cake"
            title={`Birthday · ${formatBirthday(r.p, r.bdayYear)}`}
            gifts={r.bday}
            target={{ location: 'event', personId: r.p.id, event: 'birthday', year: r.bdayYear }}
            empty="No gifts yet."
          />
        </div>
      {/if}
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
  <p class="muted">No people yet. <a href={href.people()}>Add some people</a> to start planning.</p>
{/each}

<div class="card">
  <GiftList
    title="General ideas"
    gifts={shared}
    target={{ location: 'sharedBucket' }}
    empty="Nothing here yet."
  />
</div>
