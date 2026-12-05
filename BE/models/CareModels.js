const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = model => ({ type: Schema.Types.ObjectId, ref: model, required: true });
const integer = (min = 0, max = 1000000000) => ({ type: Number, required: true, min, max, validate: Number.isSafeInteger });
const version = { ...integer(), default: 0 };
const change = new Schema({ at: { type: Date, required: true }, reason: { type: String, required: true, maxlength: 1000 }, previous: { type: Schema.Types.Mixed, required: true } }, { _id: false });
const define = (name, fields, collection, indexes = []) => {
  const schema = new Schema(fields, { timestamps: true, collection, bufferCommands: false, strict: 'throw' });
  for (const [keys, options] of indexes) schema.index(keys, options);
  return mongoose.model(name, schema);
};

exports.PatientHistory = define('CarePatientHistory', {
  patientId: { ...ref('Patient'), unique: true, immutable: true },
  medicalHistory: { type: String, maxlength: 5000, default: '' },
  allergiesStatus: { type: String, enum: ['unknown', 'none', 'known'], required: true },
  allergies: [{ type: String, maxlength: 200 }],
  chronicStatus: { type: String, enum: ['unknown', 'none', 'known'], required: true },
  chronicConditions: [{ type: String, maxlength: 200 }],
  familyHistory: { type: String, maxlength: 2000, default: '' }, notes: { type: String, maxlength: 2000, default: '' },
  version, history: { type: [change], default: [] }
}, 'patienthistories');

exports.Medicine = define('CareMedicine', {
  code: { type: String, required: true, unique: true, maxlength: 30 },
  name: { type: String, required: true, maxlength: 150 },
  genericName: { type: String, maxlength: 150, default: '' }, strength: { type: String, maxlength: 100, default: '' },
  dosageForm: { type: String, maxlength: 100, default: '' }, unit: { type: String, required: true, maxlength: 30 },
  price: { ...integer(), default: 0 }, notes: { type: String, maxlength: 2000, default: '' },
  isActive: { type: Boolean, default: true }, version, history: { type: [change], default: [] }
}, 'medicines');

exports.MedicineBatch = define('CareMedicineBatch', {
  medicineId: { ...ref('CareMedicine'), immutable: true }, batchCode: { type: String, required: true, maxlength: 50, immutable: true },
  expiryDate: { type: String, required: true }, quantity: integer(), unitCost: integer(),
  isActive: { type: Boolean, default: true }, version, history: { type: [change], default: [] }
}, 'medicinebatches', [[{ medicineId: 1, batchCode: 1 }, { unique: true }], [{ medicineId: 1, expiryDate: 1 }, {}]]);

exports.StockMovement = define('CareStockMovement', {
  medicineId: ref('CareMedicine'), batchId: ref('CareMedicineBatch'),
  type: { type: String, enum: ['receive', 'adjust', 'dispense', 'batch_update'], required: true },
  quantityChange: { type: Number, required: true, validate: Number.isSafeInteger },
  beforeQuantity: integer(), afterQuantity: integer(), reason: { type: String, required: true, maxlength: 1000 },
  prescriptionId: { type: Schema.Types.ObjectId, ref: 'CarePrescription' }
}, 'stockmovements', [[{ batchId: 1, createdAt: -1 }, {}]]);

const medicineSnapshot = new Schema({ code: String, name: String, genericName: String, strength: String, dosageForm: String, unit: String, price: Number }, { _id: false });
const line = new Schema({ medicineId: ref('CareMedicine'), medicine: { type: medicineSnapshot, required: true }, quantity: integer(1, 100000), dosage: { type: String, required: true, maxlength: 300 }, instructions: { type: String, maxlength: 1000, default: '' } }, { _id: false });
const allocation = new Schema({ medicineId: ref('CareMedicine'), batchId: ref('CareMedicineBatch'), batchCode: String, expiryDate: String, quantity: integer(1, 100000) }, { _id: false });
exports.Prescription = define('CarePrescription', {
  visitId: { ...ref('Visit'), unique: true, immutable: true }, patientId: { ...ref('Patient'), immutable: true }, doctorId: { ...ref('Doctor'), immutable: true },
  lines: { type: [line], default: [] }, treatmentPlan: { type: String, required: true, maxlength: 5000 },
  status: { type: String, enum: ['draft', 'issued', 'dispensed', 'cancelled'], default: 'draft' },
  issuedAt: Date, dispensedAt: Date, cancelReason: { type: String, maxlength: 1000 },
  allocations: { type: [allocation], default: [] }, version, history: { type: [change], default: [] }
}, 'prescriptions', [[{ patientId: 1, createdAt: -1 }, {}]]);

exports.FollowUp = define('CareFollowUp', {
  visitId: { ...ref('Visit'), immutable: true }, patientId: { ...ref('Patient'), immutable: true }, doctorId: ref('Doctor'),
  startAt: { type: Date, required: true }, endAt: { type: Date, required: true }, reason: { type: String, required: true, maxlength: 2000 },
  status: { type: String, enum: ['scheduled', 'arrived', 'cancelled'], default: 'scheduled' },
  newVisitId: { type: Schema.Types.ObjectId, ref: 'Visit' }, cancelReason: { type: String, maxlength: 1000 },
  version, history: { type: [change], default: [] }
}, 'followupappointments', [[{ doctorId: 1, startAt: 1, status: 1 }, {}], [{ patientId: 1, startAt: -1 }, {}]]);

exports.ImagingService = define('CareImagingService', {
  code: { type: String, required: true, unique: true, maxlength: 30 }, name: { type: String, required: true, maxlength: 150 },
  modality: { type: String, required: true, maxlength: 100 }, bodyPart: { type: String, maxlength: 100, default: '' },
  price: { ...integer(), default: 0 }, notes: { type: String, maxlength: 2000, default: '' },
  isActive: { type: Boolean, default: true }, version
}, 'imagingservices');
const imagingSnapshot = new Schema({ code: String, name: String, modality: String, bodyPart: String, price: Number }, { _id: false });
const report = new Schema({ findings: { type: String, required: true, maxlength: 10000 }, conclusion: { type: String, required: true, maxlength: 5000 }, links: [{ type: String, maxlength: 1000 }], recordedAt: { type: Date, required: true } }, { _id: false });
exports.ImagingOrder = define('CareImagingOrder', {
  visitId: ref('Visit'), patientId: ref('Patient'), doctorId: ref('Doctor'), serviceId: ref('CareImagingService'),
  service: { type: imagingSnapshot, required: true }, note: { type: String, maxlength: 2000, default: '' },
  status: { type: String, enum: ['pending', 'completed', 'cancelled'], default: 'pending' }, result: report,
  cancelReason: { type: String, maxlength: 1000 }, version, history: { type: [change], default: [] }
}, 'imagingorders', [[{ visitId: 1, createdAt: -1 }, {}]]);
