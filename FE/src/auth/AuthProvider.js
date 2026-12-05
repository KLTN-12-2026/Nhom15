import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { updateToken } from '../services/AxiosInstance';
import { API_BASE_URL } from '../services/apiConfig';
const AuthContext = createContext(null);
const save = (key, value) => value ? localStorage.setItem(key, value) : localStorage.removeItem(key);
export default function AuthProvider({ children }) {
  const navigate=useNavigate(), [logoutOpen,setLogoutOpen]=useState(false);
  const requestLogout=useCallback(()=>setLogoutOpen(true),[]);
  const [token, setToken_] = useState(() => localStorage.getItem('token'));
  const [fullName, setFullName_] = useState(() => localStorage.getItem('fullName'));
  const [role, setRole_] = useState(null);
  const [nurseType, setNurseType_] = useState(null);
  const [avatar, setAvatar_] = useState(null);
  const [firstLogin, setFirstLogin] = useState(false);
  const [revision, setRevision] = useState(0);
  const [session, setSession] = useState({ token: null, error: '' });
  const setFullName = useCallback(value => { save('fullName', value); setFullName_(value); }, []);
  const setRole = useCallback(value => { save('role', value); setRole_(value); }, []);
  const setNurseType = useCallback(value => { save('nurseType', value); setNurseType_(value); }, []);
  const setAvatar = useCallback(value => { save('avatar', value); setAvatar_(value); }, []);
  const setToken = useCallback(value => {
    if (!value) { const current = localStorage.getItem('token'); if (current) fetch(`${API_BASE_URL}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${current}` } }).catch(() => {}); }
    save('token', value); updateToken(value); setToken_(value);
    if (!value) {
      ['fullName', 'role', 'nurseType', 'avatar', 'doctorScheduleId', 'roomId', 'roomName', 'departmentName'].forEach(key => localStorage.removeItem(key));
      setFullName_(null); setRole_(null); setNurseType_(null); setAvatar_(null); setFirstLogin(false);
    }
  }, []);
  const refreshSession = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    if (!token) { setSession({ token: null, error: '' }); return () => controller.abort(); }
    updateToken(token);
    setSession(previous => previous.token === token ? previous : { token: null, error: '' });
    (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/auth/check-token`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
        if ([401, 403].includes(response.status)) { if (!controller.signal.aborted) setToken(null); return; }
        if (!response.ok) throw new Error('Chưa kiểm tra được phiên đăng nhập. Hãy kiểm tra kết nối với máy chủ.');
        const result = await response.json();
        if (!result.data?.role) throw new Error('Chưa nhận được thông tin tài khoản hợp lệ.');
        if (controller.signal.aborted) return;
        const user = result.data;
        setRole(user.role); setFullName(user.fullName); setNurseType(user.nurseType); setAvatar(user.avatar); setFirstLogin(Boolean(user.isFirstLogin));
        setSession({ token, error: '' });
      } catch (error) {
        if (!controller.signal.aborted) setSession({ token, error: error.message || 'Chưa kết nối được máy chủ.' });
      }
    })();
    return () => controller.abort();
  }, [token, revision, setToken, setRole, setFullName, setNurseType, setAvatar]);
  useEffect(() => {
    if (!token) return undefined;
    const check = () => { if (document.visibilityState === 'visible') refreshSession(); };
    window.addEventListener('focus', check);
    const timer = setInterval(check, 60000);
    return () => { window.removeEventListener('focus', check); clearInterval(timer); };
  }, [token, refreshSession]);
  useEffect(() => {
    const update = event => { if (event.key === 'token') setToken(event.newValue); };
    window.addEventListener('storage', update); return () => window.removeEventListener('storage', update);
  }, [setToken]);
  const value = useMemo(() => ({ token, setToken, requestLogout, fullName, setFullName, role, setRole, nurseType, setNurseType, avatar, setAvatar, firstLogin, refreshSession, sessionLoading: Boolean(token && session.token !== token), sessionError: session.error }), [token, setToken, requestLogout, fullName, setFullName, role, setRole, nurseType, setNurseType, avatar, setAvatar, firstLogin, refreshSession, session]);
  return <AuthContext.Provider value={value}>{children}<Dialog open={logoutOpen} onClose={()=>setLogoutOpen(false)}><DialogTitle>Xác nhận đăng xuất</DialogTitle><DialogContent>Kết thúc các phiên đăng nhập hiện tại và về trang chủ?</DialogContent><DialogActions><Button onClick={()=>setLogoutOpen(false)}>Ở lại</Button><Button variant="contained" onClick={()=>{setLogoutOpen(false);setToken(null);navigate('/');}}>Đăng xuất</Button></DialogActions></Dialog></AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
