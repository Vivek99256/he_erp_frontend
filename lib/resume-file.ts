/** A résumé travels inside the JSON body as {name, data (base64)}. */
export const RESUME_ACCEPT = '.pdf,.doc,.docx';
export const RESUME_MAX_BYTES = 5 * 1024 * 1024;

export function readResume(file: File): Promise<{ name: string; data: string }> {
  return new Promise((resolve, reject) => {
    if (!/\.(pdf|docx?)$/i.test(file.name)) return reject(new Error('The résumé must be a PDF, DOC or DOCX file.'));
    if (file.size > RESUME_MAX_BYTES) return reject(new Error('The résumé may be at most 5 MB.'));
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, data: String(reader.result).split(',')[1] ?? '' });
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.readAsDataURL(file);
  });
}
