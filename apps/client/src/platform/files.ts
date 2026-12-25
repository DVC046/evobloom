// Files the player keeps: the profile's, written to the downloads and read from a file they pick. A shell
// (Android, Electron) may answer these with its own dialogs later; the browser's way works in all of them.

/** Offers `text` as a file named `name` to download. */
export function saveFile(name: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  // Some browsers start the download after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The profile's file name for a day: `evobloom-profile-2026-12-25.json`. */
export function profileFileName(date: Date): string {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) =>
    String(n).padStart(2, '0'),
  );
  return `evobloom-profile-${day.join('-')}.json`;
}
