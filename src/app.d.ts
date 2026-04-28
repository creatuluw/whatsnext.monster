declare namespace App {
  interface Error {
    message: string;
    code?: string;
  }
}

declare module "better-sqlite3";

interface Window {
  showDirectoryPicker(options?: {
    mode?: "read" | "readwrite";
  }): Promise<FileSystemDirectoryHandle>;
}
