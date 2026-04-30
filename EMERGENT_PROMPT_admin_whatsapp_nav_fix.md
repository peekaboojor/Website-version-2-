# Prompt for Emergent: Fix Admin WhatsApp Inbox Navigation (Desktop)

You are working in the repository `official-peekaboo-website-`.

## Problem to fix
In the **Admin desktop experience**, when the user clicks **"صندوق واتساب"** from the Admin sidebar, the app navigates to the Staff page (`/staff?tab=inbox`). From there, there is currently **no direct way to return to the Admin dashboard** (`/admin`) in desktop navigation.

This causes a navigation dead-end for admins.

## Current implementation context (important)
- Admin sidebar has a special nav item id `whatsapp-inbox`.
- In `frontend/src/pages/admin/AdminLayout.js`, `handleNavChange` routes `whatsapp-inbox` to `/staff?tab=inbox`.
- Staff page uses shared `DashboardLayout` and builds its own sidebar items in `frontend/src/pages/StaffPage.js`.
- Staff sidebar currently includes scanner/sessions/subscriptions/birthdays/inbox/campaigns items (permission based), but no "Back to Admin" action.

## Goal
Add a clear, desktop-visible navigation path for **admin users** to return from Staff WhatsApp Inbox to Admin dashboard.

## Required behavior
1. When logged in as `admin` and currently on `/staff?tab=inbox` (or any staff tab), there must be a clear navigation action in desktop UI to return to `/admin`.
2. This must not break staff-only users (role `staff`) and should not expose admin-only destinations to non-admin users.
3. Keep Arabic-first + RTL UX.
4. Preserve existing same-origin API conventions (no backend URL hardcoding).
5. Keep existing functionality for inbox/campaigns and permissions intact.

## Suggested implementation approach
Prefer a minimal, safe change in `frontend/src/pages/StaffPage.js`:
- Extend `navItems` for admin users only by adding an item such as:
  - id: `admin-dashboard`
  - label: Arabic equivalent of “لوحة تحكم الإدارة” / “العودة للإدارة”
  - icon: suitable lucide icon
- Replace plain `onTabChange={setActiveTab}` with a handler:
  - if tab id is `admin-dashboard` => `navigate('/admin')`
  - else => `setActiveTab(tabId)`
- Ensure `activeTab` handling and URL query tab logic remain stable.
- Ensure this item appears in desktop sidebar; optional for mobile bottom nav (desktop is the priority per bug report).

Alternative acceptable approach:
- Add a dedicated header button for admins on StaffPage: “العودة إلى لوحة الإدارة” navigating to `/admin`.
- Desktop visibility is mandatory.

## Acceptance criteria
- Admin can open WhatsApp inbox from Admin and return to Admin dashboard in one click on desktop.
- Staff users do not see admin العودة action.
- No regression in tab switching, inbox loading, campaigns, and refresh actions.
- Lint/build passes for frontend.

## Validation steps
1. Login as admin.
2. Go to `/admin`.
3. Click `صندوق واتساب` in sidebar.
4. Confirm landing at staff inbox.
5. Confirm visible action/button/nav item to return to `/admin`.
6. Click it and verify dashboard opens.
7. Login as staff and verify no admin العودة action is shown.

## Output format requested from you
- Brief root-cause summary.
- Files changed.
- Patch summary.
- Manual test checklist with pass/fail.
