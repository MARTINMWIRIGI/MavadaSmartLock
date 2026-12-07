import React, { useMemo, useState } from 'react';
import {
  Building2,
  DoorClosed,
  Edit3,
  Layers,
  MapPin,
  Plus,
  Search,
} from 'lucide-react';
import { DEVICE_TYPE_LABELS } from '../../data/demoData';
import {
  createAccessPoint,
  createBuilding,
  createEstate,
  createFloor,
  createUnit,
  ServiceAuthContext,
  updateBuilding,
  updateEstate,
  updateFloor,
  updateUnit,
} from '../../services/propertyService';
import type {
  AccessPoint,
  BuildingBlock,
  DeviceType,
  Estate,
  FloorLevel,
  OccupancyStatus,
  PropertyUnit,
  PropertyWorkspaceData,
  SmartLockDevice,
} from '../../types/portal';
import { SectionCard } from '../ui/Card';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface PropertyHierarchyViewProps {
  workspace: PropertyWorkspaceData;
  devices: SmartLockDevice[];
  authCtx: ServiceAuthContext;
  canManageEstates: boolean;
  canManageUnits: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (payload: { tone: 'success' | 'info' | 'warning' | 'alert'; title: string; message?: string }) => void;
}

const OCCUPANCY_LABELS: Record<OccupancyStatus, string> = {
  vacant: 'Vacant',
  occupied: 'Occupied',
  reserved: 'Reserved',
  maintenance: 'Maintenance',
};

const OCCUPANCY_TEXT_COLOR: Record<OccupancyStatus, string> = {
  vacant: 'text-emerald-700',
  occupied: 'text-blue-700',
  reserved: 'text-amber-700',
  maintenance: 'text-red-700',
};

export const PropertyHierarchyView: React.FC<PropertyHierarchyViewProps> = ({
  workspace,
  devices,
  authCtx,
  canManageEstates,
  canManageUnits,
  onRefresh,
  onNotify,
}) => {
  const { organisation, estates, buildings, floors, units, accessPoints } = workspace;

  const [searchQuery, setSearchQuery] = useState('');
  const [estateFilter, setEstateFilter] = useState<string>('all');
  const [occupancyFilter, setOccupancyFilter] = useState<'all' | OccupancyStatus>('all');

  // Estate Modal
  const [estateModalOpen, setEstateModalOpen] = useState(false);
  const [editingEstate, setEditingEstate] = useState<Estate | null>(null);
  const [estName, setEstName] = useState('');
  const [estLocation, setEstLocation] = useState('');
  const [estDescription, setEstDescription] = useState('');

  // Building Modal
  const [buildingModalOpen, setBuildingModalOpen] = useState(false);
  const [editingBuilding, setEditingBuilding] = useState<BuildingBlock | null>(null);
  const [bldEstateId, setBldEstateId] = useState('');
  const [bldName, setBldName] = useState('');
  const [bldCode, setBldCode] = useState('');

  // Floor Modal
  const [floorModalOpen, setFloorModalOpen] = useState(false);
  const [editingFloor, setEditingFloor] = useState<FloorLevel | null>(null);
  const [flrEstateId, setFlrEstateId] = useState('');
  const [flrBuildingId, setFlrBuildingId] = useState('');
  const [flrLabel, setFlrLabel] = useState('');
  const [flrLevelNum, setFlrLevelNum] = useState('0');

  // Unit Modal
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<PropertyUnit | null>(null);
  const [unitEstateId, setUnitEstateId] = useState('');
  const [unitBuildingId, setUnitBuildingId] = useState('');
  const [unitFloorId, setUnitFloorId] = useState('');
  const [unitCode, setUnitCode] = useState('');
  const [unitType, setUnitType] = useState<'Residential Apartment' | 'Commercial Office'>(
    'Residential Apartment'
  );
  const [unitOccupancy, setUnitOccupancy] = useState<OccupancyStatus>('vacant');

  // Access Point Modal
  const [apModalOpen, setApModalOpen] = useState(false);
  const [apEstateId, setApEstateId] = useState('');
  const [apBuildingId, setApBuildingId] = useState('');
  const [apUnitId, setApUnitId] = useState('');
  const [apName, setApName] = useState('');
  const [apType, setApType] = useState<DeviceType>('apartment_door');
  const [apInterlock, setApInterlock] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredEstates = useMemo(() => {
    return estates.filter((est) => {
      if (estateFilter !== 'all' && est.id !== estateFilter) return false;
      if (!normalizedQuery) return true;
      const estMatch =
        est.name.toLowerCase().includes(normalizedQuery) ||
        est.location.toLowerCase().includes(normalizedQuery);
      const bldMatch = buildings.some(
        (b) => b.estateId === est.id && b.name.toLowerCase().includes(normalizedQuery)
      );
      const unitMatch = units.some(
        (u) =>
          u.estateId === est.id &&
          (u.unitCode.toLowerCase().includes(normalizedQuery) ||
            (u.tenantName ?? '').toLowerCase().includes(normalizedQuery))
      );
      const apMatch = accessPoints.some(
        (ap) => ap.estateId === est.id && ap.name.toLowerCase().includes(normalizedQuery)
      );
      return estMatch || bldMatch || unitMatch || apMatch;
    });
  }, [estates, buildings, units, accessPoints, estateFilter, normalizedQuery]);

  const matchingUnitsCount = useMemo(() => {
    return units.filter((u) => {
      if (estateFilter !== 'all' && u.estateId !== estateFilter) return false;
      if (occupancyFilter !== 'all' && u.occupancyStatus !== occupancyFilter) return false;
      if (!normalizedQuery) return true;
      return (
        u.unitCode.toLowerCase().includes(normalizedQuery) ||
        (u.tenantName ?? '').toLowerCase().includes(normalizedQuery)
      );
    }).length;
  }, [units, estateFilter, occupancyFilter, normalizedQuery]);

  const openCreateEstate = () => {
    setEditingEstate(null);
    setEstName('');
    setEstLocation('');
    setEstDescription('');
    setModalError(null);
    setEstateModalOpen(true);
  };

  const openEditEstate = (estate: Estate) => {
    setEditingEstate(estate);
    setEstName(estate.name);
    setEstLocation(estate.location);
    setEstDescription(estate.description ?? '');
    setModalError(null);
    setEstateModalOpen(true);
  };

  const handleSaveEstate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (estName.trim().length < 2) {
      setModalError('Estate name must be at least 2 characters.');
      return;
    }
    setModalError(null);
    setSubmitting(true);
    try {
      if (editingEstate) {
        await updateEstate(authCtx, {
          id: editingEstate.id,
          organisationId: organisation.id,
          name: estName.trim(),
          location: estLocation.trim(),
          description: estDescription.trim() || undefined,
        });
        onNotify({ tone: 'success', title: 'Estate Updated', message: `${estName.trim()} saved.` });
      } else {
        await createEstate(authCtx, {
          organisationId: organisation.id,
          name: estName.trim(),
          location: estLocation.trim(),
          description: estDescription.trim() || undefined,
        });
        onNotify({ tone: 'success', title: 'Estate Created', message: `${estName.trim()} added to ${organisation.name}.` });
      }
      await onRefresh();
      setEstateModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save estate.');
    } finally {
      setSubmitting(false);
    }
  };

  const openCreateBuilding = (defaultEstateId?: string) => {
    const firstEstateId = defaultEstateId ?? estates[0]?.id ?? '';
    setEditingBuilding(null);
    setBldEstateId(firstEstateId);
    setBldName('');
    setBldCode('');
    setModalError(null);
    setBuildingModalOpen(true);
  };

  const openEditBuilding = (bld: BuildingBlock) => {
    setEditingBuilding(bld);
    setBldEstateId(bld.estateId);
    setBldName(bld.name);
    setBldCode(bld.code ?? '');
    setModalError(null);
    setBuildingModalOpen(true);
  };

  const handleSaveBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bldEstateId || !bldName.trim()) {
      setModalError('Select an estate and enter a building/block name.');
      return;
    }
    setModalError(null);
    setSubmitting(true);
    try {
      if (editingBuilding) {
        await updateBuilding(authCtx, {
          id: editingBuilding.id,
          organisationId: organisation.id,
          name: bldName.trim(),
          code: bldCode.trim() || undefined,
        });
        onNotify({ tone: 'success', title: 'Building Updated', message: bldName.trim() });
      } else {
        await createBuilding(authCtx, {
          organisationId: organisation.id,
          estateId: bldEstateId,
          name: bldName.trim(),
          code: bldCode.trim() || undefined,
        });
        onNotify({ tone: 'success', title: 'Building Added', message: bldName.trim() });
      }
      await onRefresh();
      setBuildingModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save building.');
    } finally {
      setSubmitting(false);
    }
  };

  const openCreateFloor = (defaultEstateId?: string, defaultBuildingId?: string) => {
    const estId = defaultEstateId ?? estates[0]?.id ?? '';
    const bld =
      defaultBuildingId ?? buildings.find((b) => b.estateId === estId)?.id ?? buildings[0]?.id ?? '';
    setEditingFloor(null);
    setFlrEstateId(estId);
    setFlrBuildingId(bld);
    setFlrLabel('');
    setFlrLevelNum('1');
    setModalError(null);
    setFloorModalOpen(true);
  };

  const openEditFloor = (flr: FloorLevel) => {
    setEditingFloor(flr);
    setFlrEstateId(flr.estateId);
    setFlrBuildingId(flr.buildingId);
    setFlrLabel(flr.label);
    setFlrLevelNum(String(flr.levelNumber));
    setModalError(null);
    setFloorModalOpen(true);
  };

  const handleSaveFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    const levelNumber = Number(flrLevelNum);
    if (!flrBuildingId || !flrLabel.trim() || Number.isNaN(levelNumber)) {
      setModalError('Select a building and provide a floor label and valid level number.');
      return;
    }
    setModalError(null);
    setSubmitting(true);
    try {
      if (editingFloor) {
        await updateFloor(authCtx, {
          id: editingFloor.id,
          organisationId: organisation.id,
          label: flrLabel.trim(),
          levelNumber,
        });
        onNotify({ tone: 'success', title: 'Floor Updated', message: flrLabel.trim() });
      } else {
        await createFloor(authCtx, {
          organisationId: organisation.id,
          estateId: flrEstateId,
          buildingId: flrBuildingId,
          label: flrLabel.trim(),
          levelNumber,
        });
        onNotify({ tone: 'success', title: 'Floor Added', message: flrLabel.trim() });
      }
      await onRefresh();
      setFloorModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save floor.');
    } finally {
      setSubmitting(false);
    }
  };

  const openCreateUnit = (
    defaultEstateId?: string,
    defaultBuildingId?: string,
    defaultFloorId?: string
  ) => {
    const estId = defaultEstateId ?? estates[0]?.id ?? '';
    const bldId =
      defaultBuildingId ?? buildings.find((b) => b.estateId === estId)?.id ?? '';
    const flrId =
      defaultFloorId ?? floors.find((f) => f.buildingId === bldId)?.id ?? '';
    setEditingUnit(null);
    setUnitEstateId(estId);
    setUnitBuildingId(bldId);
    setUnitFloorId(flrId);
    setUnitCode('');
    setUnitType('Residential Apartment');
    setUnitOccupancy('vacant');
    setModalError(null);
    setUnitModalOpen(true);
  };

  const openEditUnit = (unit: PropertyUnit) => {
    setEditingUnit(unit);
    setUnitEstateId(unit.estateId);
    setUnitBuildingId(unit.buildingId);
    setUnitFloorId(unit.floorId);
    setUnitCode(unit.unitCode);
    setUnitType(unit.unitType);
    setUnitOccupancy(unit.occupancyStatus);
    setModalError(null);
    setUnitModalOpen(true);
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitCode.trim()) {
      setModalError('Unit code is required (e.g. Unit B-405).');
      return;
    }
    if (!editingUnit && (!unitEstateId || !unitBuildingId || !unitFloorId)) {
      setModalError('Select Estate, Building, and Floor before creating a unit.');
      return;
    }
    setModalError(null);
    setSubmitting(true);
    try {
      if (editingUnit) {
        await updateUnit(authCtx, {
          id: editingUnit.id,
          organisationId: organisation.id,
          unitCode: unitCode.trim(),
          unitType,
          occupancyStatus: unitOccupancy,
        });
        onNotify({
          tone: 'success',
          title: 'Unit Updated',
          message: `${unitCode.trim()} is now ${OCCUPANCY_LABELS[unitOccupancy]}.`,
        });
      } else {
        await createUnit(authCtx, {
          organisationId: organisation.id,
          estateId: unitEstateId,
          buildingId: unitBuildingId,
          floorId: unitFloorId,
          unitCode: unitCode.trim(),
          unitType,
          occupancyStatus: unitOccupancy,
        });
        onNotify({
          tone: 'success',
          title: 'Unit Created',
          message: `${unitCode.trim()} added.`,
        });
      }
      await onRefresh();
      setUnitModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save unit.');
    } finally {
      setSubmitting(false);
    }
  };

  const openCreateAccessPoint = (
    defaultEstateId?: string,
    defaultBuildingId?: string,
    defaultUnitId?: string
  ) => {
    const estId = defaultEstateId ?? estates[0]?.id ?? '';
    setApEstateId(estId);
    setApBuildingId(defaultBuildingId ?? '');
    setApUnitId(defaultUnitId ?? '');
    setApName('');
    setApType(defaultUnitId ? 'apartment_door' : 'shared_entrance');
    setApInterlock(false);
    setModalError(null);
    setApModalOpen(true);
  };

  const handleCreateAccessPoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apEstateId || apName.trim().length < 2) {
      setModalError('Select an estate and enter an access point name.');
      return;
    }
    const targetUnit = units.find((u) => u.id === apUnitId);
    setModalError(null);
    setSubmitting(true);
    try {
      await createAccessPoint(authCtx, {
        organisationId: organisation.id,
        estateId: apEstateId,
        buildingId: targetUnit?.buildingId || apBuildingId || undefined,
        floorId: targetUnit?.floorId || undefined,
        unitId: apUnitId || undefined,
        name: apName.trim(),
        deviceType: apType,
        requiresSafetyInterlock: apType === 'estate_gate' ? true : apInterlock,
      });
      onNotify({
        tone: 'success',
        title: 'Access Point Created',
        message: `${apName.trim()} registered under ${organisation.name}.`,
      });
      await onRefresh();
      setApModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to create access point.');
    } finally {
      setSubmitting(false);
    }
  };

  const unitBuildingOptions = buildings.filter((b) => b.estateId === unitEstateId);
  const unitFloorOptions = floors.filter((f) => f.buildingId === unitBuildingId);
  const floorBuildingOptions = buildings.filter((b) => b.estateId === flrEstateId);
  const apBuildingOptions = buildings.filter((b) => b.estateId === apEstateId);
  const apUnitOptions = units.filter(
    (u) => u.estateId === apEstateId && (!apBuildingId || u.buildingId === apBuildingId)
  );

  return (
    <div className="space-y-6">
      <SectionCard
        title="Property Hierarchy & Access Point Explorer"
        description={`Organisation: ${organisation.name} → Estate → Building/Block → Floor → Unit → Access Point`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canManageEstates && (
              <button
                type="button"
                onClick={openCreateEstate}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0A192F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#112442] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New Estate</span>
              </button>
            )}
            {canManageUnits && (
              <>
                <button
                  type="button"
                  onClick={() => openCreateBuilding()}
                  disabled={estates.length === 0}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Building</span>
                </button>
                <button
                  type="button"
                  onClick={() => openCreateFloor()}
                  disabled={buildings.length === 0}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Floor</span>
                </button>
                <button
                  type="button"
                  onClick={() => openCreateUnit()}
                  disabled={floors.length === 0}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unit</span>
                </button>
              </>
            )}
            {canManageEstates && (
              <button
                type="button"
                onClick={() => openCreateAccessPoint()}
                disabled={estates.length === 0}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <DoorClosed className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Access Point</span>
              </button>
            )}
          </div>
        }
      >
        {/* Search & Filter Controls */}
        <div className="mb-5 grid grid-cols-1 gap-3 border-b border-slate-200 pb-5 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <TextInput
              type="search"
              aria-label="Search estates, buildings, units, tenants, or access points"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search estates, blocks, unit codes, tenants, gates..."
              className="pl-9 min-h-[40px]"
            />
          </div>
          <div className="md:col-span-3">
            <SelectInput
              aria-label="Filter by estate"
              value={estateFilter}
              onChange={(e) => setEstateFilter(e.target.value)}
              className="min-h-[40px]"
            >
              <option value="all">All Estates ({estates.length})</option>
              {estates.map((est) => (
                <option key={est.id} value={est.id}>
                  {est.name}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="md:col-span-2">
            <SelectInput
              aria-label="Filter by unit occupancy"
              value={occupancyFilter}
              onChange={(e) => setOccupancyFilter(e.target.value as 'all' | OccupancyStatus)}
              className="min-h-[40px]"
            >
              <option value="all">All Occupancy</option>
              <option value="occupied">Occupied</option>
              <option value="vacant">Vacant</option>
              <option value="reserved">Reserved</option>
              <option value="maintenance">Maintenance</option>
            </SelectInput>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 md:col-span-2 md:justify-end">
            <span className="tabular-nums">{matchingUnitsCount} units matched</span>
            {(searchQuery || estateFilter !== 'all' || occupancyFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setEstateFilter('all');
                  setOccupancyFilter('all');
                }}
                className="font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Hierarchy List */}
        {filteredEstates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center">
            <p className="font-display text-sm font-semibold text-slate-900">
              No matching estates or properties
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your search filters or create a new estate for {organisation.name}.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredEstates.map((estate) => {
              const estBuildings = buildings.filter((b) => b.estateId === estate.id);
              const estateAccessPoints = accessPoints.filter(
                (ap) => ap.estateId === estate.id && !ap.buildingId && !ap.unitId
              );

              return (
                <article
                  key={estate.id}
                  className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                >
                  <div className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-blue-700 font-medium">
                        <span>{organisation.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-500 font-normal">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {estate.location || 'Location not specified'}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
                        {estate.name}
                      </h3>
                      {estate.description && (
                        <p className="mt-0.5 text-xs text-slate-500">{estate.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className="mr-2 text-xs text-slate-600 tabular-nums">
                        {estate.buildingCount} buildings · {estate.occupiedUnits}/{estate.unitCount}{' '}
                        occupied
                      </span>
                      {canManageEstates && (
                        <button
                          type="button"
                          onClick={() => openEditEstate(estate)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      )}
                      {canManageUnits && (
                        <button
                          type="button"
                          onClick={() => openCreateBuilding(estate.id)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Block</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    {/* Estate Perimeter / Gate Access Points */}
                    {estateAccessPoints.length > 0 && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                        <p className="text-xs font-semibold text-slate-700">
                          Perimeter &amp; Gate Access Points
                        </p>
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {estateAccessPoints.map((ap) => {
                            const dev = devices.find((d) => d.accessPointId === ap.id);
                            return (
                              <div
                                key={ap.id}
                                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                              >
                                <div>
                                  <p className="font-medium text-slate-900">{ap.name}</p>
                                  <p className="text-slate-500">
                                    {DEVICE_TYPE_LABELS[ap.deviceType]}
                                    {ap.requiresSafetyInterlock ? ' · Interlock Enabled' : ''}
                                  </p>
                                </div>
                                <span className="font-mono text-[11px] text-slate-600">
                                  {dev ? `${dev.id} (${dev.simulationTag})` : 'Unassigned'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Buildings inside Estate */}
                    {estBuildings.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No buildings or blocks added to this estate yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {estBuildings.map((bld) => {
                          const bldFloors = floors.filter((f) => f.buildingId === bld.id);
                          const sharedBldAccessPoints = accessPoints.filter(
                            (ap) => ap.buildingId === bld.id && !ap.unitId
                          );

                          return (
                            <div
                              key={bld.id}
                              className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <Building2 className="h-4 w-4 text-blue-700" aria-hidden="true" />
                                    <h4 className="font-display text-sm font-semibold text-slate-900">
                                      {bld.name}
                                    </h4>
                                    {bld.code && (
                                      <span className="font-mono text-[11px] text-slate-500">
                                        {bld.code}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                                    {bld.floors} floors · {bld.units} units
                                  </p>
                                </div>
                                {canManageUnits && (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openEditBuilding(bld)}
                                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openCreateFloor(estate.id, bld.id)}
                                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-slate-50 cursor-pointer"
                                    >
                                      + Floor
                                    </button>
                                  </div>
                                )}
                              </div>

                              {sharedBldAccessPoints.length > 0 && (
                                <div className="mt-2.5 space-y-1">
                                  {sharedBldAccessPoints.map((ap) => (
                                    <p key={ap.id} className="text-xs text-slate-600">
                                      Shared Entrance: <span className="font-medium">{ap.name}</span>
                                    </p>
                                  ))}
                                </div>
                              )}

                              <div className="mt-3 space-y-2.5">
                                {bldFloors.length === 0 ? (
                                  <p className="text-xs text-slate-500">No floors defined yet.</p>
                                ) : (
                                  bldFloors.map((flr) => {
                                    const flrUnits = units.filter((u) => {
                                      if (u.floorId !== flr.id) return false;
                                      if (
                                        occupancyFilter !== 'all' &&
                                        u.occupancyStatus !== occupancyFilter
                                      ) {
                                        return false;
                                      }
                                      if (
                                        normalizedQuery &&
                                        !u.unitCode.toLowerCase().includes(normalizedQuery) &&
                                        !(u.tenantName ?? '')
                                          .toLowerCase()
                                          .includes(normalizedQuery) &&
                                        !bld.name.toLowerCase().includes(normalizedQuery) &&
                                        !estate.name.toLowerCase().includes(normalizedQuery)
                                      ) {
                                        return false;
                                      }
                                      return true;
                                    });

                                    return (
                                      <div
                                        key={flr.id}
                                        className="rounded-lg border border-slate-200 bg-white p-3"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                                            <Layers className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                                            <span>{flr.label}</span>
                                            <span className="font-mono text-[11px] font-normal text-slate-400">
                                              (Level {flr.levelNumber})
                                            </span>
                                          </div>
                                          {canManageUnits && (
                                            <div className="flex items-center gap-2 text-[11px]">
                                              <button
                                                type="button"
                                                onClick={() => openEditFloor(flr)}
                                                className="text-slate-600 hover:text-slate-900 cursor-pointer"
                                              >
                                                Edit
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  openCreateUnit(estate.id, bld.id, flr.id)
                                                }
                                                className="font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                                              >
                                                + Unit
                                              </button>
                                            </div>
                                          )}
                                        </div>

                                        {flrUnits.length === 0 ? (
                                          <p className="mt-2 text-xs text-slate-400">
                                            No matching units on this floor.
                                          </p>
                                        ) : (
                                          <div className="mt-2 divide-y divide-slate-100">
                                            {flrUnits.map((unit) => {
                                              const unitAps = accessPoints.filter(
                                                (ap) => ap.unitId === unit.id
                                              );
                                              return (
                                                <div key={unit.id} className="py-2 first:pt-1 last:pb-0">
                                                  <div className="flex items-center justify-between gap-2 text-xs">
                                                    <div className="min-w-0">
                                                      <span className="font-semibold text-slate-900">
                                                        {unit.unitCode}
                                                      </span>
                                                      <span className="mx-1.5 text-slate-300">·</span>
                                                      <span
                                                        className={`font-medium ${
                                                          OCCUPANCY_TEXT_COLOR[unit.occupancyStatus]
                                                        }`}
                                                      >
                                                        {OCCUPANCY_LABELS[unit.occupancyStatus]}
                                                      </span>
                                                      {unit.tenantName && (
                                                        <span className="ml-1.5 text-slate-600">
                                                          ({unit.tenantName})
                                                        </span>
                                                      )}
                                                    </div>
                                                    {canManageUnits && (
                                                      <div className="flex items-center gap-2 shrink-0">
                                                        {canManageEstates && (
                                                          <button
                                                            type="button"
                                                            onClick={() =>
                                                              openCreateAccessPoint(
                                                                estate.id,
                                                                bld.id,
                                                                unit.id
                                                              )
                                                            }
                                                            className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                                                          >
                                                            + Door
                                                          </button>
                                                        )}
                                                        <button
                                                          type="button"
                                                          onClick={() => openEditUnit(unit)}
                                                          className="text-[11px] font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                                                        >
                                                          Edit
                                                        </button>
                                                      </div>
                                                    )}
                                                  </div>
                                                  {unitAps.map((ap) => {
                                                    const dev = devices.find(
                                                      (d) => d.accessPointId === ap.id
                                                    );
                                                    return (
                                                      <p
                                                        key={ap.id}
                                                        className="mt-0.5 pl-3 text-[11px] text-slate-500"
                                                      >
                                                        → {ap.name} ·{' '}
                                                        <span className="font-mono text-slate-700">
                                                          {dev
                                                            ? `${dev.id} (${dev.simulationTag})`
                                                            : DEVICE_TYPE_LABELS[ap.deviceType]}
                                                        </span>
                                                      </p>
                                                    );
                                                  })}
                                                </div>
                                              );
                                            })}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Estate Create/Edit Modal */}
      <Modal
        open={estateModalOpen}
        onClose={() => setEstateModalOpen(false)}
        title={editingEstate ? 'Edit Estate' : 'Create Estate'}
        subtitle={`Organisation: ${organisation.name}`}
      >
        <form onSubmit={handleSaveEstate} className="space-y-4">
          {modalError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {modalError}
            </p>
          )}
          <FormField id="est-name" label="Estate Name">
            <TextInput
              id="est-name"
              value={estName}
              onChange={(e) => setEstName(e.target.value)}
              placeholder="e.g. Kileleshwa Heights"
            />
          </FormField>
          <FormField id="est-loc" label="Location / Street Address">
            <TextInput
              id="est-loc"
              value={estLocation}
              onChange={(e) => setEstLocation(e.target.value)}
              placeholder="e.g. Oloitoktok Rd, Nairobi"
            />
          </FormField>
          <FormField id="est-desc" label="Description (Optional)">
            <TextAreaInput
              id="est-desc"
              rows={2}
              value={estDescription}
              onChange={(e) => setEstDescription(e.target.value)}
              placeholder="Residential apartments, perimeter gates..."
            />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEstateModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : editingEstate ? 'Save Changes' : 'Create Estate'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Building Create/Edit Modal */}
      <Modal
        open={buildingModalOpen}
        onClose={() => setBuildingModalOpen(false)}
        title={editingBuilding ? 'Edit Building / Block' : 'Add Building / Block'}
        subtitle={`Scoped to ${organisation.name}`}
      >
        <form onSubmit={handleSaveBuilding} className="space-y-4">
          {modalError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {modalError}
            </p>
          )}
          {!editingBuilding && (
            <FormField id="bld-estate" label="Parent Estate">
              <SelectInput
                id="bld-estate"
                value={bldEstateId}
                onChange={(e) => setBldEstateId(e.target.value)}
              >
                {estates.map((est) => (
                  <option key={est.id} value={est.id}>
                    {est.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          )}
          <FormField id="bld-name" label="Building / Block Name">
            <TextInput
              id="bld-name"
              value={bldName}
              onChange={(e) => setBldName(e.target.value)}
              placeholder="e.g. Block C — South Wing"
            />
          </FormField>
          <FormField id="bld-code" label="Block Code (Optional)">
            <TextInput
              id="bld-code"
              value={bldCode}
              onChange={(e) => setBldCode(e.target.value)}
              placeholder="e.g. BLK-C"
            />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setBuildingModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : editingBuilding ? 'Save Building' : 'Add Building'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Floor Create/Edit Modal */}
      <Modal
        open={floorModalOpen}
        onClose={() => setFloorModalOpen(false)}
        title={editingFloor ? 'Edit Floor' : 'Add Floor'}
        subtitle={`Scoped to ${organisation.name}`}
      >
        <form onSubmit={handleSaveFloor} className="space-y-4">
          {modalError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {modalError}
            </p>
          )}
          {!editingFloor && (
            <>
              <FormField id="flr-estate" label="Estate">
                <SelectInput
                  id="flr-estate"
                  value={flrEstateId}
                  onChange={(e) => {
                    const nextEst = e.target.value;
                    setFlrEstateId(nextEst);
                    const firstBld = buildings.find((b) => b.estateId === nextEst)?.id ?? '';
                    setFlrBuildingId(firstBld);
                  }}
                >
                  {estates.map((est) => (
                    <option key={est.id} value={est.id}>
                      {est.name}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
              <FormField id="flr-bld" label="Building / Block">
                <SelectInput
                  id="flr-bld"
                  value={flrBuildingId}
                  onChange={(e) => setFlrBuildingId(e.target.value)}
                >
                  {floorBuildingOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
            </>
          )}
          <FormField id="flr-label" label="Floor Label">
            <TextInput
              id="flr-label"
              value={flrLabel}
              onChange={(e) => setFlrLabel(e.target.value)}
              placeholder="e.g. 5th Floor"
            />
          </FormField>
          <FormField id="flr-num" label="Level Number (0 for Ground, -1 for Basement)">
            <TextInput
              id="flr-num"
              type="number"
              value={flrLevelNum}
              onChange={(e) => setFlrLevelNum(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFloorModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : editingFloor ? 'Save Floor' : 'Add Floor'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Unit Create/Edit Modal */}
      <Modal
        open={unitModalOpen}
        onClose={() => setUnitModalOpen(false)}
        title={editingUnit ? `Edit ${editingUnit.unitCode}` : 'Add Apartment / Office Unit'}
        subtitle={`Scoped to ${organisation.name}`}
      >
        <form onSubmit={handleSaveUnit} className="space-y-4">
          {modalError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {modalError}
            </p>
          )}
          {!editingUnit && (
            <>
              <FormField id="u-estate" label="Estate">
                <SelectInput
                  id="u-estate"
                  value={unitEstateId}
                  onChange={(e) => {
                    const nextEst = e.target.value;
                    setUnitEstateId(nextEst);
                    const nextBld = buildings.find((b) => b.estateId === nextEst)?.id ?? '';
                    setUnitBuildingId(nextBld);
                    const nextFlr = floors.find((f) => f.buildingId === nextBld)?.id ?? '';
                    setUnitFloorId(nextFlr);
                  }}
                >
                  {estates.map((est) => (
                    <option key={est.id} value={est.id}>
                      {est.name}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
              <FormField id="u-building" label="Building / Block">
                <SelectInput
                  id="u-building"
                  value={unitBuildingId}
                  onChange={(e) => {
                    const nextBld = e.target.value;
                    setUnitBuildingId(nextBld);
                    const nextFlr = floors.find((f) => f.buildingId === nextBld)?.id ?? '';
                    setUnitFloorId(nextFlr);
                  }}
                >
                  {unitBuildingOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
              <FormField id="u-floor" label="Floor">
                <SelectInput
                  id="u-floor"
                  value={unitFloorId}
                  onChange={(e) => setUnitFloorId(e.target.value)}
                >
                  {unitFloorOptions.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
            </>
          )}
          <FormField id="u-code" label="Unit / Suite Code">
            <TextInput
              id="u-code"
              value={unitCode}
              onChange={(e) => setUnitCode(e.target.value)}
              placeholder="e.g. Unit B-405"
            />
          </FormField>
          <FormField id="u-type" label="Unit Type">
            <SelectInput
              id="u-type"
              value={unitType}
              onChange={(e) =>
                setUnitType(e.target.value as 'Residential Apartment' | 'Commercial Office')
              }
            >
              <option value="Residential Apartment">Residential Apartment</option>
              <option value="Commercial Office">Commercial Office</option>
            </SelectInput>
          </FormField>
          <FormField id="u-status" label="Occupancy Status">
            <SelectInput
              id="u-status"
              value={unitOccupancy}
              onChange={(e) => setUnitOccupancy(e.target.value as OccupancyStatus)}
            >
              <option value="vacant">Vacant</option>
              <option value="occupied">Occupied</option>
              <option value="reserved">Reserved</option>
              <option value="maintenance">Maintenance</option>
            </SelectInput>
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setUnitModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : editingUnit ? 'Update Unit' : 'Create Unit'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Access Point Create Modal */}
      <Modal
        open={apModalOpen}
        onClose={() => setApModalOpen(false)}
        title="Register Access Point"
        subtitle={`Doors, gates, or shared entrances inside ${organisation.name}`}
      >
        <form onSubmit={handleCreateAccessPoint} className="space-y-4">
          {modalError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {modalError}
            </p>
          )}
          <FormField id="ap-estate" label="Estate">
            <SelectInput
              id="ap-estate"
              value={apEstateId}
              onChange={(e) => {
                setApEstateId(e.target.value);
                setApBuildingId('');
                setApUnitId('');
              }}
            >
              {estates.map((est) => (
                <option key={est.id} value={est.id}>
                  {est.name}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField id="ap-building" label="Building / Block (Optional for perimeter gates)">
            <SelectInput
              id="ap-building"
              value={apBuildingId}
              onChange={(e) => {
                setApBuildingId(e.target.value);
                setApUnitId('');
              }}
            >
              <option value="">Estate-wide / Perimeter</option>
              {apBuildingOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField id="ap-unit" label="Linked Unit (Optional)">
            <SelectInput
              id="ap-unit"
              value={apUnitId}
              onChange={(e) => setApUnitId(e.target.value)}
            >
              <option value="">Shared Entrance / Gate</option>
              {apUnitOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.unitCode}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField id="ap-name" label="Access Point Name">
            <TextInput
              id="ap-name"
              value={apName}
              onChange={(e) => setApName(e.target.value)}
              placeholder="e.g. Unit A-204 Main Door"
            />
          </FormField>
          <FormField id="ap-type" label="Device Type">
            <SelectInput
              id="ap-type"
              value={apType}
              onChange={(e) => setApType(e.target.value as DeviceType)}
            >
              <option value="apartment_door">Apartment Door Lock</option>
              <option value="office_door">Office Door Lock</option>
              <option value="shared_entrance">Shared Lobby / Entrance</option>
              <option value="pedestrian_gate">Pedestrian Gate Controller</option>
              <option value="estate_gate">Estate Vehicle Gate Controller</option>
            </SelectInput>
          </FormField>
          <label className="flex items-center gap-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={apType === 'estate_gate' ? true : apInterlock}
              disabled={apType === 'estate_gate'}
              onChange={(e) => setApInterlock(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <span>Enforce safety obstruction interlock before remote actuation</span>
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setApModalOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-lg bg-[#0A192F] px-4 py-2 text-xs font-medium text-white hover:bg-[#112442] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Registering...' : 'Register Access Point'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
