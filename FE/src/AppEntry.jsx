import React from 'react';
import { useLocation, Navigate } from 'react-router-dom';
import App from './App';
import RequireSession, { STAFF_ROLES } from './auth/RequireSession';
import Workspace from './auth/Workspace';
import OperationsApp from './operations/OperationsApp';
import CareApp from './care/CareApp';
import LabApp from './labs/LabApp';
import ClinicalApp from './clinical/ClinicalApp';

export default function AppEntry() {
  const { pathname } = useLocation();
  const aliases={'/account/register':'/auth/register','/admin':'/reports','/admin/analytics/general':'/reports','/admin/analytics/department-based':'/reports?type=specialties','/admin/staff-management':'/staff-accounts','/admin/medicine-management':'/care/medicines','/admin/transaction-management':'/care/billing','/admin/patient-management':'/care/patients'};
  if (aliases[pathname]) return <Navigate to={aliases[pathname]} replace />;
  if (pathname === '/care' || pathname.startsWith('/care/')) return <RequireSession roles={STAFF_ROLES}><CareApp /></RequireSession>;
  if (pathname === '/labs' || pathname.startsWith('/labs/')) return <RequireSession roles={STAFF_ROLES}><LabApp /></RequireSession>;
  if (pathname === '/clinical' || pathname.startsWith('/clinical/')) return <RequireSession roles={["Doctor", "HeadDoctor", "Admin"]}><ClinicalApp /></RequireSession>;
  if (['/reports', '/activity', '/stock-alerts', '/account/security', '/account/recover', '/notifications', '/my-invoices', '/my-health', '/nurse-assignments', '/my-appointments', '/facilities', '/staff-accounts', '/registration-inbox'].includes(pathname)) return <OperationsApp />;
  if (pathname === '/workspace') return <RequireSession><Workspace /></RequireSession>;
  return <App />;
}

