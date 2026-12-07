# Mavada SmartLock — User Guide (Estate Management & Tenants)

## 1. Portal 2: Landlord & Estate Management (`/management/login`)
Designed for **Organisation Owners**, **Estate Managers**, **Property Managers**, **Caretakers**, **Security Officers**, **Accountants**, and **Maintenance Technicians**.

- **Organisation Scope Switcher**: Users assigned to multiple estates/organisations can switch active scope in the sidebar; all estates, tenants, devices, incidents, invoices, and reports isolate strictly to the selected organisation.
- **Property Hierarchy (`Property Hierarchy`)**: Manage Estates → Buildings/Blocks → Floors → Units → Access Points and track occupancy (`occupied`, `vacant`, `reserved`, `maintenance`).
- **Tenants & Leases (`Tenants & Leases`)**: Register/invite tenants, manage lease start/end dates, transfer tenants between units, manage household members, and activate/suspend tenant access.
- **SmartLocks (`SmartLocks`)**: Inspect commissioned locks (`SIMULATED`), battery/connectivity status, installation details, replacement workflows, and run simulator telemetry events.
- **Access & Security (`Access & Security`)**:
  - Issue scoped permissions, bind users to devices, review unified access/failed/tamper logs, triage security incidents, approve emergency access overrides, and walk through the **7-Phase Signed Remote Command Workflow** (`Requested → Authorised → Sent → Acknowledged → Physically Confirmed (Simulated)`).
  - Note: `Sent` and `Acknowledged` confirm transport delivery only and never display a physically verified unlock.
- **Reports & Exports (`Reports & Exports`)**: Filter by date range and search term, view Device, Occupancy, Access History, Visitor, Security Incident, Maintenance, and (for Owners/Accountants) Revenue reports, and export CSV files.
- **Billing & Subscriptions (`Billing & Subscriptions`)**: Visible to Owners, Accountants, and Estate Managers. Displays contracted lock allocations, invoices, verified paid revenue, unverified manual deposits, and remaining outstanding balances.
- **Notification Center (Header Bell)**: View unread alerts and customize notification preferences and quiet hours.

## 2. Portal 3: Tenant Mobile-First PWA (`/tenant/login`)
- **My Locks & Simulated Access**: View assigned doors/gates, battery/connectivity status, and test simulated access confirmation.
- **Visitors (`Visitors`)**: Issue time-bounded visitor passes for permitted access points, revoke active passes immediately, and inspect visitor check-in history.
- **Support & Profile (`Support`, `Unit & Profile`)**: Submit maintenance or support tickets, manage household members, install the app as a mobile PWA, and manage Resident Notification Preferences.
