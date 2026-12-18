/** Props every settings tab receives from the page. */
export interface SettingsTabProps {
  canUpdate: boolean;
  /** Reload the group after a successful save. */
  onSaved: () => void;
  /** Reports whether the tab has unsaved edits (the page guards tab switches with it). */
  onDirtyChange: (dirty: boolean) => void;
}
