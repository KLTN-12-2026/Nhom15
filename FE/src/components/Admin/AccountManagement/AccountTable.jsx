import styled from "@emotion/styled";
import CircleIcon from "@mui/icons-material/Circle";
import LockIcon from "@mui/icons-material/Lock";
import LockOpenIcon from "@mui/icons-material/LockOpen";
import KeyIcon from "@mui/icons-material/Key";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { enqueueSnackbar } from "notistack";
import PropTypes from "prop-types";
import React, { useState } from "react";
import {
  adminChangePassword,
  toggleLockAccount,
  updateUserRole,
  getDoctorProfiles,
} from "../../../services/admin/AccountServices";

const CustomText = styled(Typography)(() => ({
  fontSize: "14px !important",
}));

const ROLE_LABELS = {
  User: "Bệnh nhân",
  Doctor: "Bác sĩ",
  HeadDoctor: "Trưởng khoa",
  Nurse: "Điều dưỡng",
  HeadNurse: "Điều dưỡng trưởng",
  LaboratoryTechnician: "Kỹ thuật viên XN",
  Cashier: "Thu ngân",
  Pharmacist: "Dược sĩ",
  SupportAgent: "Hỗ trợ viên",
  Admin: "Quản trị viên",
};

function Row({ row, onRefresh }) {
  // Dialog đổi mật khẩu
  const [openPassDialog, setOpenPassDialog] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [requireFirstLogin, setRequireFirstLogin] = useState(true);

  // Dialog phân quyền
  const [openRoleDialog, setOpenRoleDialog] = useState(false);
  const [selectedRole, setSelectedRole] = useState(row.role || "User");
  const [selectedNurseType, setSelectedNurseType] = useState(
    row.nurseType || "CLINICAL_NURSE"
  );

  const [doctorProfiles, setDoctorProfiles] = useState([]);
  const [doctorId, setDoctorId] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleError, setRoleError] = useState('');
  const openRoles = async () => {
    setSelectedRole(row.role || 'User'); setSelectedNurseType(row.nurseType || 'CLINICAL_NURSE');
    setDoctorProfiles([]); setDoctorId(''); setSpecialty(''); setRoleError(''); setRoleBusy(true); setOpenRoleDialog(true);
    const result = await getDoctorProfiles();
    if (result.success) {
      const profiles = result.data.data;
      const own = profiles.find(item => item.userId === row._id);
      setDoctorProfiles(profiles.filter(item => !item.userId || item.userId === row._id));
      setDoctorId(own?._id || '');
    } else setRoleError(result.error || 'Chưa tải được hồ sơ bác sĩ.');
    setRoleBusy(false);
  };

  const handleToggleLock = async () => {
    const res = await toggleLockAccount(row._id, !row.isLocked);
    if (res.success) {
      enqueueSnackbar(res.data.message || "Cập nhật trạng thái thành công!", {
        variant: "success",
      });
      if (onRefresh) onRefresh();
    } else {
      enqueueSnackbar(res.error || "Thao tác thất bại!", { variant: "error" });
    }
  };

  const handleSavePassword = async () => {
    if (newPassword.trim().length < 8) {
      enqueueSnackbar("Mật khẩu mới phải từ 6 ký tự trở lên!", {
        variant: "error",
      });
      return;
    }
    const res = await adminChangePassword(row._id, {
      newPassword: newPassword.trim(),
      requireFirstLoginChange: requireFirstLogin,
    });
    if (res.success) {
      enqueueSnackbar(res.data.message || "Đổi mật khẩu thành công!", {
        variant: "success",
      });
      setOpenPassDialog(false);
      if (onRefresh) onRefresh();
    } else {
      enqueueSnackbar(res.error || "Đổi mật khẩu thất bại!", {
        variant: "error",
      });
    }
  };

  const handleSaveRole = async () => {
    if (roleBusy || roleError) return;
    setRoleBusy(true);
    const res = await updateUserRole(row._id, {
      role: selectedRole,
      ...(["Doctor", "HeadDoctor"].includes(selectedRole) ? (doctorId ? { doctorId } : { specialty: specialty.trim() }) : {}),
      nurseType:
        selectedRole === "Nurse" || selectedRole === "HeadNurse"
          ? selectedNurseType
          : null,
    });
    if (res.success) {
      enqueueSnackbar(res.data.message || "Phân quyền thành công!", {
        variant: "success",
      });
      setOpenRoleDialog(false);
      if (onRefresh) onRefresh();
    } else {
      enqueueSnackbar(res.error || "Phân quyền thất bại!", {
        variant: "error",
      });
    }
    setRoleBusy(false);
  };

  return (
    <>
      <TableRow hover>
        <TableCell>
          <CustomText sx={{ fontWeight: 500 }}>{row.fullName}</CustomText>
        </TableCell>
        <TableCell>
          <CustomText>{row.phoneNumber}</CustomText>
        </TableCell>
        <TableCell>
          <CustomText>{ROLE_LABELS[row.role] || row.role}</CustomText>
        </TableCell>
        <TableCell>
          <Stack direction={"row"} spacing={1} alignItems={"center"}>
            <CircleIcon
              sx={{
                fontSize: 10,
                color: row.isLocked ? "#c52700" : "#00C58D",
              }}
            />
            <CustomText>
              {row.isLocked ? "Đã bị khóa" : "Còn hoạt động"}
            </CustomText>
          </Stack>
        </TableCell>
        <TableCell align="center">
          <Stack direction="row" spacing={0.5} justifyContent="center">
            <Tooltip title={row.isLocked ? "Mở khóa tài khoản" : "Khóa tài khoản"}>
              <IconButton
                size="small"
                color={row.isLocked ? "success" : "error"}
                onClick={handleToggleLock}
              >
                {row.isLocked ? (
                  <LockOpenIcon fontSize="small" />
                ) : (
                  <LockIcon fontSize="small" />
                )}
              </IconButton>
            </Tooltip>

            <Tooltip title="Đổi / Cấp lại mật khẩu">
              <IconButton
                size="small"
                color="warning"
                onClick={() => {
                  setNewPassword("");
                  setOpenPassDialog(true);
                }}
              >
                <KeyIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            <Tooltip title="Phân quyền">
              <IconButton
                size="small"
                color="primary"
                onClick={openRoles}
              >
                <AdminPanelSettingsIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        </TableCell>
      </TableRow>

      {/* DIALOG ĐỔI MẬT KHẨU */}
      <Dialog
        open={openPassDialog}
        onClose={() => setOpenPassDialog(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Đổi mật khẩu: {row.fullName}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              fullWidth
              label="Mật khẩu mới"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={requireFirstLogin}
                  onChange={(e) => setRequireFirstLogin(e.target.checked)}
                />
              }
              label="Bắt buộc người dùng đổi lại mật khẩu ở lần đăng nhập tới"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenPassDialog(false)}>Hủy</Button>
          <Button variant="contained" onClick={handleSavePassword}>
            Lưu mật khẩu
          </Button>
        </DialogActions>
      </Dialog>

      {/* DIALOG PHÂN QUYỀN */}
      <Dialog
        open={openRoleDialog}
        onClose={() => setOpenRoleDialog(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Phân quyền: {row.fullName}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select
              fullWidth
              label="Chọn vai trò"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
            >
              {Object.entries(ROLE_LABELS).map(([val, label]) => (
                <MenuItem key={val} value={val}>
                  {label} ({val})
                </MenuItem>
              ))}
            </TextField>

            {roleError && <Typography color="error">{roleError}</Typography>}
            {['Doctor', 'HeadDoctor'].includes(selectedRole) && <>
              <TextField select fullWidth label="Liên kết hồ sơ bác sĩ" value={doctorId} onChange={event => setDoctorId(event.target.value)} disabled={roleBusy || Boolean(roleError)} helperText="Chọn hồ sơ có sẵn để giữ nguyên các lượt khám và lịch làm việc.">
                <MenuItem value="">Tạo hồ sơ bác sĩ mới</MenuItem>
                {doctorProfiles.map(item => <MenuItem key={item._id} value={item._id} disabled={!item.isActive}>{item.doctorCode} — {item.fullName} ({item.specialty}){!item.isActive ? ' — Ngừng hoạt động' : ''}</MenuItem>)}
              </TextField>
              {!doctorId && <TextField fullWidth required label="Chuyên khoa" value={specialty} onChange={event => setSpecialty(event.target.value)} inputProps={{ maxLength: 150 }} helperText="Họ tên và số điện thoại lấy từ tài khoản này." />}
            </>}
            {(selectedRole === "Nurse" || selectedRole === "HeadNurse") && (
              <TextField
                select
                fullWidth
                label="Loại điều dưỡng"
                value={selectedNurseType}
                onChange={(e) => setSelectedNurseType(e.target.value)}
              >
                <MenuItem value="CLINICAL_NURSE">
                  Điều dưỡng phòng khám (CLINICAL_NURSE)
                </MenuItem>
                <MenuItem value="INPATIENT_NURSE">
                  Điều dưỡng nội trú (INPATIENT_NURSE)
                </MenuItem>
              </TextField>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenRoleDialog(false)}>Hủy</Button>
          <Button variant="contained" onClick={handleSaveRole} disabled={roleBusy || Boolean(roleError)}>
            Lưu quyền
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function AccountTable(props) {
  const {
    count,
    onPageChange,
    onRowsPerPageChange,
    page,
    rowsPerPage,
    items,
    onRefresh,
  } = props;

  return (
    <>
      <Box sx={{ width: "100%" }}>
        <Table
          sx={{
            "& .MuiTableCell-sizeMedium": {
              paddingX: "20px !important",
            },
          }}
        >
          <TableHead sx={{ bgcolor: "#F5F6FA" }}>
            <TableRow>
              <TableCell style={{ width: "26%" }}>
                <CustomText style={{ fontWeight: "500" }} color={"#101828"}>
                  Họ tên
                </CustomText>
              </TableCell>
              <TableCell style={{ width: "18%" }}>
                <CustomText style={{ fontWeight: "500" }} color={"#101828"}>
                  Số điện thoại
                </CustomText>
              </TableCell>
              <TableCell style={{ width: "20%" }}>
                <CustomText style={{ fontWeight: "500" }} color={"#101828"}>
                  Vai trò
                </CustomText>
              </TableCell>
              <TableCell style={{ width: "18%" }}>
                <CustomText style={{ fontWeight: "500" }} color={"#101828"}>
                  Trạng thái
                </CustomText>
              </TableCell>
              <TableCell align="center" style={{ width: "18%" }}>
                <CustomText style={{ fontWeight: "500" }} color={"#101828"}>
                  Thao tác
                </CustomText>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items?.map((row) => (
              <Row key={row._id} row={row} onRefresh={onRefresh} />
            ))}
          </TableBody>
        </Table>
      </Box>
      <TablePagination
        component="div"
        count={count}
        onPageChange={onPageChange}
        onRowsPerPageChange={onRowsPerPageChange}
        page={page - 1}
        rowsPerPage={rowsPerPage}
        rowsPerPageOptions={[5, 10, 25]}
      />
    </>
  );
}

AccountTable.propTypes = {
  count: PropTypes.number,
  items: PropTypes.array,
  onPageChange: PropTypes.func,
  onRowsPerPageChange: PropTypes.func,
  page: PropTypes.number,
  rowsPerPage: PropTypes.number,
  onRefresh: PropTypes.func,
};

export default AccountTable;