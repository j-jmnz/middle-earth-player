// A link download made from a tap: the browser saves the file at `url` as `name`. The caller revokes an object URL once the click has been handled.

/** Click an anchor to `url` that downloads as `name`. Web and desktop only. */
export function downloadUrl(url: string, name: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}
