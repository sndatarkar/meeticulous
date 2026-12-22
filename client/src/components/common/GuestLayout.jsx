import { Outlet } from "react-router-dom";
import DashboardAccount from "./DashboardAccount";
import DashboardLayoutV2 from "./DashboardLayoutV2";
import { GUEST_HOME, GUEST_HELP, GUEST_SECTIONS, GUEST_GROUPS, GUEST_ICONS, GUEST_TAB_BAR } from "./guestNav";

// Guest-space shell (/user/*). Kept (2026-11-27): the guest console runs on the
// SAME shell as the host dashboard — rail, topbar, phone tab bar, More sheet —
// so a dual-login host never crosses into what looks like another product.
// Only the nav model and the account menu differ. No bell: guests have no
// notification feed. Spec: docs/superpowers/specs/2026-11-27-guest-dashboard-kept-design.md

const GuestAccountMenu = () => <DashboardAccount guest signOutTo="/" />;

export const GUEST_SHELL = {
  home: GUEST_HOME,
  sections: GUEST_SECTIONS,
  groups: GUEST_GROUPS,
  icons: GUEST_ICONS,
  helpTo: GUEST_HELP,
  showBell: false,
  AccountMenu: GuestAccountMenu,
  tabBar: GUEST_TAB_BAR,
};

const GuestLayout = () => (
  <DashboardLayoutV2 config={GUEST_SHELL}>
    <Outlet />
  </DashboardLayoutV2>
);

export default GuestLayout;
