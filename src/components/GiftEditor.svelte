<script lang="ts">
  let {
    name = '',
    notes = '',
    saveLabel = 'Save',
    onsave,
    oncancel,
  }: {
    name?: string;
    notes?: string;
    saveLabel?: string;
    onsave: (f: { name: string; notes: string }) => void;
    oncancel: () => void;
  } = $props();

  // svelte-ignore state_referenced_locally
  let n = $state(name);
  // svelte-ignore state_referenced_locally
  let t = $state(notes);

  function submit(e: Event) {
    e.preventDefault();
    if (n.trim() === '') return;
    onsave({ name: n.trim(), notes: t });
  }
</script>

<form class="editor" onsubmit={submit}>
  <!-- svelte-ignore a11y_autofocus -->
  <input type="text" placeholder="Gift name" bind:value={n} autofocus required />
  <textarea placeholder="Notes, links…" rows="3" bind:value={t}></textarea>
  <div class="row">
    <button type="submit" class="btn primary" disabled={n.trim() === ''}>{saveLabel}</button>
    <button type="button" class="btn" onclick={oncancel}>Cancel</button>
  </div>
</form>

<style>
  .editor {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .row {
    display: flex;
    gap: 0.5rem;
  }
</style>
