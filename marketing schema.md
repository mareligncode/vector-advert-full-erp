
# MARKETING DEPARTMENT DATABASE SCHEMA

## 1. MarketingPlan

planNumber: String
planID: String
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

    attachments: [Attachment]

    subtasks: [
      title: String
      description: String
      attachments: [Attachment]
      status: [pending, started, in_progress, completed]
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
  performanceRating: Number (0-5)
  targetNumber: Number
  actualNumber: Number
  planAchieved: Number
  revenueGenerated: Number
]

remark: String
note: String
attachments: [Attachment]

approvalStatus: [not_requested, requested, pending, approved, rejected, returned_for_revision]

planApproval: {
  requestedBy: Employee ID
  requestedAt: Date
  approvedBy: Employee ID (COO)
  approvedAt: Date
  approvalHistory: [
    action: [requested, approved, rejected, returned_for_revision, resubmitted]
    actionBy: Employee ID
    comment: String
    attachments: [Attachment]
    date: Date
  ]
  comments: [ChatMessage]
}

status: [draft, pending, started, in_progress, completed, cancelled]
isDeleted: Boolean
timestamps: [createdAt, updatedAt]


## 2. MarketingActivity

activityNumber: String
createdBy: Employee ID
createdDate: Date
planID: MarketingPlan ID
planType: [daily, weekly, monthly, quarterly, yearly, custom]
isOutOfPlan: Boolean
channelType: [physical, digital]
mainActivityNumber: Number
mainTaskReference: String
taskDetail: String
note: String
attachments: [Attachment]
priority: [urgent, critical, high, medium, low]
assignedTo: [Employee ID]
startDate: Date
endDate: Date
comments: [ChatMessage]
status: [pending, started, processing, in_progress, completed, cancelled]
timestamps: [createdAt, updatedAt]


## 3. MarketingActivityApprovalRequest

approvalRequestNumber: String
createdBy: Employee ID (Marketing Staff)
createdDate: Date
planID: MarketingPlan ID
activityID: MarketingActivity ID
planType: [daily, weekly, monthly, quarterly, yearly, custom]
channelType: [physical, digital]
isOutOfPlan: Boolean
activityNumber: String
taskDetail: String
priority: [urgent, critical, high, medium, low]
remark: String
attachments: [Attachment]

requestedBy: Employee ID
reviewedBy: Employee ID (Marketing Head)
requestedAt: Date
reviewedAt: Date

approvalStatus: [requested, pending, approved, rejected, returned_for_revision]

approvalHistory: [
  action: [requested, approved, rejected, returned_for_revision, resubmitted]
  actionBy: Employee ID
  comment: String
  attachments: [Attachment]
  date: Date
]

comments: [ChatMessage]

status: [requested, pending, approved, rejected, returned_for_revision]
timestamps: [createdAt, updatedAt]


## 4. MarketingActivityReport

reportNumber: String
reportCode: String
createdBy: Employee ID
createdDate: Date
planID: MarketingPlan ID
activityID: MarketingActivity ID
planType: [daily, weekly, monthly, quarterly, yearly, custom]
channelType: [physical, digital]
isOutOfPlan: Boolean
mainActivityNumber: Number
reportDate: Date
periodStart: Date
periodEnd: Date
locationAddress: String

kpi: [
  measurementUnit: String
  targetNumber: Number
  achievedPercentage: Number
  amountBirr: Number
]

timeSpentHours: Number
taskDescription: String
challengesProblems: String
correctiveAction: String
costBirr: Number
attachments: [Attachment]
remark: String
managementComments: String
comments: [ChatMessage]
status: [started, in_progress, completed, submitted, reviewed]
timestamps: [createdAt, updatedAt]


## 5. MarketResearch

researchNumber: String
researchCode: String
researchDate: Date
title: String
researchType: String
objective: String
priority: [urgent, critical, high, medium, low]
problemsFound: String
correctiveAction: String
costBirr: Number
note: String
attachments: [Attachment]

approvalStatus: [not_requested, requested, pending, approved, rejected, returned_for_revision]
requestedBy: Employee ID
reviewedBy: Employee ID
comments: [ChatMessage]

status: [draft, requested, pending, approved, rejected, completed, cancelled]
createdBy: Employee ID
timestamps: [createdAt, updatedAt]


## 6. MarketingProposal

proposalNumber: String
proposalCode: String
proposalDate: Date
title: String
proposalType: String
objective: String
priority: [urgent, critical, high, medium, low]
note: String
attachments: [Attachment]

approvalStatus: [not_requested, requested, pending, approved, rejected, returned_for_revision]
requestedBy: Employee ID
reviewedBy: Employee ID
comments: [ChatMessage]

status: [draft, requested, pending, approved, rejected, completed, cancelled]
createdBy: Employee ID
timestamps: [createdAt, updatedAt]


## 7. MarketingKPITracker

trackerNumber: String
planID: MarketingPlan ID
planType: [daily, weekly, monthly, quarterly, yearly, custom]
customDate: Date
recordedDate: Date
mainTask: String
plannedValue: Number
actualValue: Number
varianceValue: Number
analysisNotes: String
activityStatus: [poor, fair, good, very_good, excellent]
createdBy: Employee ID
timestamps: [createdAt, updatedAt]


## 8. MarketingBudgetRequest

budgetNumber: String
budgetCode: String
requestDate: Date
title: String
requestType: String
requestReason: String
priority: [urgent, critical, high, medium, low]

items: [
  itemNumber: String
  itemName: String
  unitLabel: String
  quantity: Number
  unitPriceBirr: Number
  totalPriceBirr: Number
  sortOrder: Number
]

subTotalBirr: Number
vatBirr: Number
grandTotalBirr: Number

remark: String
note: String
attachments: [Attachment]

approvalStatus: [not_requested, requested, pending, approved, rejected, returned_for_revision]
requestedBy: Employee ID
reviewedBy: Employee ID
approvalHistory: [
  action: String
  actionBy: Employee ID
  comment: String
  date: Date
]
comments: [ChatMessage]

status: [draft, requested, pending, approved, rejected, returned_for_revision, completed, cancelled]
timestamps: [createdAt, updatedAt]


## 9. MarketingProductSnapshot

productCode: String
snapshotDate: Date
productName: String
productDescription: String
measurementUnit: String
stockQuantity: Number
availableStockQuantity: Number
unitPriceWithVAT: Number
priority: [urgent, critical, high, medium, low]
createdBy: Employee ID
createdAt: Date


## 10. Tender

tenderCode: String
tenderReferenceNumber: String
entryDate: Date
title: String
productsDescription: String
organizationName: String
organizationAddress: String
tenderSource: String

cpoAmountBirr: Number

publicationDate: Date
documentPriceBirr: Number
submissionDeadline: Date
estimatedValueBirr: Number

purchaseApproved: Boolean

remark: String
note: String
attachments: [Attachment]

approvalStatus: [not_requested, requested, pending, approved, rejected, returned_for_revision]
requestedBy: Employee ID
reviewedBy: Employee ID
approvalHistory: [
  action: String
  actionBy: Employee ID
  comment: String
  date: Date
]
comments: [ChatMessage]

status: [draft, requested, pending, approved, lost, won, submitted, cancelled]
createdBy: Employee ID
timestamps: [createdAt, updatedAt]


## 11. TenderCPORecord

recordNumber: String
tenderID: Tender ID
recordDate: Date
submissionDate: Date
tenderReferenceNumber: String
organizationName: String
organizationAddress: String
cpoNumber: String
cpoAmountBirr: Number
bankName: String
status: [collected, submitted, returned, cancelled]
createdBy: Employee ID
timestamps: [createdAt, updatedAt]


## 12. Shared Subschemas

### Attachment

fileName: String
fileURL: String
fileType: [png, jpg, jpeg, webp, gif, pdf, doc, docx, xls, xlsx, other]
fileSize: Number
uploadedBy: Employee ID
uploadedAt: Date


### ChatMessage

sender: Employee ID
message: String
attachments: [Attachment]
sentAt: Date
isEdited: Boolean
editedAt: Date


### ApprovalHistory

action: [requested, approved, rejected, returned_for_revision, resubmitted]
actionBy: Employee ID
comment: String
attachments: [Attachment]
date: Date
