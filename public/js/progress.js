// The only place games read or write saved progress.
const key = (game) => `merqora-games:${game}`;

/** Returns the saved value, or null if there is none or it can't be read. */
export function loadProgress(game) {
  try {
    return JSON.parse(localStorage.getItem(key(game)));
  } catch {
    return null;
  }
}

/** Returns false if the browser blocks storage; the game still works. */
export function saveProgress(game, data) {
  try {
    localStorage.setItem(key(game), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
