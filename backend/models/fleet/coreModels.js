import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    latitude: { type: Number },
    longitude: { type: Number }
  },
  { _id: false }
);

const registrationInfoSchema = new mongoose.Schema(
  {
    registrationNumber: { type: String, trim: true },
    registrationDate: { type: Date },
    expiryDate: { type: Date },
    issuingAuthority: { type: String, trim: true },
    plateRegion: { type: String, trim: true }
  },
  { _id: false }
);

const vehicleSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    manufacturer: { type: String, trim: true },
    model: { type: String, trim: true },
    modelyear: { type: Number },
    type: {
      type: String,
      enum: ['sedan', 'suv', 'pickup', 'van', 'truck', 'bus', 'motorcycle', 'electric', 'other'],
      default: 'sedan'
    },
    platnumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
    chassisnumber: { type: String, trim: true },
    enginenumber: { type: String, trim: true },
    color: { type: String, trim: true },
    fueltype: {
      type: String,
      enum: ['petrol', 'diesel', 'electric', 'hybrid', 'other'],
      default: 'petrol'
    },
    ownershiptype: {
      type: String,
      enum: ['owned', 'rented', 'leased'],
      default: 'owned'
    },
    seatingcapacity: { type: Number, default: 4 },
    loadcapacity: { type: Number, default: 0 },
    currentmileage: { type: Number, default: 0, min: 0 },
    currentfuellevel: { type: Number, default: 100, min: 0, max: 100 },
    currentbatterylevel: { type: Number, min: 0, max: 100 },
    status: {
      type: String,
      enum: ['available', 'assigned', 'in_trip', 'maintenance', 'inactive', 'retired'],
      default: 'available'
    },
    registrationinfo: { type: registrationInfoSchema, default: () => ({}) },
    currentdriver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    currentassignment: { type: mongoose.Schema.Types.ObjectId, ref: 'VehicleAssignment', default: null },
    notes: { type: String, trim: true },
    documents: [{ type: String, trim: true }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'vehicles' }
);

const vehicleRentalSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    rentalcompany: { type: String, required: true, trim: true },
    ownername: { type: String, trim: true },
    ownercontact: { type: String, trim: true },
    startdate: { type: Date, required: true },
    enddate: { type: Date },
    durationtype: { type: String, enum: ['day', 'month', 'year'], default: 'month' },
    rentalcost: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'ETB', trim: true },
    paymentfrequency: { type: String, enum: ['daily', 'weekly', 'monthly', 'yearly'], default: 'monthly' },
    paymentduedate: { type: Date },
    withdriver: { type: Boolean, default: false },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    driverpaymentresponsibility: { type: String, enum: ['company', 'owner', 'shared'], default: 'company' },
    driverpaymentamount: { type: Number, default: 0, min: 0 },
    agreement: { type: String, trim: true },
    approvalstatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    rentalstatus: { type: String, enum: ['active', 'expired', 'terminated', 'pending'], default: 'pending' },
    terminationdate: { type: Date },
    terminationreason: { type: String, trim: true },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'vehicle_rentals' }
);

const driverSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    drivinglicense: {
      licenseNumber: { type: String, trim: true },
      licenseType: { type: String, trim: true },
      issueDate: { type: Date },
      expiryDate: { type: Date },
      issuingAuthority: { type: String, trim: true },
      frontImage: { type: String, trim: true },
      backImage: { type: String, trim: true }
    },
    driverstatus: {
      type: String,
      enum: ['active', 'inactive', 'suspended'],
      default: 'active'
    },
    availabilitystatus: {
      type: String,
      enum: ['available', 'assigned', 'unavailable', 'leave'],
      default: 'available'
    },
    drivingexperienceyears: { type: Number, default: 0, min: 0 },
    emergencycontact: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
      relationship: { type: String, trim: true }
    },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'drivers' }
);

const vehicleAssignmentSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', required: true },
    assignmenttype: {
      type: String,
      enum: ['permanent', 'temporary', 'trip-based'],
      default: 'trip-based'
    },
    startdate: { type: Date, required: true, default: Date.now },
    enddate: { type: Date },
    startmileage: { type: Number, min: 0 },
    endmileage: { type: Number, min: 0 },
    handovercondition: { type: String, trim: true },
    handoverimages: [{ type: String, trim: true }],
    handovernotes: { type: String, trim: true },
    returncondition: { type: String, trim: true },
    returnimages: [{ type: String, trim: true }],
    returnnotes: { type: String, trim: true },
    assignedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvalstatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
    assignmentstatus: { type: String, enum: ['active', 'returned', 'cancelled', 'pending'], default: 'active' },
    returnedat: { type: Date },
    notes: { type: String, trim: true }
  },
  { timestamps: true, collection: 'vehicle_assignments' }
);

const vehicleRequestSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },
    requestedByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    department: { type: String, trim: true },
    position: { type: String, trim: true },
    requesttype: {
      type: String,
      enum: ['official_trip', 'field_visit', 'delivery', 'client_pickup', 'airport', 'errand', 'other'],
      default: 'official_trip'
    },
    purpose: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    startlocation: { type: locationSchema, default: () => ({}) },
    destination: { type: locationSchema, default: () => ({}) },
    traveldate: { type: Date, required: true },
    departuretime: { type: Date },
    expectedreturntime: { type: Date },
    passengercount: { type: Number, default: 1, min: 1 },
    additionalpassengers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }],
    priority: { type: String, enum: ['low', 'normal', 'high', 'emergency'], default: 'normal' },
    attachments: [{ type: String, trim: true }],
    specialinstructions: { type: String, trim: true },
    approvalrequest: { type: mongoose.Schema.Types.ObjectId, ref: 'FleetApprovalRequest', default: null },
    assignedvehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null },
    assigneddriver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
    fulfillmenttype: {
      type: String,
      enum: ['company_fleet', 'external_ride'],
      default: 'company_fleet'
    },
    rideprovider: { type: String, trim: true },
    ridedrivername: { type: String, trim: true },
    ridepaymentmethod: { type: String, trim: true },
    ridepaymentaccount: { type: String, trim: true },
    estimatedfare: { type: Number, default: 0, min: 0 },
    actualfare: { type: Number, default: 0, min: 0 },
    paidamount: { type: Number, default: 0, min: 0 },
    paymentstatus: { type: String, enum: ['unpaid', 'partial', 'paid'], default: 'unpaid' },
    paymentdate: { type: Date },
    paidby: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    requeststatus: {
      type: String,
      enum: ['pending', 'approved', 'assigned', 'ride_approved', 'receipt_submitted', 'in_progress', 'completed', 'rejected', 'cancelled'],
      default: 'pending'
    },
    rejectionreason: { type: String, trim: true },
    cancellationreason: { type: String, trim: true },
    notes: { type: String, trim: true }
  },
  { timestamps: true, collection: 'employee_vehicle_requests' }
);

const tripSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'VehicleRequest', default: null },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', required: true },
    employees: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }],
    requestedByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    triptype: {
      type: String,
      enum: ['employee_request', 'delivery', 'installation', 'import_pickup', 'maintenance', 'other'],
      default: 'employee_request'
    },
    purpose: { type: String, required: true, trim: true },
    startlocation: { type: locationSchema, default: () => ({}) },
    destination: { type: locationSchema, default: () => ({}) },
    planneddeparturetime: { type: Date },
    actualdeparturetime: { type: Date },
    plannedarrivaltime: { type: Date },
    actualarrivaltime: { type: Date },
    planneddistance: { type: Number, min: 0 },
    actualdistance: { type: Number, min: 0 },
    startmileage: { type: Number, min: 0 },
    endmileage: { type: Number, min: 0 },
    startfuellevel: { type: Number, min: 0, max: 100 },
    endfuellevel: { type: Number, min: 0, max: 100 },
    tripstatus: {
      type: String,
      enum: ['scheduled', 'in_progress', 'delayed', 'completed', 'cancelled'],
      default: 'scheduled'
    },
    departurenotes: { type: String, trim: true },
    completionnotes: { type: String, trim: true },
    delayreason: { type: String, trim: true },
    cancellationreason: { type: String, trim: true },
    expenses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'VehicleExpense' }],
    totalexpense: { type: Number, default: 0, min: 0 },
    receipts: [{ type: String, trim: true }],
    passengerconfirmation: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    completedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    completedat: { type: Date },
    approvalrequest: { type: mongoose.Schema.Types.ObjectId, ref: 'FleetApprovalRequest', default: null },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'trips' }
);

export const Vehicle = mongoose.model('Vehicle', vehicleSchema);
export const VehicleRental = mongoose.model('VehicleRental', vehicleRentalSchema);
export const Driver = mongoose.model('Driver', driverSchema);
export const VehicleAssignment = mongoose.model('VehicleAssignment', vehicleAssignmentSchema);
export const VehicleRequest = mongoose.model('VehicleRequest', vehicleRequestSchema);
export const Trip = mongoose.model('Trip', tripSchema);
export { locationSchema };
