import React, { useCallback, useEffect, useState } from 'react';
import { Building2, CirclePause, CirclePlay, Loader2, School, UserPlus, Users } from 'lucide-react';
import { PortalShell } from '../components/PortalShell';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, ultraApi } from '../services/api';
import { Skyline } from '../spaces/Skyline';
import type { SchoolTenant, UserProfile } from '../types/contract';
import { Empty, Field, Loading, Modal, PageHead, RefreshButton } from '../ui';

const SECTIONS = [{ id: 'schools' as const, label: 'Schools', short: 'Schools', Icon: School }];

export function UltraAdminPanel() {
  const { showToast } = useToast();

  const [schools, setSchools] = useState<SchoolTenant[]>([]);
  const [loadingSchools, setLoadingSchools] = useState(true);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  // New school form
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
      showToast(getErrorMessage(err, 'Failed to load schools.'), 'error');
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
      showToast(`${res.school.name} registered.`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Could not register school.'), 'error');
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

  return (
    <PortalShell sections={SECTIONS} active="schools" onSelect={() => undefined}>
      <PageHead title="Schools" actions={<RefreshButton busy={loadingSchools} onClick={() => void loadSchools()} />}>
        Register schools and look after their administrators.
      </PageHead>

      <div className="stack">
        {loadingSchools ? <Loading>Loading schools…</Loading>
          : schools.length === 0 ? <Empty Icon={School} title="No schools yet">Register the first one below.</Empty>
          : (
            <>
              <p className="counts"><span><b>{schools.length}</b>{schools.length === 1 ? 'school' : 'schools'}</span><span><b>{activeCount}</b>active</span><span><b>{schools.length - activeCount}</b>suspended</span></p>
              <Skyline schools={schools} onOpen={(school) => void openAdminsModal(school)} />
            </>
          )}

        <div className="split split-side">
          {schools.length > 0 && !loadingSchools ? (
            <div className="table-wrap"><table className="table">
              <thead><tr><th scope="col">School</th><th scope="col">Contact</th><th scope="col">Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>{schools.map((school) => {
                const isActive = school.status === 'ACTIVE';
                const isUpdating = updatingStatusId === school.id;
                return (
                  <tr key={school.id}>
                    <td><strong>{school.name}</strong><small>{school.code}</small></td>
                    <td>{school.contactEmail}<br /><small>{school.address}</small></td>
                    <td><span className={`status ${isActive ? 'status-good' : 'status-off'}`}>{isActive ? 'Active' : 'Suspended'}</span></td>
                    <td className="end">
                      <div className="page-actions" style={{ justifyContent: 'flex-end' }}>
                        <button type="button" className="button button-quiet button-small" onClick={() => void openAdminsModal(school)}><Users size={16} aria-hidden="true" />Admins</button>
                        <button type="button" className="button button-quiet button-small" disabled={isUpdating} aria-label={`${isActive ? 'Suspend' : 'Activate'} ${school.name}`} onClick={() => void handleToggleStatus(school)}>
                          {isUpdating ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : isActive ? <CirclePause size={16} aria-hidden="true" /> : <CirclePlay size={16} aria-hidden="true" />}
                          {isActive ? 'Suspend' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}</tbody>
            </table></div>
          ) : <span />}

          <section className="panel panel-pad">
            <h2>Register a school</h2>
            <form className="form-grid" style={{ marginTop: '1.2rem' }} onSubmit={handleCreateSchool}>
              <Field label="School name" htmlFor="school-name"><input id="school-name" className="field" required maxLength={150} placeholder="Green Valley Academy" value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="School code" htmlFor="school-code"><input id="school-code" className="field" required minLength={2} maxLength={32} placeholder="GVA-01" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></Field>
              <Field label="Contact email" htmlFor="school-email"><input id="school-email" type="email" className="field" required placeholder="office@school.edu" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} /></Field>
              <Field label="Address" htmlFor="school-address"><textarea id="school-address" className="field" required rows={2} maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
              <div><button type="submit" className="button button-primary" disabled={creatingSchool}>
                {creatingSchool ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Building2 size={18} aria-hidden="true" />}{creatingSchool ? 'Registering…' : 'Register school'}
              </button></div>
            </form>
          </section>
        </div>
      </div>

      {selectedSchool && (
        <Modal id="admin-dialog-title" busy={creatingAdmin} onClose={() => setSelectedSchool(null)} title={selectedSchool.name} subtitle={`Administrators, school code ${selectedSchool.code}`}>
          {loadingAdmins ? <p className="list-row" role="status" style={{ justifyContent: 'flex-start' }}><Loader2 size={18} className="animate-spin" aria-hidden="true" />Loading administrators…</p>
            : admins.length === 0 ? <p className="sub">No administrators yet. Add the first one below.</p>
            : <ul className="list">{admins.map((admin) => <li key={admin.uid}><strong>{admin.name}</strong><div className="sub">{admin.email}</div></li>)}</ul>}
          <form className="decision form-grid two" style={{ marginTop: '1.2rem' }} onSubmit={handleCreateAdmin}>
            <h3 className="wide" style={{ margin: 0 }}>Add an administrator</h3>
            <Field wide label="Full name" htmlFor="admin-name"><input id="admin-name" className="field" required maxLength={120} value={adminName} onChange={(e) => setAdminName(e.target.value)} /></Field>
            <Field label="Email" htmlFor="admin-email"><input id="admin-email" type="email" className="field" required autoComplete="off" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} /></Field>
            <Field label="Password" htmlFor="admin-pass" hint="At least 6 characters"><input id="admin-pass" type="password" className="field" required minLength={6} autoComplete="new-password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} /></Field>
            <div className="wide"><button type="submit" className="button button-primary" style={{ margin: 0 }} disabled={creatingAdmin}>
              {creatingAdmin ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <UserPlus size={18} aria-hidden="true" />}{creatingAdmin ? 'Adding…' : 'Add administrator'}
            </button></div>
          </form>
        </Modal>
      )}
    </PortalShell>
  );
}
