import React from 'react';
import { Alert } from '@mui/material';
import { ApiErrors, BusyBar, PageHeading } from '../ui';
import VisitTable from './VisitTable';

export default function Queue({ area }) {
  const nurse = area === 'nurse';
  return <>
    <PageHeading title={nurse ? 'Điều dưỡng · Dấu hiệu sinh tồn' : 'Bác sĩ · Lượt khám'} description={nurse
      ? 'Chọn đúng lượt đã được tiếp nhận để ghi và xem lại các chỉ số.'
      : 'Tiếp nhận lượt đang chờ, xem triệu chứng và chỉ số, cập nhật trạng thái khám.'} />
    <BusyBar /><ApiErrors names={['doctors']} />
    {!nurse && <Alert severity="info" sx={{ mb: 3 }}>Hiện BE hỗ trợ thông tin lượt khám, dấu hiệu sinh tồn và trạng thái. Chẩn đoán, chỉ định xét nghiệm và đơn thuốc sẽ được nối khi có API lưu tương ứng.</Alert>}
    <VisitTable area={area} />
  </>;
}
