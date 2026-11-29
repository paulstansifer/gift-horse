<script lang="ts">
  import { untrack } from "svelte";
  import { app } from "../store.svelte";
  import { IS_MOCK } from "../api";
  import { isFirebaseConfigured } from "../firebaseConfig";
  import { formatSyncCode, inviteUrl, normalizeSyncCode } from "../syncCode";
  import Icon from "../components/Icon.svelte";

  let { joinCode }: { joinCode?: string } = $props();

  let codeInput = $state("");
  let status = $state("");
  let busy = $state(false);
  let copyStatus = $state("");
  let handledJoin = $state("");

  const firebaseReady = isFirebaseConfigured();
  const repoUrl = "https://github.com/paulstansifer/gift-horse";

  const currentNormalized = $derived(normalizeSyncCode(app.settings.syncCode));
  const connected = $derived(
    !app.isMock && currentNormalized !== "" && app.configured,
  );
  const displayCode = $derived(
    connected ? formatSyncCode(app.settings.syncCode) : "",
  );

  const pendingSwitch = $derived(
    joinCode && connected && normalizeSyncCode(joinCode) !== currentNormalized
      ? formatSyncCode(joinCode)
      : null,
  );

  // Auto-join when opened via an invite link (#/join/<code>) and not already on a different list.
  $effect(() => {
    const code = joinCode;
    if (!code || IS_MOCK) return;
    const norm = normalizeSyncCode(code);
    if (untrack(() => handledJoin) === norm) return;
    if (connected && norm === currentNormalized) {
      handledJoin = norm;
      replaceHash("#/");
      return;
    }
    if (connected && norm !== currentNormalized) return; // wait for confirmation button
    handledJoin = norm;
    codeInput = formatSyncCode(code);
    void doJoin(code);
  });

  function replaceHash(hash: string) {
    history.replaceState(null, "", hash);
    location.hash = hash;
  }

  async function doCreate() {
    busy = true;
    status = "Creating database…";
    try {
      const res = await app.createNewList();
      if (res.ok) {
        status = "";
        app.showToast(
          "Created a new database; you can use the share link to share (with yourself on other computers or your partner)",
          "info",
        );
      } else {
        status = `❌ ${res.message}`;
      }
    } finally {
      busy = false;
    }
  }

  async function doJoin(raw: string) {
    busy = true;
    status = "Connecting…";
    try {
      const res = await app.joinList(raw);
      if (res.ok) {
        status = "";
        codeInput = "";
        app.showToast(
          `Connected (${res.snapshot.people.length} people, ${res.snapshot.gifts.length} gifts).`,
          "info",
        );
        replaceHash("#/");
      } else {
        status = `❌ ${res.message}`;
      }
    } finally {
      busy = false;
    }
  }

  function submitJoin(e: Event) {
    e.preventDefault();
    void doJoin(codeInput);
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      copyStatus = `✅ ${label} copied!`;
      setTimeout(() => (copyStatus = ""), 2500);
    } catch {
      copyStatus = "❌ Could not access clipboard";
    }
  }

  function disconnect() {
    if (
      !confirm(
        "Disconnect this device from the current gift database? (If you don't save the sync code, it will be lost!)",
      )
    ) {
      return;
    }
    app.disconnect();
    status = "";
  }

  function toggleMock(e: Event) {
    app.setMock((e.currentTarget as HTMLInputElement).checked);
  }
</script>

<header class="page-head">
  <h1><Icon name="settings" /> Settings</h1>
</header>

{#if pendingSwitch}
  <div class="card join-confirm">
    <p>
      <strong>Switch gift list?</strong> You're currently connected to
      <code>{displayCode}</code>. Switch to <code>{pendingSwitch}</code>?
    </p>
    <p class="muted small">
      Make sure you've saved your current sync code if you want to return to it
      later.
    </p>
    <div class="row">
      <button
        type="button"
        class="btn primary"
        disabled={busy}
        onclick={() => doJoin(pendingSwitch)}
      >
        Switch list
      </button>
      <button
        type="button"
        class="btn"
        disabled={busy}
        onclick={() => replaceHash("#/")}>Cancel</button
      >
    </div>
    {#if status}<p>{status}</p>{/if}
  </div>
{/if}

{#if IS_MOCK}
  <div class="card mock-card">
    <p>
      Running in <strong>mock mode</strong>: data is stored in this browser
      only.
    </p>
    <div class="row">
      <button type="button" class="btn small" onclick={() => app.resetMock()}
        >Reset sample data</button
      >
    </div>
  </div>
{:else}
  <div class="card mock-card">
    <div class="row-head">
      <label class="switch-row" for="mock-toggle">
        <span>
          <strong>Mock mode</strong>
          <span class="muted small block">
            Try Gift Horse with temporary sample data (edits will be lost when
            turned off!)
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
        <button type="button" class="btn small" onclick={() => app.resetMock()}
          >Reset sample data</button
        >
      </div>
    {/if}
  </div>
{/if}

{#if !IS_MOCK}
  {#if !firebaseReady}
    <div class="card settings">
      <p><strong>Firebase is not configured yet.</strong></p>
      <p class="muted small">
        See <a
          href="https://github.com/paulstansifer/gift-horse/blob/main/README.md"
          >the repo</a
        > for setup instructions.
      </p>
    </div>
  {:else if connected}
    <div class="card settings">
      <h2>Connected family list</h2>
      <p class="muted small">
        Changes sync automatically across devices. Share the invite link or sync
        to connect another phone or computer (yours or someone you want to share
        the database with).
      </p>
      <div class="code-box"><code>{displayCode}</code></div>
      <div class="row">
        <button
          type="button"
          class="btn primary"
          onclick={() => copy(inviteUrl(displayCode), "Invite link")}
        >
          🔗 Copy invite link
        </button>
        <button
          type="button"
          class="btn"
          onclick={() => copy(displayCode, "Sync code")}
        >
          📋 Copy sync code
        </button>
      </div>
      {#if copyStatus}<p class="small muted">{copyStatus}</p>{/if}
      <div class="divider"></div>
      <div class="row">
        <button type="button" class="btn small" onclick={disconnect}
          >Disconnect / switch list</button
        >
      </div>
    </div>
  {:else}
    <div class="card settings">
      <h2>Create a new database</h2>
      <p class="muted small">Can be shared.</p>
      <div class="row">
        <button
          type="button"
          class="btn primary"
          onclick={doCreate}
          disabled={busy}
        >
          ✨ Create new database
        </button>
      </div>
    </div>

    <form class="card settings" onsubmit={submitJoin}>
      <h2>Join an existing database</h2>
      <p class="muted small">
        Paste a sync code from another device (or just open the invite link on
        this device).
      </p>
      <label>
        Sync code
        <input
          type="text"
          bind:value={codeInput}
          placeholder="xxxx-xxxx-xxxx-xxxx-xxxx"
          autocomplete="off"
          spellcheck="false"
          required
        />
      </label>
      <div class="row">
        <button
          type="submit"
          class="btn primary"
          disabled={busy || !codeInput.trim()}>Connect</button
        >
      </div>
      {#if status}<p>{status}</p>{/if}
    </form>
  {/if}
{/if}

<details class="card setup">
  <summary>About sync &amp; installing as an app</summary>
  <div class="setup-body">
    <p>
      Anyone with your sync code or invite link can read and edit your gift
      list. There's no email address to reset to, so if you lose the sync code,
      you won't be able to get the database back.
    </p>
    <p>
      Gift Horse can be installed as an app! On iOS use <strong
        >Share → Add to Home Screen</strong
      >; on Android/Chrome use the browser's install prompt.
    </p>
    <p class="muted small">
      Source code and self-hosting instructions:
      <a href={repoUrl} target="_blank" rel="noopener">GitHub repository</a>.
    </p>
  </div>
</details>

<style>
  .settings,
  .join-confirm {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
  .settings h2 {
    font-size: 1rem;
    margin: 0;
  }
  .code-box {
    padding: 0.6rem 0.8rem;
    border-radius: 8px;
    background: var(--bg);
    border: 1px solid var(--line);
    font-size: 1.05rem;
    letter-spacing: 0.04em;
    text-align: center;
    word-break: break-all;
  }
  .code-box code {
    border: none;
    background: transparent;
    padding: 0;
    font-size: inherit;
  }
  .divider {
    border-top: 1px solid var(--line);
    margin: 0.2rem 0;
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
    transition:
      background 0.15s,
      border-color 0.15s;
  }
  .switch::before {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: calc(1.5rem - 6px);
    height: calc(1.5rem - 6px);
    border-radius: 50%;
    background: var(--muted);
    transition:
      transform 0.15s,
      background 0.15s;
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
  code {
    font-size: 0.88em;
    padding: 0.05rem 0.3rem;
    border-radius: 4px;
    background: var(--bg);
    border: 1px solid var(--line);
  }
</style>
