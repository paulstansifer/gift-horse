<script lang="ts">
  import type { Person, PersonFields } from '../shared/types';
  import { daysInMonth, MONTH_NAMES } from '../shared/domain';
  import Icon from './Icon.svelte';

  let {
    person = null,
    onsave,
    oncancel,
  }: {
    person?: Person | null;
    onsave: (f: PersonFields) => void;
    oncancel: () => void;
  } = $props();

  // svelte-ignore state_referenced_locally
  let name = $state(person?.name ?? '');
  // svelte-ignore state_referenced_locally
  let month = $state(person?.birthMonth ?? 1);
  // svelte-ignore state_referenced_locally
  let day = $state(person?.birthDay ?? 1);
  // svelte-ignore state_referenced_locally
  let nearChristmas = $state(person?.nearChristmas ?? false);
  // svelte-ignore state_referenced_locally
  let archived = $state(person?.archived ?? false);

  const maxDay = $derived(daysInMonth(month, 2024));
  $effect(() => {
    if (day > maxDay) day = maxDay;
  });

  function submit(e: Event) {
    e.preventDefault();
    if (name.trim() === '') return;
    onsave({ name: name.trim(), birthMonth: Number(month), birthDay: Number(day), nearChristmas, archived });
  }
</script>

<form class="person-form" onsubmit={submit}>
  <label>
    Name
    <!-- svelte-ignore a11y_autofocus -->
    <input type="text" bind:value={name} required autofocus />
  </label>
  <div class="bday">
    <label>
      Birthday month
      <select bind:value={month}>
        {#each MONTH_NAMES as m, i (m)}
          <option value={i + 1}>{m}</option>
        {/each}
      </select>
    </label>
    <label>
      Day
      <select bind:value={day}>
        {#each Array.from({ length: maxDay }, (_, i) => i + 1) as d (d)}
          <option value={d}>{d}</option>
        {/each}
      </select>
    </label>
  </div>
  <label class="check">
    <input type="checkbox" bind:checked={nearChristmas} />
    <Icon name="park" /> Birthday is near Christmas (show it in the Christmas view)
  </label>
  {#if person}
    <label class="check">
      <input type="checkbox" bind:checked={archived} />
      Archived (hide from event views, keep history)
    </label>
  {/if}
  <div class="row">
    <button type="submit" class="btn primary" disabled={name.trim() === ''}>{person ? 'Save' : 'Add person'}</button>
    <button type="button" class="btn" onclick={oncancel}>Cancel</button>
  </div>
</form>

<style>
  .person-form {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    font-size: 0.9rem;
  }
  .check {
    flex-direction: row;
    align-items: center;
    gap: 0.5rem;
  }
  .bday {
    display: flex;
    gap: 0.6rem;
  }
  .bday label:first-child {
    flex: 1;
  }
  .row {
    display: flex;
    gap: 0.5rem;
  }
</style>
