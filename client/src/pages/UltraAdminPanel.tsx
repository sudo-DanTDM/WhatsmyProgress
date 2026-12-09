import { Dialog } from '../components/Dialog';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { IconTile, PortalShell } from '../components/PortalShell';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, ultraApi } from '../services/api';
import type { SchoolTenant, UserProfile } from '../types/contract';

export function UltraAdminPanel() {
  const { showToast } = useToast();

  const [schools, setSchools] = useState<SchoolTenant[]>([]);
  const [loadingSchools, setLoadingSchools] = useState(true);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const [showRegistration, setShowRegistration] = useState(false);

  // New school tenant form
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [creatingSchool, setCreatingSchool] = useState(false);

  // Manage School Admins Modal
  const [selectedSchool, setSelectedSchool] = useState<SchoolTenant | null>(null);
  const [admins, setAdmins] = useState<UserProfile[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);

  // Create School Admin form
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const loadSchools = useCallback(async () => {
    setLoadingSchools(true);
    try {
      const res = await ultraApi.getSchools();
      setSchools(res.schools);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load school tenants.'), 'error');
    } finally {
      setLoadingSchools(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadSchools();
  }, [loadSchools]);

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingSchool(true);
    try {
      const res = await ultraApi.createSchool({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        address: address.trim(),
        contactEmail: contactEmail.trim(),
      });
      setSchools((prev) => [res.school, ...prev]);
      setName('');
      setCode('');
      setAddress('');
      setContactEmail('');
      showToast(`School tenant "${res.school.name}" registered.`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not register school tenant.'), 'error');
    } finally {
      setCreatingSchool(false);
    }
  };

  const handleToggleStatus = async (school: SchoolTenant) => {
    const nextStatus = school.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setUpdatingStatusId(school.id);
    try {
      const res = await ultraApi.updateSchoolStatus(school.id, nextStatus);
      setSchools((prev) => prev.map((s) => (s.id === school.id ? res.school : s)));
      showToast(
        `${res.school.name} is now ${res.school.status === 'ACTIVE' ? 'Active' : 'Suspended'}.`,
        'success'
      );
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update school status.'), 'error');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const openAdminsModal = async (school: SchoolTenant) => {
    setSelectedSchool(school);
    setAdmins([]);
    setAdminName('');
    setAdminEmail('');
    setAdminPassword('');
    setLoadingAdmins(true);
    try {
      const res = await ultraApi.getSchoolAdmins(school.id);
      setAdmins(res.admins);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load school administrators.'), 'error');
    } finally {
      setLoadingAdmins(false);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSchool) return;
    setCreatingAdmin(true);
    try {
      const res = await ultraApi.createSchoolAdmin(selectedSchool.id, {
        name: adminName.trim(),
        email: adminEmail.trim(),
        password: adminPassword,
      });
      setAdmins((prev) => [res.admin, ...prev]);
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      showToast(
        `School Admin "${res.admin.name}" added to ${selectedSchool.name}.`,
        'success'
      );
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to create School Admin.'), 'error');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const activeCount = schools.filter((s) => s.status === 'ACTIVE').length;
  const suspendedCount = schools.filter((s) => s.status === 'SUSPENDED').length;

  return (
    <PortalShell>
      <main className="workspace-main">
        <header className="workspace-heading">
          <h1>School tenants</h1>
          <p>Register schools and manage access for school administrators.</p>
        </header>

        <dl className="statistics" aria-label="School tenant counts" aria-busy={loadingSchools}>
          <div className="stat"><dt>Total schools</dt><dd>{loadingSchools ? '—' : schools.length}</dd></div>
          <div className="stat"><dt>Active</dt><dd>{loadingSchools ? '—' : activeCount}</dd></div>
          <div className="stat"><dt>Suspended</dt><dd>{loadingSchools ? '—' : suspendedCount}</dd></div>
        </dl>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Register New School Tenant Form */}
          <section className="lg:col-span-4 lg:order-2">
            <button type="button" className="button button-secondary mb-3 lg:hidden" aria-controls="tenant-registration"
              aria-expanded={showRegistration} onClick={() => setShowRegistration(!showRegistration)}>
              <Plus size={16} />{showRegistration ? 'Hide registration' : 'Register a school'}
            </button>
            <div id="tenant-registration" className={`panel p-6 ${showRegistration ? '' : 'hidden lg:block'}`}>
              <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
                <IconTile
                  size="sm"
                  icon={<Plus className="h-5 w-5" />}
                />
                <div>
                  <h2 className="font-sans text-lg font-semibold text-ink">
                    Register School Tenant
                  </h2>
                  <p className="text-xs text-muted">
                    Onboard a new institution to EduCore
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateSchool} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="school-name" className="field-label">
                    School Name
                  </label>
                  <input
                    id="school-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Green Valley Academy"
                    className="field"
                  />
                </div>

                <div>
                  <label htmlFor="school-code" className="field-label">
                    Tenant Code
                  </label>
                  <input
                    id="school-code"
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="GVA-01"
                    className="field uppercase"
                  />
                </div>

                <div>
                  <label htmlFor="school-email" className="field-label">
                    Contact Email
                  </label>
                  <input
                    id="school-email"
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="office@greenvalley.edu"
                    className="field"
                  />
                </div>

                <div>
                  <label htmlFor="school-address" className="field-label">
                    Campus Address
                  </label>
                  <textarea
                    id="school-address"
                    required
                    rows={3}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="420 Oakridge Ave, Springfield"
                    className="field resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creatingSchool}
                  className="button button-primary w-full"
                >
                  {creatingSchool ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Provisioning Tenant...</span>
                    </>
                  ) : (
                    <>
                      <Building2 className="h-4 w-4" />
                      <span>Create School Tenant</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </section>

          {/* Schools Directory Table */}
          <section className="lg:col-span-8">
            <div className="panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
                <div>
                  <h2 className="font-sans text-lg font-semibold text-ink">
                    Schools Directory
                  </h2>
                  <p className="text-xs text-muted">
                    Manage active tenants and assign School Administrators
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadSchools()}
                  disabled={loadingSchools}
                  className="button button-secondary py-2 px-4 text-xs"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loadingSchools ? 'animate-spin' : ''}`}
                  />
                  <span>Refresh</span>
                </button>
              </div>

              {loadingSchools ? (
                <div className="flex items-center justify-center gap-3 py-16 text-sm text-muted">
                  <Loader2 className="h-5 w-5 animate-spin text-accent" />
                  <span>Loading school tenants...</span>
                </div>
              ) : schools.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <Building2 className="mx-auto h-10 w-10 text-slate-300" />
                  <p className="mt-3 font-sans text-sm font-semibold text-ink">
                    No schools registered yet
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Use the registration form on the left to onboard your first school.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
                    <thead
                      className="font-sans text-xs font-semibold uppercase tracking-wider table-head"
                    >
                      <tr>
                        <th className="px-6 py-3.5">School</th>
                        <th className="px-6 py-3.5">Contact &amp; Address</th>
                        <th className="px-6 py-3.5">Status</th>
                        <th className="px-6 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {schools.map((school) => {
                        const isActive = school.status === 'ACTIVE';
                        const isUpdating = updatingStatusId === school.id;

                        return (
                          <tr
                            key={school.id}
                            className="transition-colors hover:bg-accent-soft/25"
                          >
                            <td className="px-6 py-4">
                              <p className="font-sans font-semibold text-ink">
                                {school.name}
                              </p>
                              <span className="mt-1 inline-block rounded bg-accent-soft/70 px-2 py-0.5 font-mono text-xs font-medium text-ink">
                                {school.code}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-xs text-muted">
                              <div className="flex items-center gap-1.5">
                                <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span>{school.contactEmail}</span>
                              </div>
                              <div className="mt-1 flex items-start gap-1.5 text-muted">
                                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span>{school.address}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-sans text-xs font-semibold ${
                                  isActive
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-red-200 bg-red-50 text-red-700'
                                }`}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {school.status}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => void handleToggleStatus(school)}
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-sans text-xs font-semibold transition-colors ${
                                    isActive
                                      ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                      : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                  }`}
                                >
                                  {isUpdating ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : isActive ? (
                                    <PauseCircle className="h-3.5 w-3.5" />
                                  ) : (
                                    <PlayCircle className="h-3.5 w-3.5" />
                                  )}
                                  <span>{isActive ? 'Suspend' : 'Activate'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => void openAdminsModal(school)}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft/80 px-3.5 py-1.5 font-sans text-xs font-semibold text-accent transition-colors hover:bg-accent hover:text-white"
                                >
                                  <Users className="h-3.5 w-3.5" />
                                  <span>Manage School Admins</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Manage School Admins Modal */}
      {selectedSchool && (
        <Dialog labelledBy="admin-dialog-title" busy={creatingAdmin} onClose={() => setSelectedSchool(null)}>
          <div className="panel flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 bg-canvas px-6 py-4">
              <div>
                <h3 id="admin-dialog-title" className="font-sans text-lg font-bold text-ink">
                  School Admins &mdash; {selectedSchool.name}
                </h3>
                <p className="text-sm text-muted">
                  School code {selectedSchool.code}
                </p>
              </div>
              <button
                type="button"
                disabled={creatingAdmin} onClick={() => setSelectedSchool(null)}
                className="rounded-full p-1.5 text-muted hover:bg-accent-soft hover:text-ink"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6 overflow-y-auto p-6">
              {/* Create Admin Form */}
              <form
                onSubmit={handleCreateAdmin}
                className="rounded-xl border border-slate-200/80 bg-accent-soft/35 p-5"
              >
                <h4 className="flex items-center gap-2 font-sans text-sm font-semibold text-ink">
                  <UserPlus className="h-4 w-4 text-accent" />
                  Add New School Administrator
                </h4>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="admin-name" className="field-label">
                      Full Name
                    </label>
                    <input
                      id="admin-name"
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="Principal Elena Vance"
                      className="field bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-email" className="field-label">
                      Email
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@school.edu"
                      className="field bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-pass" className="field-label">
                      Password
                    </label>
                    <input
                      id="admin-pass"
                      type="password"
                      required
                      minLength={6}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      className="field bg-white"
                    />
                  </div>
                </div>
                <div className="mt-4 flex justify-end">
                  <button
                    type="submit"
                    disabled={creatingAdmin}
                    className="button button-primary py-2 px-5 text-xs"
                  >
                    {creatingAdmin ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Creating...</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Create School Admin</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Existing Admins List */}
              <div>
                <h4 className="font-sans text-sm font-semibold text-ink">
                  Assigned Administrators ({admins.length})
                </h4>
                {loadingAdmins ? (
                  <div className="flex items-center gap-2 py-8 text-sm text-muted">
                    <Loader2 className="h-4 w-4 animate-spin text-accent" />
                    <span>Loading administrators...</span>
                  </div>
                ) : admins.length === 0 ? (
                  <p className="mt-3 rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-muted">
                    No administrators assigned to this school yet.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
                    {admins.map((admin) => (
                      <div
                        key={admin.uid}
                        className="flex items-center justify-between px-4 py-3"
                      >
                        <div>
                          <p className="font-sans text-sm font-semibold text-ink">
                            {admin.name}
                          </p>
                          <p className="text-xs text-muted">{admin.email}</p>
                        </div>
                        <span className="rounded-full border border-accent/30 bg-accent-soft px-2.5 py-1 font-sans text-[11px] font-semibold text-accent">
                          School admin
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </Dialog>
      )}
    </PortalShell>
  );
}
