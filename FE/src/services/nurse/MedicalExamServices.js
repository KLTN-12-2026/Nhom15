import { receiveBooking } from './receptionApi';
export const accepctPatientBooking = (bookingCode, roomId) => receiveBooking(bookingCode, roomId);
export const accepcNonPatientBooking = (bookingCode, identityNumber, roomId) => receiveBooking(bookingCode, roomId, identityNumber);
