<script lang="ts">
  import { app, makeApi } from '../store.svelte';
  import { IS_MOCK } from '../api';
  import Icon from '../components/Icon.svelte';

  // svelte-ignore state_referenced_locally
  let url = $state(app.settings.url);
  // svelte-ignore state_referenced_locally
  let passphrase = $state(app.settings.passphrase);
  let status = $state('');
  let testing = $state(false);
  let copying = $state(false);
  let copyStatus = $state('');

  const codeGsUrl = `${import.meta.env.BASE_URL}Code.gs`;
  const repoUrl = 'https://github.com/paulstansifer/gift-horse';

  async function copyCode() {
    copying = true;
    copyStatus = '';
    try {
      const res = await fetch(codeGsUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await navigator.clipboard.writeText(await res.text());
      copyStatus = '✅ Copied!';
    } catch (e) {
      copyStatus = `❌ ${e instanceof Error ? e.message : e}`;
    } finally {
      copying = false;
    }
  }

  async function test() {
    testing = true;
    status = 'Testing…';
    try {
      const r = await makeApi({ url, passphrase, mock: false }).call({ op: 'getAll' });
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
    app.saveSettings({ url: url.trim(), passphrase, mock: false });
    location.hash = '#/';
  }

  function toggleMock(e: Event) {
    app.setMock((e.currentTarget as HTMLInputElement).checked);
  }
</script>

<header class="page-head">
  <h1><Icon name="settings" /> Settings</h1>
</header>

{#if IS_MOCK}
  <div class="card mock-card">
    <p>Running in <strong>mock mode</strong>: data is stored in this browser only. No settings needed.</p>
    <div class="row">
      <button type="button" class="btn small" onclick={() => app.resetMock()}>Reset sample data</button>
    </div>
  </div>
{:else}
  <div class="card mock-card">
    <div class="row-head">
      <label class="switch-row" for="mock-toggle">
        <span>
          <strong>Mock mode</strong>
          <span class="muted small block">
            Try Gift Horse with local sample data before setting up a Google Sheet. Changes stay in this browser and
            are never synced to a real sheet.
          </span>
        </span>
        <input
          id="mock-toggle"
          class="switch"
          type="checkbox"
          role="switch"
          checked={app.settings.mock}
          onchange={toggleMock}
        />
      </label>
    </div>
    {#if app.settings.mock}
      <div class="row">
        <a class="btn small" href="#/">Open demo →</a>
        <button type="button" class="btn small" onclick={() => app.resetMock()}>Reset sample data</button>
      </div>
    {/if}
  </div>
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

<details class="card setup" open={!app.configured}>
  <summary>Setup instructions</summary>
  <div class="setup-body">
    <p class="muted small">
      Your data lives in a Google Sheet you own, with a small Google Apps Script attached to it acting as the API.
    </p>

    <h2>1. Create the backend (about 5 minutes)</h2>
    <ol>
      <li>
        Create a new Google Sheet (e.g. "Gift Horse data"). You can share it with your partner if you like, though it's
        not required for the app to work.
      </li>
      <li>
        In the sheet, open <strong>Extensions → Apps Script</strong>. Delete the contents of <code>Code.gs</code>, paste
        in the backend script, and save.
        <div class="row actions">
          <button type="button" class="btn small" onclick={copyCode} disabled={copying}><Icon name="content_copy" /> Copy Code.gs</button>
          <a class="btn small" href={codeGsUrl} download="Code.gs"><Icon name="download" /> Download Code.gs</a>
          {#if copyStatus}<span class="small muted">{copyStatus}</span>{/if}
        </div>
      </li>
      <li>
        Open <strong>Project Settings (⚙️) → Script properties → Add script property</strong>: name
        <code>PASSPHRASE</code>, value: a long passphrase you'll type once on each device.
      </li>
      <li>
        Open <strong>Deploy → New deployment</strong> and choose type <strong>Web app</strong>:
        <ul>
          <li><em>Execute as:</em> <strong>Me</strong></li>
          <li><em>Who has access:</em> <strong>Anyone</strong></li>
        </ul>
        Click <strong>Deploy</strong> and authorize when prompted (Google shows an "unverified app" warning because it's
        your own script: choose <em>Advanced → Go to … (unsafe)</em>).
      </li>
      <li>
        Copy the <strong>Web app URL</strong> (ends in <code>/exec</code>), paste it and your passphrase into the form
        above, tap <strong>Test connection</strong>, then <strong>Save</strong>.
      </li>
    </ol>
    <p class="muted small">
      The <code>People</code> and <code>Gifts</code> tabs (and any new columns added in later versions) are created
      automatically on first use.
    </p>

    <h2>2. On each phone or computer</h2>
    <p>
      Open this site, enter the same Web app URL and passphrase above, tap <strong>Test connection</strong>, then
      <strong>Save</strong>. To install as an app: on iOS use <strong>Share → Add to Home Screen</strong>; on
      Android/Chrome use the browser's install prompt.
    </p>

    <h2>Updating the backend later</h2>
    <p>
      Paste the new <code>Code.gs</code> into Apps Script and save, then open
      <strong>Deploy → Manage deployments → ✏️ → Version: New version → Deploy</strong>. Your Web app URL stays the
      same.
    </p>

    <h2>Self-hosting &amp; security</h2>
    <p>
      Anyone with <strong>both</strong> the Web app URL and the passphrase can read and edit your data; neither is
      stored in this repo. To inspect the source, build <code>Code.gs</code> yourself, or host your own copy on GitHub
      Pages, see the
      <a href={repoUrl} target="_blank" rel="noopener">GitHub repository</a>.
    </p>
  </div>
</details>

<style>
  .settings {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
  .mock-card {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  .switch-row {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 0.8rem;
    width: 100%;
    cursor: pointer;
    font-size: 0.95rem;
  }
  .block {
    display: block;
    margin-top: 0.15rem;
  }
  .switch {
    appearance: none;
    -webkit-appearance: none;
    flex: none;
    width: 2.6rem;
    height: 1.5rem;
    padding: 0;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: var(--bg);
    position: relative;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;
  }
  .switch::before {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: calc(1.5rem - 6px);
    height: calc(1.5rem - 6px);
    border-radius: 50%;
    background: var(--muted);
    transition: transform 0.15s, background 0.15s;
  }
  .switch:checked {
    background: var(--accent);
    border-color: var(--accent);
  }
  .switch:checked::before {
    transform: translateX(1.1rem);
    background: white;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    font-size: 0.9rem;
  }
  .row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  p {
    margin: 0;
  }
  .setup summary {
    cursor: pointer;
    font-weight: 600;
    user-select: none;
  }
  .setup-body {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    margin-top: 0.7rem;
    font-size: 0.92rem;
  }
  .setup-body h2 {
    font-size: 1rem;
    margin: 0.4rem 0 0;
  }
  .setup-body ol,
  .setup-body ul {
    margin: 0;
    padding-left: 1.3rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .setup-body ul {
    margin: 0.3rem 0;
  }
  .actions {
    margin-top: 0.4rem;
  }
  code {
    font-size: 0.88em;
    padding: 0.05rem 0.3rem;
    border-radius: 4px;
    background: var(--bg);
    border: 1px solid var(--line);
  }
</style>
