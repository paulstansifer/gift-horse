<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from './store.svelte';
  import { href, router } from './router.svelte';
  import { IS_MOCK } from './api';
  import { defaultChristmasYear } from './shared/domain';
  import ChristmasView from './views/ChristmasView.svelte';
  import BirthdaysView from './views/BirthdaysView.svelte';
  import PersonView from './views/PersonView.svelte';
  import PlanView from './views/PlanView.svelte';
  import IdeasView from './views/IdeasView.svelte';
  import PeopleView from './views/PeopleView.svelte';
  import SettingsView from './views/SettingsView.svelte';

  const route = $derived(router.route);
  const year = defaultChristmasYear();

  onMount(() => {
    void app.refresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void app.refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    addEventListener('focus', onVisible);
    const timer = setInterval(onVisible, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      removeEventListener('focus', onVisible);
      clearInterval(timer);
    };
  });

  const tab = $derived(
    route.name === 'plan' ? (route.event === 'christmas' ? 'christmas' : 'birthdays') : route.name === 'person' ? 'people' : route.name,
  );
</script>

<div class="topbar">
  <a class="brand" href="#/">🐴 Gift Horse{#if IS_MOCK}<span class="mock">mock</span>{/if}</a>
  <span class="sync" aria-live="polite">
    {#if app.pending > 0}Saving…{:else if app.loading}Syncing…{/if}
  </span>
  <button class="btn small ghost" title="Refresh" aria-label="Refresh" onclick={() => app.refresh()} disabled={app.loading || app.pending > 0}>↻</button>
  <a class="btn small ghost" href={href.settings()} title="Settings" aria-label="Settings">⚙️</a>
</div>

<main>
  {#if !app.configured || route.name === 'settings'}
    <SettingsView />
  {:else if !app.loaded}
    <p class="muted loading">Loading…</p>
  {:else if route.name === 'christmas'}
    <ChristmasView year={route.year} />
  {:else if route.name === 'birthdays'}
    <BirthdaysView year={route.year} />
  {:else if route.name === 'person'}
    {#key route.id}<PersonView id={route.id} />{/key}
  {:else if route.name === 'plan'}
    {#key `${route.personId}/${route.event}/${route.year}`}
      <PlanView personId={route.personId} event={route.event} year={route.year} />
    {/key}
  {:else if route.name === 'ideas'}
    <IdeasView />
  {:else if route.name === 'people'}
    <PeopleView />
  {/if}
</main>

{#if app.toast}
  <div class="toast {app.toast.kind}" role="status">
    <span>{app.toast.message}</span>
    <button class="btn small ghost" aria-label="Dismiss" onclick={() => (app.toast = null)}>✕</button>
  </div>
{/if}

<nav class="tabs">
  <a href={href.christmas(year)} class:on={tab === 'christmas'}><span>🎄</span>Christmas</a>
  <a href={href.birthdays(year)} class:on={tab === 'birthdays'}><span>🎂</span>Birthdays</a>
  <a href={href.ideas()} class:on={tab === 'ideas'}><span>🧺</span>Ideas</a>
  <a href={href.people()} class:on={tab === 'people'}><span>👪</span>People</a>
</nav>
