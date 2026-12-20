/** Props every settings tab receives from the page. */
export interface SettingsTabProps {
  canUpdate: boolean;
  /** Reload the group after a successful save. */
  onSaved: () => void;
}
