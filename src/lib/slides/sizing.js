// Long questions get a smaller font so they still fit on the slide.
export function questionSize(text, withMedia = false) {
  const length = String(text).length;
  let size = 52;
  if (length < 40) size = 96;
  else if (length < 70) size = 84;
  else if (length < 110) size = 72;
  else if (length < 160) size = 60;
  return withMedia ? Math.round(size * 0.85) : size;
}
