<script>
  let { name, size = 19, filled = false } = $props();
  const icons = {
  down: 'M6 9l6 6 6-6',
  refresh: 'M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6M4 14a8 8 0 0 0 14 4l3-3m0 6v-6h-6',
  reset: 'M3 11a9 9 0 1 1 2.5 7M3 5v6h6',
  bookmark: 'M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.8L5 21Z',
  search: 'M17 10.5a6.9 6.9 0 1 1-13.8 0 6.9 6.9 0 1 1 13.8 0ZM15.6 15.6 21 21',
  sliders: 'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  close: 'm6 6 12 12M18 6 6 18',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  time: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3.5 2',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM8 3v4m8-4v4M3 10h18',
  won: 'M21.8 12a9.8 9.8 0 1 1-19.6 0 9.8 9.8 0 1 1 19.6 0ZM6.8 8l2.6 8 2.6-8 2.6 8 2.6-8M6 12h12',
  database: 'M3.5 6c0-4.7 17-4.7 17 0s-17 4.7-17 0Zm0 0v12c0 4.7 17 4.7 17 0V6m0 6c0 4.7-17 4.7-17 0',
  out: 'M14 3h7v7m-9 2 9-9m-2 11v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7q0-2 2-2h5',
  arrow: 'm9 6 6 6-6 6',
}
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">
  <path d={icons[name]} />
</svg>
