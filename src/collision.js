export function hitsGap(planeX, planeY, radius, obstacleX, halfWidth, gapY, gapHeight) {
  const dx = Math.abs(planeX - obstacleX);
  if (dx >= halfWidth + radius * 0.85) return false;

  const topLimit = gapY + gapHeight * 0.5;
  const botLimit = gapY - gapHeight * 0.5;

  return planeY + radius * 0.82 > topLimit || planeY - radius * 0.82 < botLimit;
}

export function hitsFloor(planeY, radius, floorY) {
  return planeY - radius <= floorY;
}

export function hitsCeiling(planeY, radius, ceilingY) {
  return planeY + radius > ceilingY;
}

export function passedObstacle(planeX, obstacleX, halfWidth) {
  return obstacleX < planeX - halfWidth;
}

export function hitsCoin(planeX, planeY, planeRadius, coinX, coinY, coinRadius) {
  const dx = planeX - coinX;
  const dy = planeY - coinY;
  const reach = planeRadius * 0.85 + coinRadius;
  return dx * dx + dy * dy <= reach * reach;
}

// Qué mitad de la columna se ha tocado: 'top', 'bottom' o null.
// Las mitades ya rotas por el escudo no colisionan; la intacta sigue sólida.
export function gapCollisionSide(
  planeX,
  planeY,
  radius,
  obstacleX,
  halfWidth,
  gapY,
  gapHeight,
  broken = {}
) {
  const dx = Math.abs(planeX - obstacleX);
  if (dx >= halfWidth + radius * 0.85) return null;

  const topLimit = gapY + gapHeight * 0.5;
  const botLimit = gapY - gapHeight * 0.5;
  const topPenetration = planeY + radius * 0.82 - topLimit;
  const bottomPenetration = botLimit - (planeY - radius * 0.82);
  const hitsTop = !broken.top && topPenetration > 0;
  const hitsBottom = !broken.bottom && bottomPenetration > 0;

  if (hitsTop && hitsBottom) {
    return topPenetration >= bottomPenetration ? 'top' : 'bottom';
  }
  if (hitsTop) return 'top';
  if (hitsBottom) return 'bottom';
  return null;
}
