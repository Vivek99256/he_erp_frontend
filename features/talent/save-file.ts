/** A private file arrives as base64 from a signed-in call and is saved from the browser. */
export function saveBase64(file: { name: string; data: string }) {
  const bytes = Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes]));
  const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); URL.revokeObjectURL(url);
}
