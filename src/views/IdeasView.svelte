<script lang="ts">
  import { app } from '../store.svelte';
  import { sharedBucket } from '../shared/domain';
  import GiftList from '../components/GiftList.svelte';
</script>

<header class="page-head">
  <h1>Shared ideas</h1>
</header>
<div class="card">
  <GiftList
    title="General gift ideas"
    subtitle="Not tied to anyone yet. Drag them into an event from anyone's page."
    gifts={sharedBucket(app.snapshot)}
    target={{ location: 'sharedBucket' }}
    empty="No shared ideas yet."
  />
</div>
