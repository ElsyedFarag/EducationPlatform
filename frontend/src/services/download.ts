import { apiBlob } from "@/services/http";

// Authorized download: the JWT lives in memory, so files are fetched as blobs and saved from an object URL.
export async function downloadBlob(path: string, fileName: string) {
  const blob = await apiBlob(path);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Opens an authorized file (PDF / image) in a new tab. The tab is opened synchronously so popup blockers allow it.
export async function viewBlob(path: string) {
  const win = window.open("", "_blank");
  try {
    const blob = await apiBlob(path);
    const url = URL.createObjectURL(blob);
    if (win) win.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    win?.close();
    throw e;
  }
}
