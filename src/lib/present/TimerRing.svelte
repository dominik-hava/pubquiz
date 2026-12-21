<script>
  import { formatTime } from '../format.js';

  let { timer = null, big = false, idleSeconds = 60 } = $props();

  const CIRCUMFERENCE = 2 * Math.PI * 42;

  let active = $derived(timer !== null && timer.visible && timer.big === big);
  let left = $derived(active ? timer.left : idleSeconds);
  let total = $derived(active ? timer.total : idleSeconds);
  let offset = $derived(CIRCUMFERENCE * (1 - left / total));
</script>

{#if big || active}
  <div
    class={[
      'ring',
      {
        big,
        holding: active && timer.holding,
        done: active && timer.done,
        vanish: active && timer.vanishing,
        nudge: active && timer.nudging
      }
    ]}
  >
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle class="track" cx="50" cy="50" r="42" />
      <circle class="progress" cx="50" cy="50" r="42" stroke-dasharray={CIRCUMFERENCE} stroke-dashoffset={offset} />
      <circle class="hold-fill" cx="50" cy="50" r="36" />
    </svg>
    <span class="time">{formatTime(Math.ceil(left))}</span>
  </div>
{/if}
