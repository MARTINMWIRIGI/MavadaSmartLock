import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Cpu,
  Download,
  History,
  Receipt,
  Search,
  ShieldAlert,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { DEVICE_TYPE_LABELS } from '../../data/demoData';
import { fetchOperationalReports } from '../../services/commercialService';
import { downloadCsvFile } from '../../services/csvExport';
import type { ServiceAuthContext } from '../../services/propertyService';
import type {
  MaintenanceReportRow,
  OccupancyReportRow,
  OperationalReportsBundle,
  ReportCategoryTab,
  RevenueReportRow,
  SecurityIncidentRecord,
  SmartLockDevice,
  UnifiedAccessEvent,
  VisitorInvitationRecord,
} from '../../types/portal';
import { MetricCard, SectionCard } from '../ui/Card';
import { DataTable, TableColumn } from '../ui/DataTable';
import { TextInput } from '../ui/FormControls';
import { InlineNotice } from '../ui/ToastContainer';

interface OperationalReportsWorkspaceProps {
  scopeMode: 'global' | 'organisation';
  organisationId?: string;
  authCtx: ServiceAuthContext;
  canViewRevenueReport: boolean;
  onNotify: (payload: {
    tone: 'success' | 'info' | 'warning' | 'alert';
    title: string;
    message?: string;
  }) => void;
}

const REPORT_TABS: {
  id: ReportCategoryTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresRevenue?: boolean;
}[] = [
  { id: 'revenue', label: 'Revenue', icon: Receipt, requiresRevenue: true },
  { id: 'devices', label: 'Devices', icon: Cpu },
  { id: 'occupancy', label: 'Occupancy', icon: Building2 },
  { id: 'access_history', label: 'Access History', icon: History },
  { id: 'visitors', label: 'Visitors', icon: UserCheck },
  { id: 'security_incidents', label: 'Security Incidents', icon: ShieldAlert },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench },
];

export const OperationalReportsWorkspace: React.FC<OperationalReportsWorkspaceProps> = ({
  scopeMode,
  organisationId,
  authCtx,
  canViewRevenueReport,
  onNotify,
}) => {
  const isSuperAdmin = scopeMode === 'global';
  const visibleTabs = useMemo(
    () => REPORT_TABS.filter((t) => !t.requiresRevenue || canViewRevenueReport),
    [canViewRevenueReport]
  );

  const [activeReport, setActiveReport] = useState<ReportCategoryTab>(
    canViewRevenueReport ? 'revenue' : 'devices'
  );
  const [orgFilter, setOrgFilter] = useState<string>(organisationId ?? 'all');
  const [startDate, setStartDate] = useState('2026-11-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [search, setSearch] = useState('');
  const [bundle, setBundle] = useState<OperationalReportsBundle | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (activeReport === 'revenue' && !canViewRevenueReport) {
      setActiveReport('devices');
    }
  }, [activeReport, canViewRevenueReport]);

  const scopedOrg = useMemo(() => {
    if (!isSuperAdmin) return organisationId;
    return orgFilter === 'all' ? undefined : orgFilter;
  }, [isSuperAdmin, organisationId, orgFilter]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchOperationalReports(
        authCtx,
        {
          organisationId: scopedOrg,
          startDate,
          endDate,
          search,
        },
        isSuperAdmin
      );
      setBundle(data);
    } finally {
      setLoading(false);
    }
  }, [authCtx, scopedOrg, startDate, endDate, search, isSuperAdmin]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleExportCurrentCsv = () => {
    if (!bundle) return;
    const stamp = new Date().toISOString().slice(0, 10);

    if (activeReport === 'revenue') {
      downloadCsvFile(
        `mavada-revenue-report-${stamp}.csv`,
        [
          { header: 'Organisation', accessor: (r: RevenueReportRow) => r.organisationName },
          { header: 'Plan', accessor: (r) => r.planName },
          { header: 'Status', accessor: (r) => r.subscriptionStatus },
          { header: 'Invoices', accessor: (r) => r.invoiceCount },
          { header: 'Total Invoiced (KES)', accessor: (r) => r.totalInvoicedKes },
          { header: 'Verified Revenue (KES)', accessor: (r) => r.verifiedRevenueKes },
          { header: 'Recorded Unverified (KES)', accessor: (r) => r.recordedUnverifiedKes },
          { header: 'Outstanding Balance (KES)', accessor: (r) => r.outstandingBalanceKes },
        ],
        bundle.revenueRows
      );
    } else if (activeReport === 'devices') {
      downloadCsvFile(
        `mavada-device-report-${stamp}.csv`,
        [
          { header: 'Device ID', accessor: (d: SmartLockDevice) => d.id },
          { header: 'Serial Number', accessor: (d) => d.serialNumber },
          { header: 'Category', accessor: (d) => DEVICE_TYPE_LABELS[d.deviceType] },
          { header: 'Access Point', accessor: (d) => d.accessPointName },
          { header: 'Connectivity', accessor: (d) => d.connectivity },
          { header: 'Battery %', accessor: (d) => d.batteryPercent ?? 'Mains' },
          { header: 'Firmware', accessor: (d) => d.firmwareVersion },
          { header: 'Maintenance', accessor: (d) => d.maintenanceStatus ?? 'operational' },
          { header: 'Simulation Tag', accessor: (d) => d.simulationTag },
        ],
        bundle.deviceRows
      );
    } else if (activeReport === 'occupancy') {
      downloadCsvFile(
        `mavada-occupancy-report-${stamp}.csv`,
        [
          { header: 'Organisation', accessor: (o: OccupancyReportRow) => o.organisationName },
          { header: 'Estate', accessor: (o) => o.estateName },
          { header: 'Buildings', accessor: (o) => o.buildingCount },
          { header: 'Total Units', accessor: (o) => o.totalUnits },
          { header: 'Occupied', accessor: (o) => o.occupiedUnits },
          { header: 'Vacant', accessor: (o) => o.vacantUnits },
          { header: 'Maintenance', accessor: (o) => o.maintenanceUnits },
          { header: 'Occupancy %', accessor: (o) => `${o.occupancyRatePct}%` },
        ],
        bundle.occupancyRows
      );
    } else if (activeReport === 'access_history') {
      downloadCsvFile(
        `mavada-access-history-report-${stamp}.csv`,
        [
          { header: 'Timestamp', accessor: (e: UnifiedAccessEvent) => e.occurredAt },
          { header: 'Device ID', accessor: (e) => e.deviceId },
          { header: 'Access Point', accessor: (e) => e.accessPointName },
          { header: 'Actor', accessor: (e) => e.actorName },
          { header: 'Actor Type', accessor: (e) => e.actorType },
          { header: 'Outcome', accessor: (e) => e.outcome },
          { header: 'Method', accessor: (e) => e.method },
          { header: 'Simulation', accessor: (e) => e.simulationLabel },
        ],
        bundle.accessRows
      );
    } else if (activeReport === 'visitors') {
      downloadCsvFile(
        `mavada-visitor-report-${stamp}.csv`,
        [
          { header: 'Visitor', accessor: (v: VisitorInvitationRecord) => v.visitorName },
          { header: 'Phone', accessor: (v) => v.visitorPhone },
          { header: 'Access Scope', accessor: (v) => v.accessPointLabel },
          { header: 'Valid From', accessor: (v) => v.validFrom },
          { header: 'Valid Until', accessor: (v) => v.validUntil },
          { header: 'Status', accessor: (v) => v.status },
        ],
        bundle.visitorInvitations
      );
    } else if (activeReport === 'security_incidents') {
      downloadCsvFile(
        `mavada-security-incident-report-${stamp}.csv`,
        [
          { header: 'Incident ID', accessor: (i: SecurityIncidentRecord) => i.id },
          { header: 'Estate', accessor: (i) => i.estateName },
          { header: 'Device', accessor: (i) => i.deviceId },
          { header: 'Type', accessor: (i) => i.incidentType },
          { header: 'Severity', accessor: (i) => i.severity },
          { header: 'Title', accessor: (i) => i.title },
          { header: 'Status', accessor: (i) => i.status },
          { header: 'Created', accessor: (i) => i.createdAt },
        ],
        bundle.incidentRows
      );
    } else {
      downloadCsvFile(
        `mavada-maintenance-report-${stamp}.csv`,
        [
          { header: 'Reference', accessor: (m: MaintenanceReportRow) => m.id },
          { header: 'Source', accessor: (m) => m.sourceType },
          { header: 'Organisation', accessor: (m) => m.organisationName },
          { header: 'Location', accessor: (m) => m.locationLabel },
          { header: 'Subject', accessor: (m) => m.subject },
          { header: 'Priority', accessor: (m) => m.priority },
          { header: 'Status', accessor: (m) => m.status },
          { header: 'Reported At', accessor: (m) => m.reportedAt },
        ],
        bundle.maintenanceRows
      );
    }

    onNotify({
      tone: 'success',
      title: 'CSV Report Exported',
      message: `Downloaded ${activeReport.replace('_', ' ')} report (${startDate} to ${endDate}).`,
    });
  };

  const revenueColumns: TableColumn<RevenueReportRow>[] = [
    {
      key: 'org',
      header: 'Organisation',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.organisationName}</p>
          <p className="text-xs text-slate-500">
            {r.planName} · {r.subscriptionStatus}
          </p>
        </div>
      ),
    },
    {
      key: 'inv',
      header: 'Invoiced',
      align: 'right',
      render: (r) => (
        <span className="font-mono tabular-nums">KES {r.totalInvoicedKes.toLocaleString()}</span>
      ),
    },
    {
      key: 'ver',
      header: 'Verified Revenue',
      align: 'right',
      render: (r) => (
        <span className="font-mono tabular-nums font-semibold text-emerald-700">
          KES {r.verifiedRevenueKes.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'unver',
      header: 'Recorded Unverified',
      align: 'right',
      render: (r) => (
        <span className="font-mono tabular-nums text-amber-700">
          KES {r.recordedUnverifiedKes.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'bal',
      header: 'Outstanding',
      align: 'right',
      render: (r) => (
        <span className="font-mono tabular-nums font-semibold text-slate-900">
          KES {r.outstandingBalanceKes.toLocaleString()}
        </span>
      ),
    },
  ];

  const occupancyColumns: TableColumn<OccupancyReportRow>[] = [
    {
      key: 'est',
      header: 'Estate',
      render: (o) => (
        <div>
          <p className="font-medium text-slate-900">{o.estateName}</p>
          <p className="text-xs text-slate-500">
            {o.organisationName} · {o.buildingCount} buildings
          </p>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Total Units',
      align: 'right',
      render: (o) => <span className="font-mono tabular-nums">{o.totalUnits}</span>,
    },
    {
      key: 'occ',
      header: 'Occupied',
      align: 'right',
      render: (o) => <span className="font-mono tabular-nums text-emerald-700">{o.occupiedUnits}</span>,
    },
    {
      key: 'vac',
      header: 'Vacant / Reserved',
      align: 'right',
      render: (o) => (
        <span className="font-mono tabular-nums text-slate-600">
          {o.vacantUnits} / {o.reservedUnits}
        </span>
      ),
    },
    {
      key: 'rate',
      header: 'Occupancy Rate',
      align: 'right',
      render: (o) => (
        <span className="font-mono tabular-nums font-semibold text-slate-900">
          {o.occupancyRatePct}%
        </span>
      ),
    },
  ];

  const deviceColumns: TableColumn<SmartLockDevice>[] = [
    {
      key: 'id',
      header: 'Device',
      render: (d) => (
        <div>
          <p className="font-mono font-semibold text-slate-900">{d.id}</p>
          <p className="text-xs text-slate-500">
            {DEVICE_TYPE_LABELS[d.deviceType]} · {d.simulationTag}
          </p>
        </div>
      ),
    },
    {
      key: 'loc',
      header: 'Access Point',
      render: (d) => (
        <div>
          <p className="text-slate-900">{d.accessPointName}</p>
          <p className="text-xs text-slate-500">{d.estateName}</p>
        </div>
      ),
    },
    {
      key: 'conn',
      header: 'Connectivity',
      render: (d) => <span className="text-xs text-slate-700">{d.connectivity}</span>,
    },
    {
      key: 'bat',
      header: 'Power',
      align: 'right',
      render: (d) => (
        <span className="font-mono text-xs tabular-nums">
          {d.batteryPercent !== null ? `${d.batteryPercent}%` : 'Mains'}
        </span>
      ),
    },
    {
      key: 'maint',
      header: 'Maintenance',
      render: (d) => (
        <span className="text-xs capitalize text-slate-700">
          {(d.maintenanceStatus ?? 'operational').replace(/_/g, ' ')}
        </span>
      ),
    },
  ];

  const maintenanceColumns: TableColumn<MaintenanceReportRow>[] = [
    {
      key: 'id',
      header: 'Item',
      render: (m) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">{m.id}</p>
          <p className="text-xs text-slate-500">
            {m.sourceType === 'resident_request' ? 'Resident Ticket' : 'Device Health'}
          </p>
        </div>
      ),
    },
    {
      key: 'loc',
      header: 'Location',
      render: (m) => (
        <div>
          <p className="font-medium text-slate-900">{m.locationLabel}</p>
          <p className="text-xs text-slate-500">{m.organisationName}</p>
        </div>
      ),
    },
    { key: 'subj', header: 'Issue', render: (m) => <span className="text-slate-800">{m.subject}</span> },
    {
      key: 'prio',
      header: 'Priority',
      render: (m) => <span className="text-xs capitalize text-slate-700">{m.priority}</span>,
    },
    {
      key: 'stat',
      header: 'Status',
      render: (m) => (
        <span className="text-xs font-medium capitalize text-slate-800">
          {m.status.replace(/_/g, ' ')}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {visibleTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeReport === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveReport(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleExportCurrentCsv}
            disabled={!bundle}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0A192F] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <TextInput
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter report records..."
              className="pl-9 min-h-[38px]"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="rep-start" className="text-xs text-slate-500 shrink-0">
              From
            </label>
            <TextInput
              id="rep-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-[38px]"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="rep-end" className="text-xs text-slate-500 shrink-0">
              To
            </label>
            <TextInput
              id="rep-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-h-[38px]"
            />
          </div>
          {isSuperAdmin && bundle ? (
            <select
              aria-label="Filter report organisation"
              value={orgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
            >
              <option value="all">All Organisations</option>
              {bundle.organisations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center text-xs text-slate-500">
              Scoped to active organisation · Role enforced
            </div>
          )}
        </div>
      </div>

      {!canViewRevenueReport && (
        <InlineNotice
          tone="info"
          title="Role-Filtered Reporting"
          message="Financial revenue ledgers are restricted to Organisation Owner, Accountant, and Mavada Super Admin roles."
        />
      )}

      {loading && !bundle ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
          Compiling report metrics...
        </div>
      ) : (
        bundle && (
          <>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Devices in Scope"
                value={bundle.deviceRows.length}
                detail="All simulated hardware tagged SIMULATED"
              />
              <MetricCard
                label="Estates Tracked"
                value={bundle.occupancyRows.length}
                detail={`${bundle.occupancyRows.reduce((a, o) => a + o.occupiedUnits, 0)} occupied units`}
              />
              <MetricCard
                label="Access & Visitor Records"
                value={bundle.accessRows.length + bundle.visitorInvitations.length}
                detail={`${bundle.visitorInvitations.length} passes · ${bundle.accessRows.length} events`}
              />
              <MetricCard
                label="Incidents & Maintenance"
                value={bundle.incidentRows.length + bundle.maintenanceRows.length}
                detail={`${bundle.incidentRows.filter((i) => i.status !== 'resolved').length} open incidents`}
                tone="alert"
              />
            </section>

            {activeReport === 'revenue' && canViewRevenueReport && (
              <SectionCard
                title="Revenue & Billing Reconciliation Report"
                description={`Period ${startDate} to ${endDate}. Distinguishes verified revenue from recorded unverified amounts.`}
                noPadding
              >
                <DataTable
                  columns={revenueColumns}
                  rows={bundle.revenueRows}
                  rowKey={(r) => r.organisationId}
                />
              </SectionCard>
            )}

            {activeReport === 'devices' && (
              <SectionCard
                title="SmartLock Fleet & Health Report (Simulated Hardware)"
                description="Inventory, connectivity, battery levels, and maintenance status across device categories."
                noPadding
              >
                <DataTable
                  columns={deviceColumns}
                  rows={bundle.deviceRows}
                  rowKey={(d) => d.id}
                />
              </SectionCard>
            )}

            {activeReport === 'occupancy' && (
              <SectionCard
                title="Property & Unit Occupancy Report"
                description="Live estate, building, and unit occupancy breakdown."
                noPadding
              >
                <DataTable
                  columns={occupancyColumns}
                  rows={bundle.occupancyRows}
                  rowKey={(o) => o.estateId}
                />
              </SectionCard>
            )}

            {activeReport === 'access_history' && (
              <SectionCard
                title="Access History Report (Simulated Events)"
                description={`Filtered unified access, remote command, and denial events (${startDate} → ${endDate}).`}
                noPadding
              >
                <div className="divide-y divide-slate-100">
                  {bundle.accessRows.length === 0 ? (
                    <p className="px-5 py-8 text-center text-xs text-slate-500">
                      No access events match the selected date range and filter.
                    </p>
                  ) : (
                    bundle.accessRows.map((evt) => (
                      <div
                        key={evt.id}
                        className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            {evt.actorName} ({evt.actorType}) · {evt.accessPointName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {evt.deviceId} · {evt.method} · {evt.simulationLabel}
                          </p>
                        </div>
                        <div className="text-xs sm:text-right">
                          <p className="font-semibold capitalize text-slate-800">
                            {evt.outcome.replace(/_/g, ' ')}
                          </p>
                          <p className="font-mono tabular-nums text-slate-500">{evt.occurredAt}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </SectionCard>
            )}

            {activeReport === 'visitors' && (
              <SectionCard
                title="Visitor Pass & Gate Check-In Report"
                description={`${bundle.visitorInvitations.length} invitations · ${bundle.visitorEvents.length} simulated check-in events`}
                noPadding
              >
                <div className="divide-y divide-slate-100">
                  {bundle.visitorInvitations.length === 0 ? (
                    <p className="px-5 py-8 text-center text-xs text-slate-500">
                      No visitor records in selected window.
                    </p>
                  ) : (
                    bundle.visitorInvitations.map((v) => (
                      <div
                        key={v.id}
                        className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            {v.visitorName} · {v.visitorPhone}
                          </p>
                          <p className="text-xs text-slate-500">{v.accessPointLabel}</p>
                        </div>
                        <div className="text-xs sm:text-right">
                          <p className="font-semibold capitalize text-slate-800">{v.status}</p>
                          <p className="font-mono tabular-nums text-slate-500">
                            {v.validFrom.replace('T', ' ')} → {v.validUntil.replace('T', ' ')}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </SectionCard>
            )}

            {activeReport === 'security_incidents' && (
              <SectionCard
                title="Security Incident Report"
                description="Tamper alerts, safety interlock holds, replay attempts, and triage statuses."
                noPadding
              >
                <div className="divide-y divide-slate-100">
                  {bundle.incidentRows.length === 0 ? (
                    <p className="px-5 py-8 text-center text-xs text-slate-500">
                      No security incidents match your filters.
                    </p>
                  ) : (
                    bundle.incidentRows.map((inc) => (
                      <div
                        key={inc.id}
                        className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-xs font-mono text-slate-500">
                            {inc.id} · {inc.deviceId} · {inc.severity.toUpperCase()}
                          </p>
                          <p className="mt-0.5 text-sm font-semibold text-slate-900">{inc.title}</p>
                          <p className="text-xs text-slate-600">{inc.summary}</p>
                        </div>
                        <div className="text-xs sm:text-right">
                          <p className="font-semibold capitalize text-slate-800">{inc.status}</p>
                          <p className="font-mono tabular-nums text-slate-500">{inc.createdAt}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </SectionCard>
            )}

            {activeReport === 'maintenance' && (
              <SectionCard
                title="Maintenance & Device Health Report"
                description="Combined resident maintenance tickets and hardware health alerts."
                noPadding
              >
                <DataTable
                  columns={maintenanceColumns}
                  rows={bundle.maintenanceRows}
                  rowKey={(m) => m.id}
                  emptyMessage="No open maintenance items for the selected scope."
                />
              </SectionCard>
            )}
          </>
        )
      )}
    </div>
  );
};
