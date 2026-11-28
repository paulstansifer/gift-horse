<script lang="ts">
  import { app, makeApi } from '../store.svelte';
  import { IS_MOCK } from '../api';

  // svelte-ignore state_referenced_locally
  let url = $state(app.settings.url);
  // svelte-ignore state_referenced_locally
  let passphrase = $state(app.settings.passphrase);
  let status = $state('');
  let testing = $state(false);

  async function test() {
    testing = true;
    status = 'Testing…';
    try {
      const r = await makeApi({ url, passphrase }).call({ op: 'getAll' });
      status = r.ok
        ? `✅ Connected: ${r.snapshot.people.length} people, ${r.snapshot.gifts.length} gifts.`
        : `❌ ${r.message}`;
    } catch (e) {
      status = `❌ ${e instanceof Error ? e.message : e}`;
    } finally {
      testing = false;
    }
  }

  function save(e: Event) {
    e.preventDefault();
    app.saveSettings({ url: url.trim(), passphrase });
    location.hash = '#/';
  }
</script>

<header class="page-head">
  <h1>⚙️ Settings</h1>
</header>

{#if IS_MOCK}
  <p class="card">Running in <strong>mock mode</strong>: data is stored in this browser only. No settings needed.</p>
{/if}

<form class="card settings" onsubmit={save}>
  <p class="muted small">
    Paste the <em>Web app URL</em> from your Apps Script deployment (ends in <code>/exec</code>) and the passphrase you set
    in its script properties. Both are stored only on this device.
  </p>
  <label>
    Apps Script URL
    <input type="url" bind:value={url} placeholder="https://script.google.com/macros/s/…/exec" required={!IS_MOCK} />
  </label>
  <label>
    Passphrase
    <input type="password" bind:value={passphrase} autocomplete="current-password" required={!IS_MOCK} />
  </label>
  <div class="row">
    <button type="submit" class="btn primary">Save</button>
    <button type="button" class="btn" onclick={test} disabled={testing || (!IS_MOCK && !url)}>Test connection</button>
  </div>
  {#if status}<p>{status}</p>{/if}
</form>

<style>
  .settings {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    font-size: 0.9rem;
  }
  .row {
    display: flex;
    gap: 0.5rem;
  }
  p {
    margin: 0;
  }
</style>
