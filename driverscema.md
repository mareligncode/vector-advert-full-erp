# **Fleet & Logistics Management – MongoDB Schema**

### **1. Vehicles**

- id: ObjectId
- code: String
- name: String
- manufacturer: String
- model: String
- modelyear: Number
- type: String
- platnumber: String
- chassisnumber: String
- enginenumber: String
- color: String
- fueltype: String
- ownershiptype: String
- seatingcapacity: Number
- loadcapacity: Number
- currentmileage: Number
- currentfuellevel: Number
- currentbatterylevel: Number
- status: String
- registrationinfo:80x20;
- currentdriver: ObjectId
- currentassignment: ObjectId
- notes: String
- documents: [String]
- createdAt: Date
- updatedAt: Date

### **2. Vehicle Rentals**

- id: ObjectId
- code: String
- vehicle: ObjectId
- rentalcompany: String
- ownername: String
- ownercontact: String
- startdate: Date
- enddate: Date
- durationtype: String [day, month, year]
- rentalcost: Decimal128
- currency: String
- paymentfrequency: String [daily, weekly, monthly, yearly]
- paymentduedate: Date
- withdriver: Boolean
- driver: ObjectId
- driverpaymentresponsibility: String [company, owner, shared]
- driverpaymentamount: Decimal128
- agreement: String
- approvalstatus: String
- rentalstatus: String
- terminationdate: Date
- terminationreason: String
- notes: String
- createdAt: Date
- updatedAt: Date

### **3. Drivers**

- id: ObjectId
- code: String
- employee: ObjectId
- drivinglicense:&#x20;
- driverstatus: String [active, inactive, suspended]
- availabilitystatus: String [available, assigned, unavailable, leave]
- drivingexperienceyears: Number
- emergencycontact:&#x20;
- notes: String
- createdAt: Date
- updatedAt: Date

### **4. Vehicle Assignments**

- id: ObjectId
- code: String
- vehicle: ObjectId
- driver: ObjectId
- assignmenttype: String [permanent, temporary, trip-based]
- startdate: Date
- enddate: Date
- startmileage: Number
- endmileage: Number
- handovercondition: String
- handoverimages: [String]
- handovernotes: String
- returncondition: String
- returnimages: [String]
- returnnotes: String
- assignedby: ObjectId
- approvedby: ObjectId
- approvalstatus: String
- assignmentstatus: String
- returnedat: Date
- notes: String
- createdAt: Date
- updatedAt: Date

### **5. Employee Vehicle Requests**

- id: ObjectId
- code: String
- employee: ObjectId
- department: ObjectId
- position: String
- requesttype: String
- purpose: String
- description: String
- startlocation:&#x20;
- destination:&#x20;
- traveldate: Date
- departuretime: Date
- expectedreturntime: Date
- passengercount: Number
- additionalpassengers: [ObjectId]
- priority: String [low, normal, high, emergency]
- attachments: [String]
- specialinstructions: String
- approvalrequest: ObjectId
- assignedvehicle: ObjectId
- assigneddriver: ObjectId
- trip: ObjectId
- requeststatus: String
- rejectionreason: String
- cancellationreason: String
- notes: String
- createdAt: Date
- updatedAt: Date

### **6. Trips / Rides**

- id: ObjectId
- code: String
- request: ObjectId
- vehicle: ObjectId
- driver: ObjectId
- employees: [ObjectId]
- triptype: String
- purpose: String
- startlocation:&#x20;
- destination:&#x20;
- planneddeparturetime: Date
- actualdeparturetime: Date
- plannedarrivaltime: Date
- actualarrivaltime: Date
- planneddistance: Number
- actualdistance: Number
- startmileage: Number
- endmileage: Number
- startfuellevel: Number
- endfuellevel: Number
- tripstatus: String
- departure notes: String
- completionnotes: String
- delayreason: String
- cancellationreason: String
- expenses: [ObjectId]
- totalexpense: Decimal128
- receipts: [String]
- passengerconfirmation: [ObjectId]
- completedby: ObjectId
- completedat: Date
- approvalrequest: ObjectId
- notes: String
- createdAt: Date
- updatedAt: Date

### **7. Vehicle Expenses / Parking**

- id: ObjectId
- code: String
- vehicle: ObjectId
- driver: ObjectId
- trip: ObjectId
- logisticsjob: ObjectId
- expensetype: String [parking, lunch, toll, accommodation, emergency, other]
- expensedate: Date
- place: String
- reason: String
- description: String
- amount: Decimal128
- currency: String
- isextraexpense: Boolean
- receipt: String
- submittedby: ObjectId
- approvalrequest: ObjectId
- approvalstatus: String
- paymentstatus: String
- paidamount: Decimal128
- paymentdate: Date
- paidby: ObjectId
- rejectionreason: String
- notes: String
- createdAt: Date
- updatedAt: Date

### **8. Fuel and Electrical Charging**

- id: ObjectId
- code: String
- vehicle: ObjectId
- driver: ObjectId
- trip: ObjectId
- type: String [fuel, electrical]
- transactiondate: Date
- stationname: String
- placeoffuel: String
- fueltype: String
- totalliter: Number
- amountperliter: Decimal128
- energyconsumedkwh: Number
- amountperkwh: Decimal128
- previouspercent: Number
- currentpercent: Number
- percentcharged: Number
- totalamount: Decimal128
- currency: String
- odometerreading: Number
- timetaken: Number
- receipt: String
- paymentmethod: String
- ispaid: Boolean
- paymentstatus: String
- approvalrequest: ObjectId
- approvalstatus: String
- submittedby: ObjectId
- paidby: ObjectId
- notes: String
- createdAt: Date
- updatedAt: Date

### **9. Traffic Penalties**

- id: ObjectId
- code: String
- vehicle: ObjectId
- driver: ObjectId
- trip: ObjectId
- date: Date
- place: String
- penaltytype: String
- reason: String
- description: String
- amount: Decimal128
- currency: String
- evidence: [String]
- receipt: String
- whowillpay: String [company, driver, shared, under_investigation]
- responsibilitypercentage: Number
- investigationstatus: String
- investigationnotes: String
- approvalrequest: ObjectId
- isapproved: Boolean
- paymentstatus: String
- paidamount: Decimal128
- paymentdate: Date
- paidby: ObjectId
- notes: String
- createdAt: Date
- updatedAt: Date

### **10. Project Delivery and Installation**

- id: ObjectId
- code: String
- project: ObjectId
- client: ObjectId
- vehicle: ObjectId
- driver: ObjectId
- assignedemployees: [ObjectId]
- jobtype: String [delivery, installation, both]
- purpose: String
- startplace: String
- destinationplace: String
- date: Date
- departuretime: Date
- expectedreturntime: Date
- actualdeparturetime: Date
- actualreturntime: Date
- estimateddistance: Number
- actualdistance: Number
- estimatedtime: Number
- materials: [\
  \
  ]
- deliverystatus: String
- installationrequired: Boolean
- installationstatus: String
- proof of delivery: [String]
- recipientname: String
- recipientphone: String
- customerconfirmation: Boolean
- trip: ObjectId
- approvalrequest: ObjectId
- notes: String
- createdAt: Date
- updatedAt: Date

### **11. Import Item Pickup and Delivery**

- id: ObjectId
- code: String
- type: String [airport, train_station, other]
- vehicle: ObjectId
- driver: ObjectId
- trip: ObjectId
- fromplace: String
- destinationplace: String
- transportreference: String
- scheduledarrivaltime: Date
- scheduledpickuptime: Date
- actualpickuptime: Date
- plannedreturntime: Date
- actualreturntime: Date
- passengername: String
- passengerphone: String
- items: [\
  \
  ]
- handoverrecipient: String
- handoverconfirmation: Boolean
- handoverevidence: [String]
- distance: Number
- jobstatus: String
- approvalrequest: ObjectId
- notes: String
- createdAt: Date
- updatedAt: Date

### **12. Vehicle Insurance**

- id: ObjectId
- code: String
- vehicle: ObjectId
- insurancecompany: String
- policynumber: String
- insurancetype: String [comprehensive, third_party, other]
- registrationdate: Date
- effectivedate: Date
- expiredate: Date
- premiumamount: Decimal128
- amountpaid: Decimal128
- currency: String
- paymentstatus: String
- policydocument: String
- insurancestatus: String
- claims: [\
  \
  ]
- approvalrequest: ObjectId
- notes: String
- createdAt: Date
- updatedAt: Date

### **13. Vehicle Maintenance**

- id: ObjectId
- code: String
- vehicle: ObjectId
- driver: ObjectId
- maintenancetype: String [engine, battery, tire, brake, electrical, transmission, oil_change, emergency, general, body_repair, other]
- maintenancecategory: String [scheduled, emergency, preventive, corrective]
- reason: String
- description: String
- serviceprovider: String
- serviceprovidercontact: String
- startdate: Date
- completiondate: Date
- odometerreading: Number
- replacedparts: [\
  \
  ]
- laborcost: Decimal128
- totalamount: Decimal128
- currency: String
- beforeimages: [String]
- afterimages: [String]
- receipt: String
- nextservicedate: Date
- nextservicemileage: Number
- maintenancestatus: String
- approvalrequest: ObjectId
- approvalstatus: String
- paymentstatus: String
- paidamount: Decimal128
- notes: String
- createdAt: Date
- updatedAt: Date

### **14. Vehicle Inspections**

- id: ObjectId
- code: String
- vehicle: ObjectId
- driver: ObjectId
- trip: ObjectId
- inspectiontype: String [pre_trip, post_trip, routine, return]
- inspectiondate: Date
- odometerreading: Number
- fuellevel: Number
- batterylevel: Number
- checklist: [\
  \
  ]
- overallcondition: String
- defectfound: Boolean
- defectdescription: String
- reportedby: ObjectId
- reviewedby: ObjectId
- inspectionstatus: String
- maintenancerequired: Boolean
- maintenance: ObjectId
- notes: String
- createdAt: Date
- updatedAt: Date

### **15. Vehicle Incidents**

- id: ObjectId
- code: String
- vehicle: ObjectId
- driver: ObjectId
- trip: ObjectId
- incidenttype: String [accident, damage, theft, other]
- incidentdate: Date
- incidentplace: String
- description: String
- severity: String [low, medium, high, critical]
- thirdpartyinvolved: Boolean
- thirdpartyinformation:&#x20;
- injuriesreported: Boolean
- policereportnumber: String
- policereportdocument: String
- evidence: [String]
- estimateddamagecost: Decimal128
- actualdamagecost: Decimal128
- investigationstatus: String
- responsibilitytype: String
- insurance: ObjectId
- maintenance: ObjectId
- approvalrequest: ObjectId
- resolutionstatus: String
- resolutionnotes: String
- reportedby: ObjectId
- reviewedby: ObjectId
- notes: String
- createdAt: Date
- updatedAt: Date

### **16. Approval Requests**

- id: ObjectId
- code: String
- module: String
- referencemodel: String
- referenceid: ObjectId
- approvaltype: String
- requestedby: ObjectId
- requestedat: Date
- priority: String
- currentapprover: ObjectId
- approvalstatus: String [pending, approved, rejected, returned, cancelled]
- approvalsteps: [\
  \
  ]
- finalapprover: ObjectId
- finalapprovaldate: Date
- finalcomment: String
- completedat: Date
- cancelledby: ObjectId
- cancellationreason: String
- notes: String
- createdAt: Date
- updatedAt: Date

### **17. Reminders**

- id: ObjectId
- code: String
- title: String
- description: String
- remindertype: String [insurance, license, maintenance, rental, payment, trip, other]
- referencemodel: String
- referenceid: ObjectId
- duedate: Date
- reminderdate: Date
- assignedto: [ObjectId]
- priority: String
- status: String [pending, sent, acknowledged, completed, dismissed]
- notificationchannels: [String]
- repeatinterval: String [none, daily, weekly, monthly, yearly]
- nextreminderdate: Date
- lastsentat: Date
- acknowledgedby: ObjectId
- acknowledgedat: Date
- completedby: ObjectId
- completedat: Date
- notes: String
- createdAt: Date
- updatedAt: Date

### **18. Fleet Audit Logs**

- id: ObjectId
- user: ObjectId
- employee: ObjectId
- module: String
- referencemodel: String
- referenceid: ObjectId
- action: String
- previousvalues: Object
- newvalues: Object
- description: String
- ipaddress: String
- useragent: String
- actiondate: Date
