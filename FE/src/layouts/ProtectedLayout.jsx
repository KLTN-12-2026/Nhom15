import React from 'react';
import { Outlet } from 'react-router-dom';
import RequireSession from '../auth/RequireSession';
export default function ProtectedLayout({ forRole, children }) {
  return <RequireSession roles={forRole}>{children || <Outlet />}</RequireSession>;
}
