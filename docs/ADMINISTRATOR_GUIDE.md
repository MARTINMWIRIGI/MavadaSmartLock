# Mavada SmartLock — Super Admin & System Administrator Guide

## 1. Portal 1: Mavada Super Admin (`/admin/login`)
- **Global Governance**: Super Admins oversee all customer organisations, subscription tiers, platform-wide devices, global access security, audit trails, and reporting.
- **Account Provisioning (`Organisations & Provisioning`)**:
  - Create customer organisations and assign primary contacts.
  - Provision staff (`org_owner`, `estate_manager`, `property_manager`, `caretaker`, `security_officer`, `accountant`, `maintenance_technician`), `tenant`, or additional `super_admin` accounts strictly via server-side `/api/admin/provision-account`.
- **Subscriptions & Billing (`Subscriptions & Billing`)**:
  - Manage platform **Subscription Plans** (monthly base fee, included lock quota, per-lock overage fee).
  - Adjust **Customer Subscriptions**, **Subscription Statuses** (`trial`, `active`, `past_due`, `suspended`, `cancelled`), and **Lock Quantity Allocations** (with immutable `lock_quantity_records` history).
  - Issue **Commercial Invoices** and monitor **Verified Collected Revenue** vs **Recorded Unverified / Pending Callback** vs **Verified Outstanding Balance**.
  - Reconcile manual bank transfers/EFTs with a bank statement reference. Future M-Pesa C2B/STK transactions cannot be force-verified in the UI—they wait exclusively for an authenticated server callback to `/api/commercial/payments/callback/verify`.
- **Device Simulator & Security (`Device Simulator`, `Audit & Security`)**:
  - Commission, reassign, replace, and retire simulated lock devices across estates.
  - Monitor tamper alerts, failed access events, replay protection blocks, and signed remote command lifecycles.
- **Platform Reports & Notifications (`Reports & Exports`, Header Bell)**:
  - Filter across all organisations and custom date ranges, export CSV reports, and configure admin notification categories and quiet hours.
