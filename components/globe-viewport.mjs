// Match the WebGL canvas to its actual layout box, not the window.
export function globeProjection(stage) {
  return {width: Math.max(1, Math.round(stage.width)), height: Math.max(1, Math.round(stage.height)), fov: 50, offsetX: 0, offsetY: 0};
}

const radians = degrees => degrees * Math.PI / 180;

// Fit the region to the tighter of the horizontal and vertical view angles.
// Fixed geographic presets include a margin around the continental US and Florida.
export function regionCamera(mode, projection) {
  const tangent = Math.tan(radians(projection.fov / 2)) * Math.min(1, projection.width / projection.height);
  if (mode === 'world') {
    return {lat: 20, lng: -20, altitude: Math.max(1.05, 1.06 * Math.sqrt(1 + 1 / tangent ** 2) - 1)};
  }
  const florida = mode === 'florida';
  const angle = radians(florida ? 5.8 : 29);
  const radius = florida ? 1.012 : 1.04;
  const distance = radius * (Math.cos(angle) + 1.22 * Math.sin(angle) / tangent);
  return {
    lat: florida ? 27.9 : 38,
    lng: florida ? -83.7 : -96,
    altitude: Math.max(florida ? .28 : 1.25, distance - 1)
  };
}
