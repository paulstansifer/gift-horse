<script lang="ts">
  import { app } from '../store.svelte';
  import { sharedBucket } from '../shared/domain';
  import GiftList from '../components/GiftList.svelte';
</script>

<!--
(redundant)
<header class="page-head">
  <h1>Shared ideas</h1>
</header>
-->
<div class="card">
  <GiftList
    title="General gift ideas"
    subtitle="Gifts looking for a recipient."
    gifts={sharedBucket(app.snapshot)}
    target={{ location: 'sharedBucket' }}
    empty="No shared ideas yet."
  />
</div>
