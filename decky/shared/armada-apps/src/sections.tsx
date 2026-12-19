import { ButtonItem, DialogButton, Focusable, PanelSection, PanelSectionRow, Router } from "@decky/ui";
import { useState, type ReactNode } from "react";
import * as backend from "./backend";
import { SteamNavigation } from "./components/SteamNavigation";
import { useClaimFocus } from "./hooks/useClaimFocus";
import { AppPickRow, AppRow } from "./components/AppRow";
import { t } from "./i18n";
import { backIcon, cancelIcon, updatesIcon } from "./icons";
import { installableApps } from "./lib/installs";
import { isActive, isCompatTool } from "./lib/updates";
import type { CatalogApp, CatalogCategory } from "./types";
import { UPDATES_VIEW, type useAppManager } from "./useAppManager";

type Manager = ReturnType<typeof useAppManager>;

// Sections come from the catalog; "other" is the engine's own, for installed
// apps whose section the catalog no longer shows.
export function categoryTitle(category: CatalogCategory, locale: string): string {
  if (category.id === "other") return t("categories.other");
  if (typeof category.name === "string") return category.name;
  return category.name[locale] || category.name.en || category.id;
}

// A mask filled with the text color, so the icon follows focus like the label.
export function categoryIcon(category: CatalogCategory): ReactNode {
  if (!category.icon.startsWith("data:image/svg+xml;")) return null;
  const mask = `url("${category.icon}") no-repeat center / contain`;
  return (
    <span
      style={{ display: "block", flex: "none", width: 20, height: 20, opacity: 0.9,
               backgroundColor: "currentColor", mask, WebkitMask: mask }}
    />
  );
}

export function AppRows({ manager, apps, detailed }: { manager: Manager; apps: CatalogApp[]; detailed?: boolean }) {
  const { jobs, locale, status, updates, openMenu } = manager;
  return <>{apps.map((app) => (
    <AppRow
      key={app.id}
      app={app}
      job={jobs.get(app.id) || null}
      info={status?.installed?.[app.id] || null}
      update={updates[app.id]}
      locale={locale}
      detailed={detailed}
      onMenu={() => openMenu(app)}
    />
  ))}</>;
}

// B on a screen opened from another goes back to it instead of closing the QAM.
// The screen takes focus when it opens: the button that opened it is gone.
function BackOnB({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  const { nav, root } = useClaimFocus();
  return (
    <SteamNavigation
      ref={root}
      navRef={nav}
      flow-children="column"
      onCancelButton={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onBack();
      }}
      onCancelActionDescription={t("common.back")}
    >
      {children}
    </SteamNavigation>
  );
}

// Module scope, like the view: the QAM remounts the panel whenever it closes.
let picking: { category: string; ids: string[] } | null = null;

// One catalog section: a back button and its apps. With bulk, its apps that
// are not installed can be picked and installed together.
export function SectionScreen({ manager, category, bulk }: { manager: Manager; category: CatalogCategory; bulk?: boolean }) {
  const [picked, setPickedState] = useState(picking?.category === category.id ? picking.ids : null);
  const setPicked = (ids: string[] | null) => {
    picking = ids ? { category: category.id, ids } : null;
    setPickedState(ids);
  };
  const title = categoryTitle(category, manager.locale);
  const apps = manager.categoryApps(category.id);
  const installable = bulk ? installableApps(apps, manager.status, manager.jobs) : [];
  if (picked) {
    const chosen = installable.filter((app) => picked.includes(app.id)).map((app) => app.id);
    const all = chosen.length === installable.length;
    const install = () => {
      setPicked(null);
      manager.run(backend.installApps(chosen).then((queued) => manager.toast(title, t("bulk.queued", { count: queued.length }))));
    };
    return (
      <BackOnB key="pick" onBack={() => setPicked(null)}>
        <PanelSection title={title}>
          <PanelSectionRow>
            <Focusable className="armada-store-toolbar">
              <DialogButton className="armada-store-tool" aria-label={t("common.back")}
                onOKActionDescription={t("common.back")} onClick={() => setPicked(null)}>{backIcon}</DialogButton>
              <DialogButton className="armada-store-primary" disabled={!chosen.length} onClick={install}>
                {chosen.length ? `${t("bulk.install")} (${chosen.length})` : t("bulk.install")}
              </DialogButton>
            </Focusable>
          </PanelSectionRow>
          {installable.length ? (
            <PanelSectionRow>
              <ButtonItem layout="below" onClick={() => setPicked(all ? [] : installable.map((app) => app.id))}>
                {t(all ? "bulk.clear" : "bulk.selectAll")}
              </ButtonItem>
            </PanelSectionRow>
          ) : <PanelSectionRow><div className="armada-store-message">{t("bulk.allInstalled")}</div></PanelSectionRow>}
          {installable.map((app) => (
            <AppPickRow
              key={app.id}
              app={app}
              checked={chosen.includes(app.id)}
              onChange={(on) => setPicked(on ? [...chosen, app.id] : chosen.filter((id) => id !== app.id))}
            />
          ))}
        </PanelSection>
      </BackOnB>
    );
  }
  return (
    <BackOnB key="list" onBack={() => manager.setView(null)}>
      <PanelSection title={title}>
        <PanelSectionRow>
          <ButtonItem layout="below" onClick={() => manager.setView(null)}>{t("common.back")}</ButtonItem>
        </PanelSectionRow>
        {installable.length ? (
          <PanelSectionRow>
            <ButtonItem layout="below" onClick={() => setPicked([])}>{t("bulk.select")}</ButtonItem>
          </PanelSectionRow>
        ) : null}
        <AppRows manager={manager} apps={apps} />
      </PanelSection>
    </BackOnB>
  );
}

function updatesMessage(manager: Manager): string | null {
  const { jobs, status, listed, running, pendingUpdates } = manager;
  if (!status?.updateCheck || status.updateCheck === "checking") return t("updates.checking");
  const held = Router.MainRunningApp && listed.some((app) => isCompatTool(app)
    && status.updates?.[app.id] && !isActive(jobs.get(app.id)));
  if (held) return t("updates.gameRunning");
  if (status.updateCheck === "incomplete") return t("updates.incomplete");
  return pendingUpdates.length || running.length ? null : t("updates.none");
}

export function UpdatesScreen({ manager }: { manager: Manager }) {
  const { status, listed, startable, running, updateAll, cancelAll, checkForUpdates } = manager;
  const message = updatesMessage(manager);
  const busy = !!running.length;
  return (
    <BackOnB onBack={() => manager.setView(null)}>
      <PanelSection title={t("updates.title")}>
        <PanelSectionRow>
          <Focusable className="armada-store-toolbar">
            <DialogButton className="armada-store-tool" aria-label={t("common.back")}
              onOKActionDescription={t("common.back")} onClick={() => manager.setView(null)}>{backIcon}</DialogButton>
            <DialogButton className="armada-store-primary" disabled={!startable.length} onClick={updateAll}>
              {startable.length ? `${t("updates.updateAll")} (${startable.length})` : t("updates.updateAll")}
            </DialogButton>
            <DialogButton className="armada-store-tool" aria-label={t(busy ? "updates.cancelAll" : "updates.check")}
              onOKActionDescription={t(busy ? "updates.cancelAll" : "updates.check")}
              disabled={!busy && (!status || status.updateCheck === "checking")}
              onClick={busy ? cancelAll : checkForUpdates}>{busy ? cancelIcon : updatesIcon}</DialogButton>
          </Focusable>
        </PanelSectionRow>
        {message && <PanelSectionRow><div className="armada-store-message">{message}</div></PanelSectionRow>}
        <AppRows manager={manager} apps={listed} detailed />
      </PanelSection>
    </BackOnB>
  );
}

// The screen the menu last opened, so coming back focuses its row. Module
// scope: the menu unmounts while that screen is open.
let opened: string | null = null;

function MenuRow({ view, onOpen, children }: { view: string; onOpen: (view: string) => void; children: ReactNode }) {
  return (
    <PanelSectionRow>
      <div data-armada-view={view}>
        <ButtonItem layout="below" onClick={() => onOpen(view)}>
          <div className="armada-store-row">{children}</div>
        </ButtonItem>
      </div>
    </PanelSectionRow>
  );
}

// The panel's first screen: one row per section, with any active job's
// progress, then updates and whatever the plugin adds below.
export function SectionMenu({ manager, title, children }: { manager: Manager; title: string; children?: ReactNode }) {
  const { catalog, jobs, locale, pendingUpdates, categoryApps } = manager;
  const { nav, root } = useClaimFocus((element) => {
    const view = opened;
    opened = null;
    return view !== null && element.querySelector<HTMLElement>(`[data-armada-view="${CSS.escape(view)}"]`)
      ?.querySelector<HTMLElement>('[tabindex], button, [role="button"]');
  });
  const open = (view: string) => {
    opened = view;
    manager.setView(view);
  };
  return (
    <SteamNavigation ref={root} navRef={nav} flow-children="column">
      <PanelSection title={title}>
        {catalog?.notice && <PanelSectionRow><div>{catalog.notice}</div></PanelSectionRow>}
        {(catalog?.categories || []).map((category) => {
          const activeJob = categoryApps(category.id)
            .map((app) => jobs.get(app.id))
            .find((job) => isActive(job));
          const state = activeJob ? (activeJob.percent != null ? `${activeJob.percent}%` : "...") : "";
          return (
            <MenuRow key={category.id} view={category.id} onOpen={open}>
              {categoryIcon(category)}
              <div className="armada-store-row-text">
                <div className="armada-store-row-name">{categoryTitle(category, locale)}</div>
              </div>
              {state && <div className="armada-store-row-state">{state}</div>}
            </MenuRow>
          );
        })}
        {!!catalog?.categories.length && (
          <MenuRow view={UPDATES_VIEW} onOpen={open}>
            {updatesIcon}
            <div className="armada-store-row-text">
              <div className="armada-store-row-name">{t("updates.title")}</div>
            </div>
            {!!pendingUpdates.length && <div className="armada-store-badge">{pendingUpdates.length}</div>}
          </MenuRow>
        )}
        {children}
      </PanelSection>
    </SteamNavigation>
  );
}
