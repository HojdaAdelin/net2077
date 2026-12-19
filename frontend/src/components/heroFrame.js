// Sample the same refresh ticks across independent effects so that the
// browser can composite their changes together, including on 120/180 Hz panels.
export function frameDue(now, last, hz) {
  return !last || Math.floor((now + .5) * hz / 1000) !== Math.floor((last + .5) * hz / 1000);
}
