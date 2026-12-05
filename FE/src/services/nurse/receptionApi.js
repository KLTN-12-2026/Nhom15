import { post } from '../AxiosInstance';

export const receiveBooking = (bookingCode, roomId, identityNumber) => post('/nurse/bookings/accept', {
  bookingCode, ...(roomId ? { roomId } : {}), ...(identityNumber ? { identityNumber } : {})
});
