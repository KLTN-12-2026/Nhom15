import React from 'react';
import { Navigate, useParams } from 'react-router-dom';

export default function MedicalExaminationRecord() {
  const { medicalRecordId } = useParams();
  return <Navigate replace to={`/care/visits/${medicalRecordId}`} />;
}
