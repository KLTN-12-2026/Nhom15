import React, { useState } from 'react';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { request } from './api';
import { ErrorNotice, PageTitle, Panel, useWrite } from '../care/ui';
function PasswordFields({ form, setForm, current = false }) {
  return <>{(current ? [['currentPassword', 'Mật khẩu hiện tại'], ['newPassword', 'Mật khẩu mới'], ['confirmPassword', 'Xác nhận mật khẩu mới']] : [['newPassword', 'Mật khẩu mới'], ['confirmPassword', 'Xác nhận mật khẩu mới']]).map(([key, label]) => <TextField key={key} label={label} type="password" required autoComplete={key === 'currentPassword' ? 'current-password' : 'new-password'} value={form[key] || ''} onChange={e => setForm(old => ({ ...old, [key]: e.target.value }))} inputProps={{ minLength: key === 'currentPassword' ? 1 : 8, maxLength: 128 }} helperText={key === 'newPassword' ? 'Ít nhất 8 ký tự, gồm chữ và số.' : undefined} />)}</>;
}
export function RecoverPassword() {
  const [form, setForm] = useState({ identifier: '', code: '', newPassword: '', confirmPassword: '' }), [challengeId, setChallenge] = useState(null), [message, setMessage] = useState(''), write = useWrite();
  const submit = async e => {
    e.preventDefault(); const response = await write.run(() => request(challengeId ? '/auth/password-reset/confirm' : '/auth/password-reset/request', { method: 'POST', body: challengeId ? { challengeId, code: form.code, newPassword: form.newPassword, confirmPassword: form.confirmPassword } : { identifier: form.identifier } }));
    if (response) { setMessage(response.message); if (challengeId) { setChallenge(null); setForm({ identifier: '', code: '', newPassword: '', confirmPassword: '' }); } else setChallenge(response.data.challengeId); }
  };
  return <Stack spacing={3}><PageTitle title="Khôi phục mật khẩu" description="Xác minh qua số điện thoại đã đăng ký." /><Panel><Stack component="form" spacing={2} onSubmit={submit}>
    {challengeId ? <><Alert severity="info">Nhập mã 8 chữ số nhận được qua kênh đã đăng ký. Mã có hiệu lực 10 phút, tối đa 5 lần thử.</Alert><TextField label="Mã xác minh" required value={form.code} onChange={e => setForm(old => ({ ...old, code: e.target.value }))} inputProps={{ pattern: '[0-9]{8}', maxLength: 8, inputMode: 'numeric' }} /><PasswordFields form={form} setForm={setForm} /></> : <TextField label=" số điện thoại đã đăng ký" required value={form.identifier} onChange={e => setForm(old => ({ ...old, identifier: e.target.value }))} inputProps={{ maxLength: 200 }} />}
    {message && <Alert severity="info">{message}</Alert>}<ErrorNotice error={write.failure?.message} /><Button type="submit" variant="contained" disabled={write.busy}>{challengeId ? 'Đặt lại mật khẩu' : 'Yêu cầu mã xác minh'}</Button>{challengeId && <Button disabled={write.busy} onClick={() => { setChallenge(null); setMessage(''); write.clear(); }}>Yêu cầu mã mới</Button>}<Button component={Link} to="/auth/login">Về đăng nhập</Button>
  </Stack></Panel></Stack>;
}
export default function AccountSecurity() {
  const auth = useAuth();
  const navigate = useNavigate();
  const write = useWrite();

  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const change = async event => {
    event.preventDefault();

    const result = await write.run(() =>
      request('/auth/change-password', {
        method: 'POST',
        body: form
      })
    );

    if (result) {
      auth.setToken(null);
      navigate('/auth/login', {
        state: {
          message: 'Đã đổi mật khẩu. Đăng nhập bằng mật khẩu mới.'
        }
      });
    }
  };

  return (
    <Stack spacing={3}>
      <PageTitle title="Đổi mật khẩu" />

      <Panel>
        <Stack component="form" spacing={2} onSubmit={change}>
          <PasswordFields
            form={form}
            setForm={setForm}
            current
          />

          <ErrorNotice error={write.failure?.message} />

          <Button
            type="submit"
            variant="contained"
            disabled={write.busy}
          >
            Đổi mật khẩu và đăng nhập lại
          </Button>
        </Stack>
      </Panel>
    </Stack>
  );
}
