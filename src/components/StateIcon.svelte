<script lang="ts">
  import type { GiftState } from '../shared/types';

  let { state }: { state: GiftState } = $props();
</script>

<svg
  class="state-icon"
  width="1em"
  height="1em"
  viewBox="0 0 16 16"
  fill="none"
  stroke="currentColor"
  stroke-width="1.5"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#if state === 'idea'}
    <path d="M5.5 10.5a3 3 0 0 1-.5-5.95 3.5 3.5 0 0 1 6.7-.55A2.75 2.75 0 0 1 11.5 10.5Z" />
    <circle cx="4.5" cy="12.5" r="0.9" />
    <circle cx="2.5" cy="14" r="0.6" />
  {:else if state === 'good'}
    <path d="M6 11.5v-.7c0-.7-.4-1.3-.9-1.8a4 4 0 1 1 5.8 0c-.5.5-.9 1.1-.9 1.8v.7" />
    <path d="M6.2 13h3.6M6.8 14.5h2.4" />
  {:else if state === 'approved'}
    <path d="M3 8.5l3.5 3.5L13 4.5" />
  {:else if state === 'purchased'}
    <path d="M8 1.8 13.5 4.8v6.4L8 14.2l-5.5-3V4.8Z" />
    <path d="M2.5 4.8 8 7.8l5.5-3M8 7.8v6.4" />
    <path d="M5.3 3.3 10.8 6.3" />
  {/if}
</svg>

<style>
  .state-icon {
    display: inline-block;
    vertical-align: -0.15em;
    flex-shrink: 0;
  }
</style>
