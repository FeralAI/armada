export interface LaunchSpec {
  name: string;
  exe: string;
  startDir: string;
  launchOptions: string;
  compatTool?: string;
  controllerTemplate?: string;
}

// Steam takes art as base64, but a shortcut's icon only as a file path.
export type ArtImage = { data: string; ext: "png" | "jpg" } | { path: string } | null;

export interface CatalogApp {
  id: string;
  name: string;
  summary: string;
  category: string;
  icon: string;
  note: string;
  installType: "flatpak" | "appimage" | "deckyplugin" | "compattool" | "turnip" | "system" | "android" | "detected" | "";
  imported: boolean;
  canInstall?: boolean;
  retired?: boolean;
  // Added or replaced by a file in the user's own catalog folder.
  desktopOnly: boolean;
  removable: boolean;
  // The app has config templates it can restore.
  hasConfig?: boolean;
  // Picked by Guided Setup's Recommended button.
  recommended?: boolean;
  launch: LaunchSpec | null;
  // Slot names, not URLs.
  art?: string[];
}

export interface CatalogCategory {
  id: string;
  // A plain string, or text per UI language with "en" always present. Empty
  // for the Store's own "other" section.
  name: string | Record<string, string>;
  // The section icon as an SVG data: URI, or empty when there is none.
  icon: string;
}

export interface Catalog {
  apps: CatalogApp[];
  categories: CatalogCategory[];
  // Shown above the sections, for a plugin that can't act on this image.
  notice?: string;
  home?: string;
  revision?: string;
}

export interface Job {
  appId: string;
  // Or one of the plugin's own tasks.
  action: "install" | "uninstall" | "replace" | (string & {});
  phase: string;
  percent: number | null;
  error: string;
  message?: string;
}

export interface Conflict {
  type: "flatpak" | "appimage";
  ref?: string;
  filename?: string;
}

export interface InstalledInfo {
  installed: boolean;
  version?: string;
  // When the installed release asset was uploaded.
  date?: string;
  conflicts?: Conflict[];
  // RetroArch without a single core, so not usable yet.
  coresMissing?: boolean;
  // RetroArch's first download of cores and assets did not finish.
  downloadIncomplete?: boolean;
}

export interface Update {
  latest: string;
  date?: string;
}

export type Updates = Record<string, Update>;

export interface Status {
  catalogRevision?: string;
  jobs: Job[];
  installed: Record<string, InstalledInfo>;
  shortcuts: Record<string, number>;
  pending: string[];
  updates?: Updates;
  // Empty until the first check.
  updateCheck?: "" | "checking" | "done" | "incomplete";
  // Updated plugins, by Decky name, still running their old code.
  reload?: string[];
  // Where the Emulation home should be, while its card is not inserted.
  homeMissing?: string | null;
}

export interface AndroidPage {
  kind: "bundle" | "cluster";
  url: string;
}
