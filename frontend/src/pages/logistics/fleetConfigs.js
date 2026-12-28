import { getEmployeeFullName } from '../../utils/rbac';

const fmtDate = (v) => (v ? new Date(v).toLocaleDateString() : '-');
const fmtVehicle = (v) => (v ? `${v.name || v.code} (${v.platnumber || ''})` : '-');
const fmtDriver = (d) => (d?.employee ? getEmployeeFullName(d.employee) : d?.code || '-');

export const FLEET_RESOURCES = {
  vehicles: {
    key: 'vehicles',
    entityType: 'Vehicle',
    title: 'Vehicles',
    subtitle: 'Company & rented fleet registry (managed by CAO).',
    serviceKey: 'vehicles',
    adminCreate: true,
    adminEdit: true,
    adminDelete: true,
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'name', label: 'Name' },
      { key: 'platnumber', label: 'Plate #' },
      { key: 'type', label: 'Type' },
      { key: 'fueltype', label: 'Fuel' },
      { key: 'currentmileage', label: 'Mileage (km)' },
      { key: 'currentdriver', label: 'Driver', render: (r) => fmtDriver(r.currentdriver) },
      { key: 'status', label: 'Status', isBadge: true }
    ],
    fields: [
      { name: 'name', label: 'Vehicle Name', required: true },
      { name: 'platnumber', label: 'Plate Number', required: true },
      { name: 'manufacturer', label: 'Manufacturer' },
      { name: 'model', label: 'Model' },
      { name: 'modelyear', label: 'Year', type: 'number' },
      { name: 'type', label: 'Type', type: 'select', allowCustomOther: true, customFieldName: 'othertype', options: ['sedan', 'suv', 'pickup', 'van', 'truck', 'bus', 'motorcycle', 'electric', 'other'] },
      { name: 'fueltype', label: 'Fuel Type', type: 'select', allowCustomOther: true, customFieldName: 'otherfueltype', options: ['petrol', 'diesel', 'electric', 'hybrid', 'other'] },
      { name: 'ownershiptype', label: 'Ownership', type: 'select', options: ['owned', 'rented', 'leased'] },
      { name: 'seatingcapacity', label: 'Seats', type: 'number', visibleWhen: { field: 'type', value: ['sedan', 'suv', 'pickup', 'van', 'bus', 'electric'] } },
      { name: 'loadcapacity', label: 'Load Capacity (kg)', type: 'number', visibleWhen: { field: 'type', value: ['pickup', 'van', 'truck'] } },
      { name: 'currentmileage', label: 'Current Mileage (km)', type: 'number' },
      { name: 'currentfuellevel', label: 'Fuel Level (%)', type: 'number', visibleWhen: { field: 'fueltype', value: ['petrol', 'diesel', 'hybrid', 'other'] } },
      { name: 'currentbatterylevel', label: 'Battery Level (%)', type: 'number', visibleWhen: { field: 'fueltype', value: ['electric', 'hybrid'] } },
      { name: 'status', label: 'Status', type: 'select', options: ['available', 'assigned', 'in_trip', 'maintenance', 'inactive', 'retired'] },
      { name: 'notes', label: 'Notes', type: 'textarea' }
    ]
  },
  drivers: {
    key: 'drivers',
    entityType: 'Driver',
    title: 'Drivers',
    subtitle: 'Registered company drivers with license details, experience, and documents (managed by CAO). Emergency contacts are pulled from HR.',
    serviceKey: 'drivers',
    adminCreate: true,
    adminEdit: true,
    adminDelete: true,
    loadEmployees: true,
    enableDocumentUpload: true,
    documentUploadLabel: 'Driving License & Other Documents (saved to Evidence)',
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'employee', label: 'Driver Name', render: (r) => getEmployeeFullName(r.employee) },
      { key: 'licenseNumber', label: 'License #', render: (r) => r.drivinglicense?.licenseNumber || '-' },
      { key: 'licenseType', label: 'License Type', render: (r) => r.drivinglicense?.licenseType || '-' },
      { key: 'licenseExpiry', label: 'Expiry', render: (r) => fmtDate(r.drivinglicense?.expiryDate) },
      { key: 'drivingexperienceyears', label: 'Exp (yrs)' },
      { key: 'availabilitystatus', label: 'Availability', isBadge: true },
      { key: 'driverstatus', label: 'Status', isBadge: true }
    ],
    fields: [
      { name: 'employee', label: 'Employee', type: 'employee_select', required: true },
      { name: 'drivingexperienceyears', label: 'Driving Experience (Years)', type: 'number', required: true },
      { name: 'drivinglicense.licenseNumber', label: 'License Number', required: true },
      {
        name: 'drivinglicense.licenseType',
        label: 'License Type / Grade',
        type: 'select',
        allowCustomOther: true,
        customFieldName: 'drivinglicense.otherLicenseType',
        required: true,
        options: ['auto', 'public_1', 'public_2', 'public_3', 'dry_cargo_1', 'dry_cargo_2', 'dry_cargo_3', 'heavy_truck', 'motorcycle', 'taxi', 'special_equipment', 'other']
      },
      { name: 'drivinglicense.issueDate', label: 'License Issue Date', type: 'date' },
      { name: 'drivinglicense.expiryDate', label: 'License Expiry Date', type: 'date', required: true },
      { name: 'drivinglicense.issuingAuthority', label: 'Issuing Authority' },
      { name: 'driverstatus', label: 'Driver Status', type: 'select', options: ['active', 'inactive', 'suspended'] },
      { name: 'availabilitystatus', label: 'Availability', type: 'select', options: ['available', 'assigned', 'unavailable', 'leave'] },
      { name: 'notes', label: 'Notes', type: 'textarea' }
    ]
  },
  assignments: {
    key: 'assignments',
    entityType: 'VehicleAssignment',
    title: 'Vehicle Assignments',
    subtitle: 'Assign vehicles to drivers and record handovers & returns.',
    serviceKey: 'assignments',
    adminCreate: true,
    loadVehicles: true,
    loadDrivers: true,
    returnAction: true,
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'vehicle', label: 'Vehicle', render: (r) => fmtVehicle(r.vehicle) },
      { key: 'driver', label: 'Driver', render: (r) => fmtDriver(r.driver) },
      { key: 'assignmenttype', label: 'Type' },
      { key: 'startdate', label: 'Start Date', render: (r) => fmtDate(r.startdate) },
      { key: 'assignmentstatus', label: 'Status', isBadge: true }
    ],
    fields: [
      { name: 'vehicle', label: 'Vehicle', type: 'vehicle_select', required: true },
      { name: 'driver', label: 'Driver', type: 'driver_select', required: true },
      { name: 'assignmenttype', label: 'Type', type: 'select', options: ['permanent', 'temporary', 'trip-based'] },
      { name: 'startdate', label: 'Start Date', type: 'date', required: true },
      { name: 'startmileage', label: 'Start Mileage', type: 'number' },
      { name: 'handovercondition', label: 'Handover Condition' },
      { name: 'handovernotes', label: 'Notes', type: 'textarea' }
    ]
  },
  rentals: {
    key: 'rentals',
    entityType: 'VehicleRental',
    title: 'Vehicle Rentals',
    subtitle: 'Third-party vehicle rental contracts (CAO only).',
    serviceKey: 'rentals',
    adminCreate: true,
    adminEdit: true,
    adminDelete: true,
    loadVehicles: true,
    loadDrivers: true,
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'vehicle', label: 'Vehicle', render: (r) => fmtVehicle(r.vehicle) },
      { key: 'rentalcompany', label: 'Company' },
      { key: 'rentalcost', label: 'Cost', render: (r) => `${r.rentalcost ?? 0} ${r.currency || 'ETB'}` },
      { key: 'startdate', label: 'Start', render: (r) => fmtDate(r.startdate) },
      { key: 'enddate', label: 'End', render: (r) => fmtDate(r.enddate) },
      { key: 'rentalstatus', label: 'Status', isBadge: true }
    ],
    fields: [
      { name: 'vehicle', label: 'Vehicle', type: 'vehicle_select', required: true },
      { name: 'rentalcompany', label: 'Rental Company', required: true },
      { name: 'ownername', label: 'Owner Name' },
      { name: 'ownercontact', label: 'Owner Contact' },
      { name: 'startdate', label: 'Start Date', type: 'date', required: true },
      { name: 'enddate', label: 'End Date', type: 'date' },
      { name: 'durationtype', label: 'Duration Type', type: 'select', options: ['day', 'month', 'year'] },
      { name: 'rentalcost', label: 'Rental Cost', type: 'number', required: true },
      { name: 'paymentfrequency', label: 'Payment Frequency', type: 'select', options: ['daily', 'weekly', 'monthly', 'yearly'] },
      { name: 'withdriver', label: 'Includes Driver?', type: 'select', options: ['false', 'true'], booleanValues: true },
      { name: 'driver', label: 'Rental Driver', type: 'driver_select', visibleWhen: { field: 'withdriver', value: 'true' } },
      { name: 'driverpaymentresponsibility', label: 'Driver Pay Responsibility', type: 'select', options: ['company', 'owner', 'shared'], visibleWhen: { field: 'withdriver', value: 'true' } },
      { name: 'driverpaymentamount', label: 'Driver Pay Amount (ETB)', type: 'number', visibleWhen: { field: 'withdriver', value: 'true' } },
      { name: 'rentalstatus', label: 'Status', type: 'select', options: ['pending', 'active', 'expired', 'terminated'] },
      { name: 'terminationdate', label: 'Termination Date', type: 'date', visibleWhen: { field: 'rentalstatus', value: 'terminated' } },
      { name: 'terminationreason', label: 'Termination Reason', type: 'textarea', visibleWhen: { field: 'rentalstatus', value: 'terminated' } },
      { name: 'notes', label: 'Notes', type: 'textarea' }
    ]
  },
  expenses: {
    key: 'expenses',
    entityType: 'VehicleExpense',
    title: 'Vehicle Expenses & Parking',
    subtitle: 'Drivers submit expenses; CAO approves and marks paid.',
    serviceKey: 'expenses',
    driverCreate: true,
    loadVehicles: true,
    approveAction: 'review',
    paymentConfig: { method: 'review', totalField: 'amount', paidField: 'paidamount', statusField: 'paymentstatus' },
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'vehicle', label: 'Vehicle', render: (r) => fmtVehicle(r.vehicle) },
      { key: 'expensetype', label: 'Type' },
      { key: 'amount', label: 'Amount', render: (r) => `${r.amount ?? 0} ${r.currency || 'ETB'}` },
      { key: 'paidamount', label: 'Paid', render: (r) => `${r.paidamount ?? 0} ${r.currency || 'ETB'}` },
      { key: 'place', label: 'Place' },
      { key: 'expensedate', label: 'Date', render: (r) => fmtDate(r.expensedate) },
      { key: 'approvalstatus', label: 'Approval', isBadge: true },
      { key: 'paymentstatus', label: 'Payment', isBadge: true }
    ],
    fields: [
      { name: 'vehicle', label: 'Vehicle', type: 'vehicle_select', required: true },
      { name: 'expensetype', label: 'Type', type: 'select', allowCustomOther: true, customFieldName: 'otherexpensetype', options: ['parking', 'lunch', 'toll', 'accommodation', 'emergency', 'other'] },
      { name: 'expensedate', label: 'Date', type: 'date', required: true },
      { name: 'amount', label: 'Amount (ETB)', type: 'number', required: true },
      { name: 'place', label: 'Place' },
      { name: 'reason', label: 'Reason' },
      { name: 'description', label: 'Description', type: 'textarea' }
    ]
  },
  fuel: {
    key: 'fuel',
    entityType: 'FuelChargingLog',
    title: 'Fuel & Electrical Charging',
    subtitle: 'Track fuel fill-ups and EV charging costs.',
    serviceKey: 'fuelLogs',
    driverCreate: true,
    loadVehicles: true,
    approveAction: 'review',
    paymentConfig: { method: 'review', totalField: 'totalamount', paidField: 'paidamount', statusField: 'paymentstatus' },
    autoCalculate: (form, changed) => {
      const next = { ...form };
      const num = (v) => (v === '' || v === undefined || v === null ? NaN : Number(v));
      const round2 = (n) => Math.round(n * 100) / 100;

      if (next.type === 'fuel') {
        const liters = num(next.totalliter);
        const pricePerLiter = num(next.amountperliter);
        const total = num(next.totalamount);
        if ((changed === 'totalliter' || changed === 'amountperliter') && !Number.isNaN(liters) && !Number.isNaN(pricePerLiter)) {
          next.totalamount = round2(liters * pricePerLiter);
        } else if (changed === 'totalamount' && !Number.isNaN(total) && !Number.isNaN(liters) && liters > 0) {
          next.amountperliter = round2(total / liters);
        }
      }

      if (next.type === 'electrical') {
        const prevPct = num(next.previouspercent);
        const currPct = num(next.currentpercent);
        if ((changed === 'previouspercent' || changed === 'currentpercent') && !Number.isNaN(prevPct) && !Number.isNaN(currPct)) {
          next.percentcharged = Math.max(0, round2(currPct - prevPct));
        }
        const kwh = num(next.energyconsumedkwh);
        const pricePerKwh = num(next.amountperkwh);
        const total = num(next.totalamount);
        if ((changed === 'energyconsumedkwh' || changed === 'amountperkwh') && !Number.isNaN(kwh) && !Number.isNaN(pricePerKwh)) {
          next.totalamount = round2(kwh * pricePerKwh);
        } else if (changed === 'totalamount' && !Number.isNaN(total) && !Number.isNaN(kwh) && kwh > 0) {
          next.amountperkwh = round2(total / kwh);
        }
      }
      return next;
    },
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'vehicle', label: 'Vehicle', render: (r) => fmtVehicle(r.vehicle) },
      { key: 'type', label: 'Type', isBadge: true },
      { key: 'usage', label: 'Usage', render: (r) => (r.type === 'electrical' ? (r.energyconsumedkwh != null ? `${r.energyconsumedkwh} kWh` : '-') : (r.totalliter != null ? `${r.totalliter} L` : '-')) },
      { key: 'stationname', label: 'Station' },
      { key: 'totalamount', label: 'Total', render: (r) => `${r.totalamount ?? 0} ${r.currency || 'ETB'}` },
      { key: 'paidamount', label: 'Paid', render: (r) => `${r.paidamount ?? 0} ${r.currency || 'ETB'}` },
      { key: 'paymentstatus', label: 'Payment', isBadge: true },
      { key: 'approvalstatus', label: 'Approval', isBadge: true }
    ],
    fields: [
      { name: 'vehicle', label: 'Vehicle', type: 'vehicle_select', required: true },
      { name: 'type', label: 'Energy Type', type: 'select', options: ['fuel', 'electrical'], required: true },
      { name: 'transactiondate', label: 'Date', type: 'date', required: true },
      { name: 'stationname', label: 'Station / Charger Name' },
      // Fuel-only fields
      { name: 'fueltype', label: 'Fuel Type', type: 'select', options: ['petrol', 'diesel', 'other'], allowCustomOther: true, customFieldName: 'otherfueltype', visibleWhen: { field: 'type', value: 'fuel' } },
      { name: 'placeoffuel', label: 'Fuel Location / Area', visibleWhen: { field: 'type', value: 'fuel' } },
      { name: 'totalliter', label: 'Total Liters', type: 'number', required: true, visibleWhen: { field: 'type', value: 'fuel' } },
      { name: 'amountperliter', label: 'Price per Liter (ETB)', type: 'number', visibleWhen: { field: 'type', value: 'fuel' } },
      // Electrical EV charging-only fields
      { name: 'energyconsumedkwh', label: 'Energy Consumed (kWh)', type: 'number', required: true, visibleWhen: { field: 'type', value: 'electrical' } },
      { name: 'amountperkwh', label: 'Price per kWh (ETB)', type: 'number', visibleWhen: { field: 'type', value: 'electrical' } },
      { name: 'previouspercent', label: 'Battery Before (%)', type: 'number', visibleWhen: { field: 'type', value: 'electrical' } },
      { name: 'currentpercent', label: 'Battery After (%)', type: 'number', visibleWhen: { field: 'type', value: 'electrical' } },
      { name: 'percentcharged', label: 'Percent Charged (%)', type: 'number', visibleWhen: { field: 'type', value: 'electrical' } },
      { name: 'timetaken', label: 'Charging Time (min)', type: 'number', visibleWhen: { field: 'type', value: 'electrical' } },
      // Shared fields
      { name: 'totalamount', label: 'Total Amount (ETB)', type: 'number', required: true },
      { name: 'odometerreading', label: 'Odometer (km)', type: 'number' },
      { name: 'paymentmethod', label: 'Payment Method', type: 'select', options: ['cash', 'company_card', 'bank_transfer', 'mobile_money', 'voucher', 'other'], allowCustomOther: true, customFieldName: 'otherpaymentmethod' },
      { name: 'notes', label: 'Notes', type: 'textarea' }
    ]
  },
  penalties: {
    key: 'penalties',
    entityType: 'TrafficPenalty',
    title: 'Traffic Penalties',
    subtitle: 'Traffic fines and responsibility tracking.',
    serviceKey: 'penalties',
    adminCreate: true,
    adminEdit: true,
    loadVehicles: true,
    loadDrivers: true,
    paymentConfig: { method: 'update', totalField: 'amount', paidField: 'paidamount', statusField: 'paymentstatus' },
    autoCalculate: (form, changed) => {
      const next = { ...form };
      if (changed === 'paymentstatus' || changed === 'amount') {
        if (next.paymentstatus === 'paid') next.paidamount = next.amount;
        else if (next.paymentstatus === 'unpaid') next.paidamount = 0;
      }
      return next;
    },
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'vehicle', label: 'Vehicle', render: (r) => fmtVehicle(r.vehicle) },
      { key: 'driver', label: 'Driver', render: (r) => fmtDriver(r.driver) },
      { key: 'penaltytype', label: 'Type' },
      { key: 'amount', label: 'Amount', render: (r) => `${r.amount ?? 0} ${r.currency || 'ETB'}` },
      { key: 'paidamount', label: 'Paid', render: (r) => `${r.paidamount ?? 0} ${r.currency || 'ETB'}` },
      { key: 'whowillpay', label: 'Payer' },
      { key: 'paymentstatus', label: 'Payment', isBadge: true }
    ],
    fields: [
      { name: 'vehicle', label: 'Vehicle', type: 'vehicle_select', required: true },
      { name: 'driver', label: 'Driver', type: 'driver_select' },
      { name: 'penaltytype', label: 'Penalty Type', required: true },
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'place', label: 'Place' },
      { name: 'amount', label: 'Amount (ETB)', type: 'number', required: true },
      { name: 'whowillpay', label: 'Who Pays', type: 'select', options: ['under_investigation', 'company', 'driver', 'shared'] },
      { name: 'responsibilitypercentage', label: 'Driver Share (%)', type: 'number', visibleWhen: { field: 'whowillpay', value: 'shared' } },
      { name: 'paymentstatus', label: 'Payment Status', type: 'select', options: ['unpaid', 'partial', 'paid'] },
      { name: 'paidamount', label: 'Paid Amount (ETB)', type: 'number', visibleWhen: { field: 'paymentstatus', value: 'partial' } },
      { name: 'reason', label: 'Reason', type: 'textarea' }
    ]
  },
  deliveries: {
    key: 'deliveries',
    entityType: 'ProjectDelivery',
    title: 'Project Deliveries & Installations',
    subtitle: 'Schedule and confirm client site deliveries.',
    serviceKey: 'deliveries',
    adminCreate: true,
    adminEdit: true,
    loadVehicles: true,
    loadDrivers: true,
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'jobtype', label: 'Job Type' },
      { key: 'destinationplace', label: 'Destination' },
      { key: 'vehicle', label: 'Vehicle', render: (r) => fmtVehicle(r.vehicle) },
      { key: 'driver', label: 'Driver', render: (r) => fmtDriver(r.driver) },
      { key: 'deliverystatus', label: 'Status', isBadge: true }
    ],
    fields: [
      { name: 'jobtype', label: 'Job Type', type: 'select', options: ['delivery', 'installation', 'both'] },
      { name: 'vehicle', label: 'Vehicle', type: 'vehicle_select' },
      { name: 'driver', label: 'Driver', type: 'driver_select' },
      { name: 'startplace', label: 'Start Place' },
      { name: 'destinationplace', label: 'Destination', required: true },
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'deliverystatus', label: 'Delivery Status', type: 'select', options: ['scheduled', 'in_transit', 'delivered', 'failed', 'cancelled'] },
      { name: 'installationstatus', label: 'Installation Status', type: 'select', options: ['pending', 'in_progress', 'completed', 'issues'], visibleWhen: { field: 'jobtype', value: ['installation', 'both'] } },
      { name: 'recipientname', label: 'Recipient Name', visibleWhen: { field: 'deliverystatus', value: 'delivered' } },
      { name: 'recipientphone', label: 'Recipient Phone', visibleWhen: { field: 'deliverystatus', value: 'delivered' } },
      { name: 'customerconfirmation', label: 'Customer Confirmed?', type: 'select', options: ['false', 'true'], booleanValues: true, visibleWhen: { field: 'deliverystatus', value: 'delivered' } },
      { name: 'notes', label: 'Notes', type: 'textarea' }
    ]
  },
  importPickups: {
    key: 'importPickups',
    entityType: 'ImportPickup',
    title: 'Import Pickups & Deliveries',
    subtitle: 'Airport and train station pickup jobs.',
    serviceKey: 'importPickups',
    adminCreate: true,
    adminEdit: true,
    loadVehicles: true,
    loadDrivers: true,
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'type', label: 'Source' },
      { key: 'fromplace', label: 'From' },
      { key: 'destinationplace', label: 'To' },
      { key: 'driver', label: 'Driver', render: (r) => fmtDriver(r.driver) },
      { key: 'jobstatus', label: 'Status', isBadge: true }
    ],
    fields: [
      { name: 'type', label: 'Source Type', type: 'select', allowCustomOther: true, customFieldName: 'othertype', options: ['airport', 'train_station', 'other'] },
      { name: 'vehicle', label: 'Vehicle', type: 'vehicle_select' },
      { name: 'driver', label: 'Driver', type: 'driver_select' },
      { name: 'fromplace', label: 'From Place', required: true },
      { name: 'destinationplace', label: 'Destination', required: true },
      { name: 'transportreference', label: 'Flight / Ticket Ref #', visibleWhen: { field: 'type', value: ['airport', 'train_station'] } },
      { name: 'passengername', label: 'Passenger / Contact' },
      { name: 'jobstatus', label: 'Status', type: 'select', options: ['scheduled', 'in_transit', 'picked_up', 'delivered', 'cancelled'] },
      { name: 'handoverrecipient', label: 'Handover Recipient', visibleWhen: { field: 'jobstatus', value: ['picked_up', 'delivered'] } },
      { name: 'handoverconfirmation', label: 'Handover Confirmed?', type: 'select', options: ['false', 'true'], booleanValues: true, visibleWhen: { field: 'jobstatus', value: ['picked_up', 'delivered'] } },
      { name: 'notes', label: 'Notes', type: 'textarea' }
    ]
  },
  insurance: {
    key: 'insurance',
    entityType: 'VehicleInsurance',
    title: 'Vehicle Insurance',
    subtitle: 'Insurance policies, renewals, and claims (CAO only).',
    serviceKey: 'insurances',
    adminCreate: true,
    adminEdit: true,
    adminDelete: true,
    loadVehicles: true,
    loadDrivers: true,
    paymentConfig: { method: 'update', totalField: 'premiumamount', paidField: 'amountpaid', statusField: 'paymentstatus' },
    autoCalculate: (form, changed) => {
      const next = { ...form };
      if (changed === 'paymentstatus' || changed === 'premiumamount') {
        if (next.paymentstatus === 'paid') next.amountpaid = next.premiumamount;
        else if (next.paymentstatus === 'unpaid') next.amountpaid = 0;
      }
      return next;
    },
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'vehicle', label: 'Vehicle', render: (r) => fmtVehicle(r.vehicle) },
      { key: 'insurancecompany', label: 'Provider' },
      { key: 'policynumber', label: 'Policy #' },
      { key: 'expiredate', label: 'Expires', render: (r) => fmtDate(r.expiredate) },
      { key: 'premiumamount', label: 'Premium', render: (r) => `${r.premiumamount ?? 0} ${r.currency || 'ETB'}` },
      { key: 'paymentstatus', label: 'Payment', isBadge: true },
      { key: 'insurancestatus', label: 'Status', isBadge: true }
    ],
    fields: [
      { name: 'vehicle', label: 'Vehicle', type: 'vehicle_select', required: true },
      { name: 'insurancecompany', label: 'Insurance Company', required: true },
      { name: 'policynumber', label: 'Policy Number', required: true },
      { name: 'insurancetype', label: 'Type', type: 'select', allowCustomOther: true, customFieldName: 'otherinsurancetype', options: ['comprehensive', 'third_party', 'other'] },
      { name: 'effectivedate', label: 'Effective Date', type: 'date', required: true },
      { name: 'expiredate', label: 'Expiry Date', type: 'date', required: true },
      { name: 'premiumamount', label: 'Premium (ETB)', type: 'number', required: true },
      { name: 'paymentstatus', label: 'Payment', type: 'select', options: ['unpaid', 'partial', 'paid'] },
      { name: 'amountpaid', label: 'Amount Paid (ETB)', type: 'number', visibleWhen: { field: 'paymentstatus', value: 'partial' } },
      { name: 'insurancestatus', label: 'Status', type: 'select', options: ['active', 'expired', 'cancelled', 'pending'] }
    ]
  },
  maintenance: {
    key: 'maintenance',
    entityType: 'VehicleMaintenance',
    title: 'Vehicle Maintenance',
    subtitle: 'Scheduled and emergency maintenance records.',
    serviceKey: 'maintenances',
    driverCreate: true,
    adminEdit: true,
    loadVehicles: true,
    loadDrivers: true,
    paymentConfig: { method: 'update', totalField: 'totalamount', paidField: 'paidamount', statusField: 'paymentstatus' },
    autoCalculate: (form, changed) => {
      const next = { ...form };
      if (changed === 'paymentstatus' || changed === 'totalamount') {
        if (next.paymentstatus === 'paid') next.paidamount = next.totalamount;
        else if (next.paymentstatus === 'unpaid') next.paidamount = 0;
      }
      return next;
    },
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'vehicle', label: 'Vehicle', render: (r) => fmtVehicle(r.vehicle) },
      { key: 'maintenancetype', label: 'Type', render: (r) => (r.maintenancetype === 'other' && r.othermaintenancetype ? r.othermaintenancetype : String(r.maintenancetype || '-').replace(/_/g, ' ')) },
      { key: 'maintenancecategory', label: 'Category' },
      { key: 'totalamount', label: 'Cost', render: (r) => `${r.totalamount ?? 0} ${r.currency || 'ETB'}` },
      { key: 'paidamount', label: 'Paid', render: (r) => `${r.paidamount ?? 0} ${r.currency || 'ETB'}` },
      { key: 'paymentstatus', label: 'Payment', isBadge: true },
      { key: 'maintenancestatus', label: 'Status', isBadge: true }
    ],
    fields: [
      { name: 'vehicle', label: 'Vehicle', type: 'vehicle_select', required: true },
      {
        name: 'maintenancetype',
        label: 'Type',
        type: 'select',
        allowCustomOther: true,
        customFieldName: 'othermaintenancetype',
        options: [
          'car_wash',
          'interior_cleaning',
          'detailing',
          'oil_change',
          'engine',
          'battery',
          'tire',
          'alignment',
          'brake',
          'suspension',
          'electrical',
          'ac_service',
          'cooling_system',
          'transmission',
          'fuel_system',
          'exhaust',
          'lighting',
          'wiper',
          'windshield',
          'glass_repair',
          'body_repair',
          'painting',
          'emergency',
          'general',
          'other'
        ]
      },
      { name: 'maintenancecategory', label: 'Category', type: 'select', options: ['scheduled', 'emergency', 'preventive', 'corrective'] },
      { name: 'reason', label: 'Reason', required: true },
      { name: 'serviceprovider', label: 'Service Provider' },
      { name: 'totalamount', label: 'Estimated/Total Cost (ETB)', type: 'number' },
      { name: 'maintenancestatus', label: 'Status', type: 'select', options: ['requested', 'scheduled', 'in_progress', 'completed', 'cancelled'] },
      { name: 'completiondate', label: 'Completion Date', type: 'date', visibleWhen: { field: 'maintenancestatus', value: 'completed' } },
      { name: 'nextservicedate', label: 'Next Service Date', type: 'date', visibleWhen: { field: 'maintenancestatus', value: 'completed' } },
      { name: 'nextservicemileage', label: 'Next Service Mileage (km)', type: 'number', visibleWhen: { field: 'maintenancestatus', value: 'completed' } },
      { name: 'paymentstatus', label: 'Payment Status', type: 'select', options: ['unpaid', 'partial', 'paid'], visibleWhen: { field: 'maintenancestatus', value: 'completed' } },
      { name: 'paidamount', label: 'Paid Amount (ETB)', type: 'number', visibleWhen: { field: 'paymentstatus', value: 'partial' } },
      { name: 'description', label: 'Description', type: 'textarea' }
    ]
  },
  inspections: {
    key: 'inspections',
    entityType: 'VehicleInspection',
    title: 'Vehicle Inspections',
    subtitle: 'Pre-trip, post-trip, and routine condition checks.',
    serviceKey: 'inspections',
    driverCreate: true,
    loadVehicles: true,
    loadDrivers: true,
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'vehicle', label: 'Vehicle', render: (r) => fmtVehicle(r.vehicle) },
      { key: 'inspectiontype', label: 'Type' },
      { key: 'overallcondition', label: 'Condition', isBadge: true },
      { key: 'odometerreading', label: 'Odometer' },
      { key: 'inspectiondate', label: 'Date', render: (r) => fmtDate(r.inspectiondate) },
      { key: 'inspectionstatus', label: 'Status', isBadge: true }
    ],
    fields: [
      { name: 'vehicle', label: 'Vehicle', type: 'vehicle_select', required: true },
      { name: 'inspectiontype', label: 'Type', type: 'select', options: ['pre_trip', 'post_trip', 'routine', 'return'] },
      { name: 'odometerreading', label: 'Odometer (km)', type: 'number' },
      { name: 'fuellevel', label: 'Fuel Level (%)', type: 'number' },
      { name: 'overallcondition', label: 'Overall Condition', type: 'select', options: ['good', 'fair', 'poor', 'critical'] },
      { name: 'defectdescription', label: 'Defects Found', type: 'textarea', required: true, visibleWhen: { field: 'overallcondition', value: ['fair', 'poor', 'critical'] } },
      { name: 'maintenancerequired', label: 'Maintenance Required?', type: 'select', options: ['false', 'true'], booleanValues: true, visibleWhen: { field: 'overallcondition', value: ['fair', 'poor', 'critical'] } },
      { name: 'notes', label: 'Notes', type: 'textarea' }
    ]
  },
  incidents: {
    key: 'incidents',
    entityType: 'VehicleIncident',
    title: 'Vehicle Incidents',
    subtitle: 'Accidents, damage, theft, and investigation logs.',
    serviceKey: 'incidents',
    driverCreate: true,
    adminEdit: true,
    loadVehicles: true,
    loadDrivers: true,
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'vehicle', label: 'Vehicle', render: (r) => fmtVehicle(r.vehicle) },
      { key: 'incidenttype', label: 'Type' },
      { key: 'severity', label: 'Severity', isBadge: true },
      { key: 'incidentdate', label: 'Date', render: (r) => fmtDate(r.incidentdate) },
      { key: 'resolutionstatus', label: 'Status', isBadge: true }
    ],
    fields: [
      { name: 'vehicle', label: 'Vehicle', type: 'vehicle_select', required: true },
      { name: 'incidenttype', label: 'Type', type: 'select', allowCustomOther: true, customFieldName: 'otherincidenttype', options: ['accident', 'damage', 'theft', 'other'] },
      { name: 'severity', label: 'Severity', type: 'select', options: ['low', 'medium', 'high', 'critical'] },
      { name: 'incidentdate', label: 'Date', type: 'date', required: true },
      { name: 'incidentplace', label: 'Place' },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'thirdpartyinvolved', label: 'Third Party Involved?', type: 'select', options: ['false', 'true'], booleanValues: true },
      { name: 'thirdpartyinformation.name', label: 'Third Party Name', visibleWhen: { field: 'thirdpartyinvolved', value: 'true' } },
      { name: 'thirdpartyinformation.phone', label: 'Third Party Phone', visibleWhen: { field: 'thirdpartyinvolved', value: 'true' } },
      { name: 'thirdpartyinformation.vehiclePlate', label: 'Third Party Plate #', visibleWhen: { field: 'thirdpartyinvolved', value: 'true' } },
      { name: 'thirdpartyinformation.insuranceInfo', label: 'Third Party Insurance', visibleWhen: { field: 'thirdpartyinvolved', value: 'true' } },
      { name: 'estimateddamagecost', label: 'Est. Damage Cost (ETB)', type: 'number' },
      { name: 'resolutionstatus', label: 'Resolution', type: 'select', options: ['open', 'in_progress', 'resolved', 'closed'] },
      { name: 'actualdamagecost', label: 'Actual Damage Cost (ETB)', type: 'number', visibleWhen: { field: 'resolutionstatus', value: ['resolved', 'closed'] } },
      { name: 'resolutionnotes', label: 'Resolution Notes', type: 'textarea', visibleWhen: { field: 'resolutionstatus', value: ['resolved', 'closed'] } }
    ]
  },
  approvals: {
    key: 'approvals',
    entityType: 'FleetApprovalRequest',
    title: 'Fleet Approvals (CAO)',
    subtitle: 'Centralized approval queue for all fleet requests, expenses, fuel, and maintenance.',
    serviceKey: 'approvals',
    approvalQueue: true,
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'referencemodel', label: 'Module' },
      { key: 'approvaltype', label: 'Type' },
      { key: 'priority', label: 'Priority', isBadge: true },
      { key: 'requestedby', label: 'Requested By', render: (r) => r.requestedby?.email || '-' },
      { key: 'notes', label: 'Summary' },
      { key: 'approvalstatus', label: 'Status', isBadge: true }
    ],
    fields: []
  },
  reminders: {
    key: 'reminders',
    entityType: 'FleetReminder',
    title: 'Fleet Reminders',
    subtitle: 'Insurance, license, maintenance, rental, and trip reminders.',
    serviceKey: 'reminders',
    adminCreate: true,
    adminDelete: true,
    columns: [
      { key: 'code', label: 'Code', isCode: true },
      { key: 'title', label: 'Title' },
      { key: 'remindertype', label: 'Type' },
      { key: 'duedate', label: 'Due Date', render: (r) => fmtDate(r.duedate) },
      { key: 'priority', label: 'Priority', isBadge: true },
      { key: 'status', label: 'Status', isBadge: true }
    ],
    fields: [
      { name: 'title', label: 'Title', required: true },
      { name: 'remindertype', label: 'Type', type: 'select', allowCustomOther: true, customFieldName: 'otherremindertype', options: ['insurance', 'license', 'maintenance', 'rental', 'payment', 'trip', 'other'] },
      { name: 'duedate', label: 'Due Date', type: 'date', required: true },
      { name: 'priority', label: 'Priority', type: 'select', options: ['low', 'normal', 'high', 'emergency'] },
      { name: 'repeatinterval', label: 'Repeat', type: 'select', options: ['none', 'daily', 'weekly', 'monthly', 'yearly'] },
      { name: 'description', label: 'Description', type: 'textarea' }
    ]
  },
  auditLogs: {
    key: 'auditLogs',
    entityType: 'FleetAuditLog',
    title: 'Fleet Audit Logs',
    subtitle: 'Immutable audit trail of all fleet management actions (CAO only).',
    serviceKey: 'auditLogs',
    readOnly: true,
    columns: [
      { key: 'actiondate', label: 'Date', render: (r) => (r.actiondate ? new Date(r.actiondate).toLocaleString() : '-') },
      { key: 'user', label: 'User', render: (r) => r.user?.email || '-' },
      { key: 'referencemodel', label: 'Model' },
      { key: 'action', label: 'Action', isBadge: true },
      { key: 'description', label: 'Description' }
    ],
    fields: []
  }
};
