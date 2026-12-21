export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(whole / 60);
  const rest = String(whole % 60).padStart(2, '0');
  return `${minutes}:${rest}`;
}

function czechPlural(count, one, few, many) {
  if (count === 1) return one;
  if (count >= 2 && count <= 4) return few;
  return many;
}

export const roundsWord = (count) => czechPlural(count, 'kolo', 'kola', 'kol');
export const questionsWord = (count) => czechPlural(count, 'otázka', 'otázky', 'otázek');
export const errorsWord = (count) => czechPlural(count, 'chyba', 'chyby', 'chyb');

// Media paths in a quiz are relative to the quizzes/ folder.
export function mediaUrl(file) {
  if (!file) return '';
  if (/^(https?:|data:|blob:)/.test(file)) return file;
  return '/quizzes/' + String(file).split('/').map(encodeURIComponent).join('/');
}
