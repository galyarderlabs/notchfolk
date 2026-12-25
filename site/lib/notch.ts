// The island's outline (island.js `_outline`): a flat top that curves out into the bar at each side
// (concave shoulders), straight sides, and rounded bottom corners.

/** Traces it into `cr`, `width` wide from `left`, `height` tall from the top. */
export function traceNotch(cr: CanvasRenderingContext2D, left: number, width: number, height: number, radius: number, shoulder: number) {
  traceNotchSides(cr, left, width, height, radius, shoulder);
  cr.closePath();
}

/** The same without its top edge: from one shoulder's tip down, along the bottom and up to the other's. */
export function traceNotchSides(cr: CanvasRenderingContext2D, left: number, width: number, height: number, radius: number, shoulder: number) {
  const right = left + width;
  cr.beginPath();
  cr.arc(right + shoulder, shoulder, shoulder, -Math.PI / 2, -Math.PI, true);
  cr.lineTo(right, height - radius);
  cr.arc(right - radius, height - radius, radius, 0, Math.PI / 2);
  cr.arc(left + radius, height - radius, radius, Math.PI / 2, Math.PI);
  cr.lineTo(left, shoulder);
  cr.arc(left - shoulder, shoulder, shoulder, 0, -Math.PI / 2, true);
}
