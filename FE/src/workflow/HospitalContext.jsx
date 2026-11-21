import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, Snackbar } from '@mui/material';
import * as api from './api';

const Context = createContext(null);
export const useHospital = () => useContext(Context);
export function HospitalProvider({ children }) {
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [visits, setVisits] = useState([]);
  const [pagination, setPagination] = useState({ totalPages: 1 });
  const [query, setQuery] = useState({ page: 1, status: '', doctorId: '' });
  const [errors, setErrors] = useState({});
  const [recentOnly, setRecentOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const [toast, setToast] = useState(null);
  const notify = useCallback((message, severity = 'success') => setToast({ message, severity }), []);
  const reload = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const loadVisits = async () => {
      try { return await api.listVisits(query, controller.signal); }
      catch (error) {
        // Chi fallback khi Express xac nhan route danh sach chua ton tai.
        // Khong bien loi mang, 401/403 hay 500 thanh danh sach rong.
        if (!error.missingRoute) throw error;
        return api.loadRecentVisits(query, controller.signal);
      }
    };
    Promise.allSettled([api.listPatients(controller.signal), api.listDoctors(controller.signal), loadVisits()])
      .then(results => {
        if (controller.signal.aborted) return;
        const nextErrors = {};
        const [patientResult, doctorResult, visitResult] = results;
        if (patientResult.status === 'fulfilled') setPatients(patientResult.value);
        else { nextErrors.patients = patientResult.reason.message; setPatients([]); }
        if (doctorResult.status === 'fulfilled') setDoctors(doctorResult.value);
        else { nextErrors.doctors = doctorResult.reason.message; setDoctors([]); }
        if (visitResult.status === 'fulfilled') {
          setVisits(visitResult.value.data);
          setPagination(visitResult.value.pagination || { totalPages: 1 });
          setRecentOnly(Boolean(visitResult.value.recentOnly));
        } else { nextErrors.visits = visitResult.reason.message; setVisits([]); setRecentOnly(false); }
        setErrors(nextErrors);
        setLoading(false);
      });
    return () => controller.abort();
  }, [query, revision]);

  const filter = useCallback(patch => setQuery(previous => ({ ...previous, ...patch, page: patch.page || 1 })), []);
  const value = { patients, doctors, visits, pagination, query, filter, recentOnly, errors, loading, reload, notify };
  return <Context.Provider value={value}>
    {children}
    <Snackbar open={Boolean(toast)} autoHideDuration={5000} onClose={() => setToast(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
      <Alert severity={toast?.severity || 'success'} onClose={() => setToast(null)} variant="filled">{toast?.message}</Alert>
    </Snackbar>
  </Context.Provider>;
}

export function useOperation() {
  const { notify } = useHospital();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run = async (work, success, afterFailure) => {
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    try {
      const result = await work();
      if (success) notify(success);
      return result;
    } catch (error) {
      notify(error.message || 'Không thực hiện được thao tác.', 'error');
      if (afterFailure && error.status === 409) {
        try { await afterFailure(error); } catch (_) { /* Giu thong bao loi ghi du lieu ban dau. */ }
      }
      return null;
    } finally { lock.current = false; setBusy(false); }
  };
  return { busy, run };
}
