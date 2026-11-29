<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from './store.svelte';
  import { href, router } from './router.svelte';
  import { defaultChristmasYear } from './shared/domain';
  import ChristmasView from './views/ChristmasView.svelte';
  import BirthdaysView from './views/BirthdaysView.svelte';
  import PersonView from './views/PersonView.svelte';
  import IdeasView from './views/IdeasView.svelte';
  import PeopleView from './views/PeopleView.svelte';
  import SettingsView from './views/SettingsView.svelte';
  import Icon from './components/Icon.svelte';

  const route = $derived(router.route);
  const year = defaultChristmasYear();

  onMount(() => {
    app.connect();
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !app.hasLiveSync) void app.refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    addEventListener('focus', onVisible);
    return () => {
      app.stopListening();
      document.removeEventListener('visibilitychange', onVisible);
      removeEventListener('focus', onVisible);
    };
  });

  const tab = $derived(
    route.name === 'person' ? 'people' : route.name,
  );
</script>

<div class="topbar">
  <a class="brand" href="#/"><img class="brand-logo" src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" />Gift Horse{#if app.isMock}<span class="mock">mock</span>{/if}</a>
  <span class="sync" aria-live="polite">
    {#if app.pending > 0}Saving…{:else if app.loading}Syncing…{/if}
  </span>
  <button class="btn small ghost" title="Refresh" aria-label="Refresh" onclick={() => app.refresh()} disabled={app.loading || app.pending > 0}><Icon name="refresh" /></button>
  <a class="btn small ghost" href={href.settings()} title="Settings" aria-label="Settings"><Icon name="settings" /></a>
</div>

<main>
  {#if route.name === 'join'}
    <SettingsView joinCode={route.code} />
  {:else if !app.configured || route.name === 'settings'}
    <SettingsView />
  {:else if !app.loaded}
    <p class="muted loading">Loading…</p>
  {:else if route.name === 'christmas'}
    <ChristmasView year={route.year} />
  {:else if route.name === 'birthdays'}
    <BirthdaysView year={route.year} />
  {:else if route.name === 'person'}
    {#key route.id}<PersonView id={route.id} />{/key}
  {:else if route.name === 'ideas'}
    <IdeasView />
  {:else if route.name === 'people'}
    <PeopleView />
  {/if}
</main>

{#if app.toast}
  <div class="toast {app.toast.kind}" role="status">
    <span>{app.toast.message}</span>
    <button class="btn small ghost" aria-label="Dismiss" onclick={() => (app.toast = null)}><Icon name="close" /></button>
  </div>
{/if}

<nav class="tabs">
  <a href={href.christmas(year)} class:on={tab === 'christmas'}><span><Icon name="park" /></span>Christmas</a>
  <a href={href.birthdays(year)} class:on={tab === 'birthdays'}><span><Icon name="cake" /></span>Birthdays</a>
  <a href={href.ideas()} class:on={tab === 'ideas'}><span><Icon name="shopping_basket" /></span>Ideas</a>
  <a href={href.people()} class:on={tab === 'people'}><span><Icon name="group" /></span>People</a>
</nav>
