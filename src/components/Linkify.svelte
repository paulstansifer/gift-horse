<script lang="ts">
  let { text }: { text: string } = $props();
  const parts = $derived(text.split(/(https?:\/\/[^\s<>"]+)/g));

  function shorten(url: string): string {
    try {
      const u = new URL(url);
      const rest = (u.pathname + u.search).replace(/\/$/, '');
      const s = u.hostname.replace(/^www\./, '') + rest;
      return s.length > 48 ? s.slice(0, 45) + '…' : s;
    } catch {
      return url;
    }
  }
</script>

<span class="linkify">{#each parts as part, i}{#if i % 2 === 1}<a href={part} target="_blank" rel="noopener noreferrer">{shorten(part)}</a>{:else}{part}{/if}{/each}</span>

<style>
  .linkify {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
