
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const connectDB = require('./config/db');
const patientRoutes = require('./routes/patientRoutes');
const visitRoutes = require('./routes/visitRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const authRoutes = require('./routes/authRoutes');

const app = express();

app.use(cors());
app.use(express.json());
app.use('/api/care', require('./routes/careRoutes'));
app.use('/api/lab-tests', require('./routes/labTestRoutes'));
app.use('/api/lab-orders', require('./routes/labOrderRoutes'));
app.use('/api/visits/:visitId/clinical-record', require('./routes/clinicalRecordRoutes'));
app.use('/api/appointment-registrations', require('./routes/appointmentRegistrationRoutes'));

app.get('/', (req, res) => {
    res.status(200).json({
        message: 'Hospital Management API is running!'
    });
});

app.use('/api/patients', patientRoutes);
app.use('/api/visits', visitRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/auth', authRoutes);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();

    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
};

startServer();

