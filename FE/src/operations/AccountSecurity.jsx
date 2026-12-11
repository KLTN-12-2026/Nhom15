
import React, { useState } from 'react';

import {
  Alert,
  Box,
  Button,
  Stack,
  TextField,
  Divider,
  InputAdornment
} from '@mui/material';

import { alpha } from '@mui/material/styles';
import { Link, useNavigate } from 'react-router-dom';

import { useAuth } from '../auth/AuthProvider';
import { request } from './api';

import {
  ErrorNotice,
  PageTitle,
  Panel,
  useWrite
} from '../care/ui';

// ==================================================
// BIỂU TƯỢNG GIAO DIỆN
// ==================================================

function SecurityIcon({ type = 'lock', size = 24 }) {
  return (
    <Box
      component="svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      sx={{ flexShrink: 0 }}
    >
      {type === 'shield' ? (
        <>
          <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
          <path d="m9 12 2 2 4-4" />
        </>
      ) : type === 'phone' ? (
        <>
          <rect x="6" y="2" width="12" height="20" rx="2" />
          <path d="M11 18h2" />
        </>
      ) : type === 'key' ? (
        <>
          <circle cx="8" cy="8" r="5" />
          <path d="m12 12 9 9" />
          <path d="m17 17 3-3" />
        </>
      ) : type === 'arrow' ? (
        <>
          <path d="M19 12H5" />
          <path d="m12 19-7-7 7-7" />
        </>
      ) : (
        <>
          <rect x="4" y="11" width="16" height="11" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          <path d="M12 15v3" />
        </>
      )}
    </Box>
  );
}

// ==================================================
// STYLE TEXTFIELD
// ==================================================

const fieldStyle = {
  width: '100%',

  '& .MuiOutlinedInput-root': {
    borderRadius: 2,
    transition: 'all 0.2s ease',

    '&:hover': {
      backgroundColor: theme =>
        alpha(theme.palette.primary.main, 0.015)
    },

    '&.Mui-focused': {
      boxShadow: theme =>
        `0 0 0 3px ${alpha(
          theme.palette.primary.main,
          0.08
        )}`
    }
  },

  '& .MuiFormHelperText-root': {
    marginLeft: 0,
    marginTop: 1
  }
};

// ==================================================
// STYLE BUTTON
// ==================================================

const buttonStyle = {
  width: '100%',
  borderRadius: 2,
  py: 1.3,
  boxShadow: 'none',

  '&:hover': {
    boxShadow: 'none'
  }
};

// ==================================================
// KHUNG GIAO DIỆN SECURITY
// CĂN GIỮA VÙNG HIỂN THỊ
// ==================================================

function SecurityLayout({
  title,
  description,
  icon = 'shield',
  children
}) {
  return (
    <Box
      sx={{
        width: '100%',
        minWidth: 0,
        minHeight: 'calc(100vh - 160px)',

        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',

        boxSizing: 'border-box',

        mx: 'auto',
        px: 3,
        py: 3,

        alignSelf: 'stretch'
      }}
    >
      {/* Khung chính */}
      <Box
        sx={{
          width: '100%',
          maxWidth: 600,
          minWidth: 0,
          mx: 'auto',
          boxSizing: 'border-box'
        }}
      >
        <Panel>
          <Box
            sx={{
              width: '100%',
              maxWidth: 480,

              mx: 'auto',
              px: 2,
              py: 2,

              boxSizing: 'border-box'
            }}
          >
            {/* Header */}
            <Stack
              spacing={1.5}
              alignItems="center"
              justifyContent="center"
              sx={{
                width: '100%',
                textAlign: 'center',
                mb: 3
              }}
            >
              {/* Biểu tượng bảo mật */}
              <Box
                sx={{
                  width: 72,
                  height: 72,

                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',

                  borderRadius: 3,

                  color: 'primary.main',

                  backgroundColor: theme =>
                    alpha(
                      theme.palette.primary.main,
                      0.08
                    ),

                  border: '1px solid',

                  borderColor: theme =>
                    alpha(
                      theme.palette.primary.main,
                      0.12
                    )
                }}
              >
                <SecurityIcon
                  type={icon}
                  size={34}
                />
              </Box>

              {/* Tiêu đề */}
              <Box
                sx={{
                  width: '100%',
                  textAlign: 'center',

                  '& .MuiTypography-root': {
                    textAlign: 'center'
                  },

                  '& .MuiStack-root': {
                    alignItems: 'center'
                  }
                }}
              >
                <PageTitle
                  title={title}
                  description={description}
                />
              </Box>
            </Stack>

            <Divider sx={{ mb: 3 }} />

            {/* Nội dung biểu mẫu */}
            {children}
          </Box>
        </Panel>
      </Box>
    </Box>
  );
}

// ==================================================
// CÁC TRƯỜNG NHẬP MẬT KHẨU
// ==================================================

function PasswordFields({
  form,
  setForm,
  current = false
}) {
  const fields = current
    ? [
        ['currentPassword', 'Mật khẩu hiện tại'],
        ['newPassword', 'Mật khẩu mới'],
        ['confirmPassword', 'Xác nhận mật khẩu mới']
      ]
    : [
        ['newPassword', 'Mật khẩu mới'],
        ['confirmPassword', 'Xác nhận mật khẩu mới']
      ];

  return (
    <>
      {fields.map(([key, label]) => (
        <React.Fragment key={key}>

          {current && key === 'newPassword' && (
            <Divider />
          )}

          <TextField
            fullWidth
            label={label}
            type="password"
            required

            autoComplete={
              key === 'currentPassword'
                ? 'current-password'
                : 'new-password'
            }

            value={form[key] || ''}

            onChange={e =>
              setForm(old => ({
                ...old,
                [key]: e.target.value
              }))
            }

            inputProps={{
              minLength:
                key === 'currentPassword' ? 1 : 8,

              maxLength: 128
            }}

            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SecurityIcon
                    type={
                      key === 'currentPassword'
                        ? 'key'
                        : 'lock'
                    }
                    size={20}
                  />
                </InputAdornment>
              )
            }}

            helperText={
              key === 'newPassword'
                ? 'Ít nhất 8 ký tự, gồm chữ và số.'
                : undefined
            }

            sx={fieldStyle}
          />
        </React.Fragment>
      ))}
    </>
  );
}

// ==================================================
// TRANG KHÔI PHỤC MẬT KHẨU
// ==================================================

export function RecoverPassword() {
  const [form, setForm] = useState({
    identifier: '',
    code: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [challengeId, setChallenge] = useState(null);
  const [message, setMessage] = useState('');

  const write = useWrite();

  // ================================================
  // LOGIC KHÔI PHỤC MẬT KHẨU - GIỮ NGUYÊN
  // ================================================

  const submit = async e => {
    e.preventDefault();

    const response = await write.run(() =>
      request(
        challengeId
          ? '/auth/password-reset/confirm'
          : '/auth/password-reset/request',

        {
          method: 'POST',

          body: challengeId
            ? {
                challengeId,
                code: form.code,
                newPassword: form.newPassword,
                confirmPassword: form.confirmPassword
              }
            : {
                identifier: form.identifier
              }
        }
      )
    );

    if (response) {
      setMessage(response.message);

      if (challengeId) {
        setChallenge(null);

        setForm({
          identifier: '',
          code: '',
          newPassword: '',
          confirmPassword: ''
        });
      } else {
        setChallenge(response.data.challengeId);
      }
    }
  };

  // ================================================
  // GIAO DIỆN KHÔI PHỤC MẬT KHẨU
  // ================================================

  return (
    <SecurityLayout
      title="Khôi phục mật khẩu"
      description="Xác minh qua số điện thoại đã đăng ký."
      icon="key"
    >
      <Stack
        component="form"
        spacing={2.5}
        onSubmit={submit}
        sx={{ width: '100%' }}
      >
        {challengeId ? (
          <>
            <Alert
              severity="info"
              sx={{ borderRadius: 2 }}
            >
              Nhập mã 8 chữ số nhận được qua kênh đã
              đăng ký. Mã có hiệu lực 10 phút, tối đa
              5 lần thử.
            </Alert>

            {/* Mã xác minh */}
            <TextField
              fullWidth
              label="Mã xác minh"
              required
              value={form.code}

              onChange={e =>
                setForm(old => ({
                  ...old,
                  code: e.target.value
                }))
              }

              inputProps={{
                pattern: '[0-9]{8}',
                maxLength: 8,
                inputMode: 'numeric'
              }}

              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SecurityIcon
                      type="shield"
                      size={20}
                    />
                  </InputAdornment>
                )
              }}

              sx={fieldStyle}
            />

            <Divider />

            {/* Nhập mật khẩu mới */}
            <PasswordFields
              form={form}
              setForm={setForm}
            />
          </>
        ) : (
          <TextField
            fullWidth
            label="Số điện thoại đã đăng ký"
            required

            value={form.identifier}

            onChange={e =>
              setForm(old => ({
                ...old,
                identifier: e.target.value
              }))
            }

            inputProps={{
              maxLength: 200
            }}

            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SecurityIcon
                    type="phone"
                    size={20}
                  />
                </InputAdornment>
              )
            }}

            sx={fieldStyle}
          />
        )}

        {/* Thông báo */}
        {message && (
          <Alert
            severity="info"
            sx={{ borderRadius: 2 }}
          >
            {message}
          </Alert>
        )}

        {/* Thông báo lỗi */}
        <ErrorNotice
          error={write.failure?.message}
        />

        {/* Các nút chức năng */}
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          <Button
            fullWidth
            type="submit"
            variant="contained"
            disabled={write.busy}

            startIcon={
              <SecurityIcon
                type="key"
                size={19}
              />
            }

            sx={buttonStyle}
          >
            {challengeId
              ? 'Đặt lại mật khẩu'
              : 'Yêu cầu mã xác minh'}
          </Button>

          {challengeId && (
            <Button
              fullWidth
              variant="outlined"
              disabled={write.busy}

              onClick={() => {
                setChallenge(null);
                setMessage('');
                write.clear();
              }}

              sx={buttonStyle}
            >
              Yêu cầu mã mới
            </Button>
          )}

          <Divider />

          <Button
            component={Link}
            to="/auth/login"

            startIcon={
              <SecurityIcon
                type="arrow"
                size={18}
              />
            }

            sx={{
              alignSelf: 'center',
              borderRadius: 2,
              px: 3
            }}
          >
            Về đăng nhập
          </Button>
        </Stack>
      </Stack>
    </SecurityLayout>
  );
}

// ==================================================
// TRANG ĐỔI MẬT KHẨU
// ==================================================

export default function AccountSecurity() {
  const auth = useAuth();
  const navigate = useNavigate();
  const write = useWrite();

  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  // ================================================
  // LOGIC ĐỔI MẬT KHẨU - GIỮ NGUYÊN
  // ================================================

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
          message:
            'Đã đổi mật khẩu. Đăng nhập bằng mật khẩu mới.'
        }
      });
    }
  };

  // ================================================
  // GIAO DIỆN ĐỔI MẬT KHẨU
  // ================================================

  return (
    <SecurityLayout
      title="Đổi mật khẩu"
      icon="shield"
    >
      <Stack
        component="form"
        spacing={2.5}
        onSubmit={change}

        sx={{
          width: '100%',
          mx: 'auto'
        }}
      >
        {/* Các trường nhập mật khẩu */}
        <PasswordFields
          form={form}
          setForm={setForm}
          current
        />

        {/* Thông báo lỗi */}
        <ErrorNotice
          error={write.failure?.message}
        />

        {/* Nút xác nhận đổi mật khẩu */}
        <Box
          sx={{
            width: '100%',
            pt: 1
          }}
        >
          <Divider sx={{ mb: 2.5 }} />

          <Button
            fullWidth
            type="submit"
            variant="contained"
            disabled={write.busy}

            startIcon={
              <SecurityIcon
                type="lock"
                size={19}
              />
            }

            sx={buttonStyle}
          >
            Đổi mật khẩu và đăng nhập lại
          </Button>
        </Box>
      </Stack>
    </SecurityLayout>
  );
}
