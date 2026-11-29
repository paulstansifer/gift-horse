<script lang="ts" module>
  import cake from '@material-symbols/svg-400/outlined/cake.svg?raw';
  import check from '@material-symbols/svg-400/outlined/check.svg?raw';
  import chevron_left from '@material-symbols/svg-400/outlined/chevron_left.svg?raw';
  import chevron_right from '@material-symbols/svg-400/outlined/chevron_right.svg?raw';
  import close from '@material-symbols/svg-400/outlined/close.svg?raw';
  import cloud from '@material-symbols/svg-400/outlined/cloud.svg?raw';
  import content_copy from '@material-symbols/svg-400/outlined/content_copy.svg?raw';
  import deleteIcon from '@material-symbols/svg-400/outlined/delete.svg?raw';
  import download from '@material-symbols/svg-400/outlined/download.svg?raw';
  import drag_indicator from '@material-symbols/svg-400/outlined/drag_indicator.svg?raw';
  import edit from '@material-symbols/svg-400/outlined/edit.svg?raw';
  import filter_none from '@material-symbols/svg-400/outlined/filter_none.svg?raw';
  import group from '@material-symbols/svg-400/outlined/group.svg?raw';
  import lightbulb from '@material-symbols/svg-400/outlined/lightbulb.svg?raw';
  import notes from '@material-symbols/svg-400/outlined/notes.svg?raw';
  import package_2 from '@material-symbols/svg-400/outlined/package_2.svg?raw';
  import park from '@material-symbols/svg-400/outlined/park.svg?raw';
  import refresh from '@material-symbols/svg-400/outlined/refresh.svg?raw';
  import settings from '@material-symbols/svg-400/outlined/settings.svg?raw';
  import shopping_basket from '@material-symbols/svg-400/outlined/shopping_basket.svg?raw';
  import subdirectory_arrow_right from '@material-symbols/svg-400/outlined/subdirectory_arrow_right.svg?raw';
  import undo from '@material-symbols/svg-400/outlined/undo.svg?raw';

  const stripSvg = (raw: string) => raw.replace(/^<svg[^>]*>|<\/svg>$/g, '');

  const ICONS = {
    cake: stripSvg(cake),
    check: stripSvg(check),
    chevron_left: stripSvg(chevron_left),
    chevron_right: stripSvg(chevron_right),
    close: stripSvg(close),
    cloud: stripSvg(cloud),
    content_copy: stripSvg(content_copy),
    delete: stripSvg(deleteIcon),
    download: stripSvg(download),
    drag_indicator: stripSvg(drag_indicator),
    edit: stripSvg(edit),
    filter_none: stripSvg(filter_none),
    group: stripSvg(group),
    lightbulb: stripSvg(lightbulb),
    notes: stripSvg(notes),
    package_2: stripSvg(package_2),
    park: stripSvg(park),
    refresh: stripSvg(refresh),
    settings: stripSvg(settings),
    shopping_basket: stripSvg(shopping_basket),
    subdirectory_arrow_right: stripSvg(subdirectory_arrow_right),
    undo: stripSvg(undo),
  } as const;

  export type IconName = keyof typeof ICONS;
</script>

<script lang="ts">
  let { name, class: className = '' }: { name: IconName; class?: string } = $props();
</script>

<svg
  class="ms-icon {className}"
  width="1em"
  height="1em"
  viewBox="0 -960 960 960"
  fill="currentColor"
  aria-hidden="true"
>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html ICONS[name]}
</svg>

<style>
  .ms-icon {
    display: inline-block;
    vertical-align: -0.15em;
    flex-shrink: 0;
  }
</style>
