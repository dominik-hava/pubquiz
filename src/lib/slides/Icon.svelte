<script>
  import { ICONS } from '../icons.js';

  let { name, size = 24, color = 'currentColor', strokeWidth = 1.6, class: className = '', style = '' } = $props();
</script>

<svg aria-hidden="true" class={className} {style} width={size} height={size} viewBox="0 0 24 24" fill="none"
  stroke={color} stroke-width={strokeWidth} stroke-linecap="round" stroke-linejoin="round">
  {@html ICONS[name] || ICONS.mug}
</svg>
