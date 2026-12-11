
MARKETING DATABASE SCHEMA

1. MarketingPlan
planNumber: String
planType: [physical, digital]
periodType: [daily, weekly, monthly, quarterly, yearly, custom]
createdBy: Employee ID
createdDate: Date
startDate: Date
endDate: Date
goal: [
  goalNumber: Number
  title: String
  description: String
  mainTasks: [
    taskNumber: Number
    title: String
    description: String
    atachment:[png,jpg,jpeg,webp,gif,pdf,doc]
    subtasks: [
      title: String
      description: String
     atachment:[png,jpg,jpeg,webp,gif,pdf,doc]
      status: [pending, started, in_progress, completed]
      assignedTo: [Employee ID]
      startDate: Date
      endDate: Date
    ]
  ]
]
budget: Number
priority: [urgent, critical, high, medium, low]
kpi: [
  name: String
  measurementUnit: String
  performanceRating: Number
  targetNumber: Number
  actualNumber: Number
  planAchieved: Number
  revenueGenerated: Number
atachment:[png,jpg,jpeg,webp,gif,pdf,doc]

]
remark: String
note: String
attachments: [Attachment]
approvalStatus: [not_requested, requested, pending, approved, rejected, returned_for_revision]
status: [draft, pending, started, in_progress, completed, cancelled]
isDeleted: Boolean
timestamps: [createdAt, updatedAt]


2. MarketingApproval
approvalNumber: String
createdBy: Employee ID
createdDate: Date
requestType: [plan, activity, budget, research, tender, proposal]
referenceId: ObjectId
planType: [daily, weekly, monthly, quarterly, yearly, custom]
marketingType: [physical, digital]
taskDetail: String
priority: [urgent, critical, high, medium, low]
remark: String
attachments: [Attachment]
status: [requested, pending, approved, rejected, returned_for_revision, cancelled]
reviewedBy: Employee ID
reviewedAt: Date
reviewRemark: String
approvalHistory: [
  employee: Employee ID
  action: [approved, rejected, returned_for_revision]
  remark: String
  actionDate: Date
]
timestamps: [createdAt, updatedAt]


3. MarketingActivityReport
reportNumber: String
activityId: MarketingActivity ID
planId: MarketingPlan ID
createdBy: Employee ID
reportDate: Date
periodType: [daily, weekly, monthly, quarterly, yearly, custom]
kpiMeasurement: [
  targetNumber: Number
  actualNumber: Number
  percent: Number
  amountBirr: Number
  measurementUnit: String
]
timeSpent: [
  hours: Number
  minutes: Number
]
taskDescription: String
challenges: String
correctiveAction: String
cost: Number
note: String
attachments: [Attachment]
managementComments: String
status: [started, submitted, under_review, accepted, returned, completed]
timestamps: [createdAt, updatedAt]


4. MarketingConversation
entityType: [plan, activity, approval, report, research, budget, tender, proposal]
entityId: ObjectId
messages: [
  sender: Employee ID
  message: String
  attachments: [Attachment]
  parentMessageId: ObjectId
  editedAt: Date
  createdAt: Date
]
timestamps: [createdAt, updatedAt]


5. MarketingResearch
researchNumber: String
createdBy: Employee ID
researchDate: Date
title: String
researchType: String
objective: String
findings: String
priority: [urgent, critical, high, medium, low]
note: String
attachments: [Attachment]
approvalId: MarketingApproval ID
status: [requested, pending, started, completed, rejected]
timestamps: [createdAt, updatedAt]


6. MarketingBudget
budgetNumber: String
createdBy: Employee ID
requestDate: Date
requestTitle: String
requestType: String
requestReason: String
priority: [urgent, critical, high, medium, low]
items: [
  itemName: String
  unit: String
  quantity: Number
  unitPrice: Number
  totalPrice: Number
]
subTotal: Number
vat: Number
grandTotal: Number
remark: String
note: String
attachments: [Attachment]
approvalId: MarketingApproval ID
status: [requested, pending, approved, rejected, completed]
timestamps: [createdAt, updatedAt]


7. MarketingProduct
productNumber: String
productName: String
productDescription: String
measurementUnit: String
inventoryProductId: Product ID
quantityStock: Number
availableStock: Number
unitPriceWithVat: Number
priority: [urgent, critical, high, medium, low]
createdBy: Employee ID
status: [active, inactive]
timestamps: [createdAt, updatedAt]


8. MarketingTender
tenderNumber: String
tenderReferenceNumber: String
createdBy: Employee ID
tenderDate: Date
title: String
productDescription: String
organization: [
  name: String
  address: String
]
tenderSource: String
cpoAmount: Number
estimatedTenderValue: Number
publicationDate: Date
documentPrice: Number
submissionDate: Date
submissionTime: String
tenderDocument: [Attachment]
remark: String
note: String
approvalId: MarketingApproval ID
status: [requested, pending, approved, submitted, won, lost, cancelled]
timestamps: [createdAt, updatedAt]


9. MarketingCPO
cpoNumber: String
tenderId: MarketingTender ID
submissionDate: Date
tenderReferenceNumber: String
organization: [
  name: String
  address: String
]
cpoAmount: Number
bankName: String
status: [collected, pending, returned, expired]
note: String
attachments: [Attachment]
timestamps: [createdAt, updatedAt]


10. MarketingKPI
planId: MarketingPlan ID
taskId: ObjectId
periodType: [daily, weekly, monthly, quarterly, yearly, custom]
customDate: Date
mainTask: String
planned: Number
actual: Number
variance: Number
analysis: String
activityStatus: [poor, fair, good, very_good, excellent]
createdBy: Employee ID
timestamps: [createdAt, updatedAt]


11. MarketingProposal
proposalNumber: String
createdBy: Employee ID
date: Date
title: String
proposalType: String
objective: String
description: String
priority: [urgent, critical, high, medium, low]
note: String
attachments: [Attachment]
approvalId: MarketingApproval ID
status: [requested, pending, approved, rejected, completed]
timestamps: [createdAt, updatedAt]


COMMON ATTACHMENT STRUCTURE
attachments: [
  fileName: String
  fileUrl: String
  fileType: String
  fileSize: Number
  uploadedBy: Employee ID
  uploadedAt: Date
]
