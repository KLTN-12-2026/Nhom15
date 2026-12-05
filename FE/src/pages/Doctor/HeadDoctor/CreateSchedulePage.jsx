import React from 'react';
import { Navigate } from 'react-router-dom';

export default function CreateSchedulePage() {
  return <Navigate replace to="/care/schedules?create=1" />;
}
