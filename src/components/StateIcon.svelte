<script lang="ts">
  import type { GiftState } from '../shared/types';
  import Icon, { type IconName } from './Icon.svelte';

  let { state }: { state: GiftState } = $props();

  const STATE_ICON: Record<GiftState, IconName> = {
    idea: 'cloud',
    good: 'lightbulb',
    approved: 'check',
    purchased: 'package_2',
  };
</script>

<Icon name={STATE_ICON[state]} />
