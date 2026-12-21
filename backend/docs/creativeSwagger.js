export const creativeTags = [
  {
    name: 'Creative Department',
    description: 'Internal product R&D: product ideas, CAD/graphic designs & versions, prototype BOMs, and fabrication runs'
  }
];

const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string' },
  description: 'MongoDB ObjectId'
};

export const creativePaths = {
  '/api/creative/dashboard': {
    get: {
      tags: ['Creative Department'],
      summary: 'Get Creative Department status summary counts across ideas, designs, prototypes, and fabrications',
      responses: { 200: { description: 'Dashboard metrics retrieved successfully' } }
    }
  },
  '/api/creative/ideas': {
    get: {
      tags: ['Creative Department'],
      summary: 'List creative product ideas with filtering and pagination',
      responses: { 200: { description: 'Ideas retrieved successfully' } }
    },
    post: {
      tags: ['Creative Department'],
      summary: 'Register a new creative product idea',
      responses: { 201: { description: 'Idea created successfully' } }
    }
  },
  '/api/creative/ideas/{id}': {
    get: {
      tags: ['Creative Department'],
      summary: 'Get creative product idea by ID',
      parameters: [idParam],
      responses: { 200: { description: 'Idea retrieved successfully' }, 404: { description: 'Not found' } }
    },
    put: {
      tags: ['Creative Department'],
      summary: 'Update creative product idea',
      parameters: [idParam],
      responses: { 200: { description: 'Idea updated successfully' } }
    },
    delete: {
      tags: ['Creative Department'],
      summary: 'Delete unlinked creative product idea',
      parameters: [idParam],
      responses: { 200: { description: 'Idea deleted successfully' } }
    }
  },
  '/api/creative/ideas/{id}/review': {
    post: {
      tags: ['Creative Department'],
      summary: 'Approve or reject a creative product idea',
      parameters: [idParam],
      responses: { 200: { description: 'Idea reviewed successfully' } }
    }
  },
  '/api/creative/designs': {
    get: {
      tags: ['Creative Department'],
      summary: 'List creative product designs',
      responses: { 200: { description: 'Designs retrieved successfully' } }
    },
    post: {
      tags: ['Creative Department'],
      summary: 'Create a creative product design for an approved idea',
      responses: { 201: { description: 'Design created successfully' } }
    }
  },
  '/api/creative/designs/{id}': {
    get: {
      tags: ['Creative Department'],
      summary: 'Get creative product design by ID',
      parameters: [idParam],
      responses: { 200: { description: 'Design retrieved successfully' } }
    },
    put: {
      tags: ['Creative Department'],
      summary: 'Update creative product design',
      parameters: [idParam],
      responses: { 200: { description: 'Design updated successfully' } }
    },
    delete: {
      tags: ['Creative Department'],
      summary: 'Delete unlinked creative product design',
      parameters: [idParam],
      responses: { 200: { description: 'Design deleted successfully' } }
    }
  },
  '/api/creative/designs/{id}/status': {
    patch: {
      tags: ['Creative Department'],
      summary: 'Update design workflow status',
      parameters: [idParam],
      responses: { 200: { description: 'Design status updated' } }
    }
  },
  '/api/creative/designs/{id}/checklists/{checklistId}': {
    patch: {
      tags: ['Creative Department'],
      summary: 'Toggle or update a finishing checklist item on a design',
      parameters: [
        idParam,
        { name: 'checklistId', in: 'path', required: true, schema: { type: 'string' } }
      ],
      responses: { 200: { description: 'Checklist item updated' } }
    }
  },
  '/api/creative/designs/{id}/versions': {
    post: {
      tags: ['Creative Department'],
      summary: 'Submit a new version of source/preview/machine-ready files for a design',
      parameters: [idParam],
      responses: { 201: { description: 'Design version added' } }
    }
  },
  '/api/creative/designs/{id}/versions/{versionNo}/review': {
    post: {
      tags: ['Creative Department'],
      summary: 'Approve or reject a specific design version',
      parameters: [
        idParam,
        { name: 'versionNo', in: 'path', required: true, schema: { type: 'integer' } }
      ],
      responses: { 200: { description: 'Design version reviewed' } }
    }
  },
  '/api/creative/prototypes': {
    get: {
      tags: ['Creative Department'],
      summary: 'List creative product prototypes',
      responses: { 200: { description: 'Prototypes retrieved successfully' } }
    },
    post: {
      tags: ['Creative Department'],
      summary: 'Create a prototype with BOM from an approved design version',
      responses: { 201: { description: 'Prototype created successfully' } }
    }
  },
  '/api/creative/prototypes/{id}': {
    get: {
      tags: ['Creative Department'],
      summary: 'Get creative product prototype by ID',
      parameters: [idParam],
      responses: { 200: { description: 'Prototype retrieved successfully' } }
    },
    put: {
      tags: ['Creative Department'],
      summary: 'Update prototype and recompute BOM required quantities',
      parameters: [idParam],
      responses: { 200: { description: 'Prototype updated successfully' } }
    },
    delete: {
      tags: ['Creative Department'],
      summary: 'Delete unlinked prototype',
      parameters: [idParam],
      responses: { 200: { description: 'Prototype deleted successfully' } }
    }
  },
  '/api/creative/prototypes/{id}/check-stock': {
    post: {
      tags: ['Creative Department'],
      summary: 'Evaluate prototype BOM items against StockBalance availability',
      parameters: [idParam],
      responses: { 200: { description: 'Stock availability checked' } }
    }
  },
  '/api/creative/prototypes/{id}/request-materials': {
    post: {
      tags: ['Creative Department'],
      summary: 'Generate StaffRequest for in-stock BOM items and PurchaseRequest for shortages',
      parameters: [idParam],
      responses: { 201: { description: 'Requisitions created and linked to BOM' } }
    }
  },
  '/api/creative/prototypes/{id}/review': {
    post: {
      tags: ['Creative Department'],
      summary: 'Review and approve/reject a creative product prototype',
      parameters: [idParam],
      responses: { 200: { description: 'Prototype reviewed successfully' } }
    }
  },
  '/api/creative/fabrications': {
    get: {
      tags: ['Creative Department'],
      summary: 'List creative product fabrication runs',
      responses: { 200: { description: 'Fabrications retrieved successfully' } }
    },
    post: {
      tags: ['Creative Department'],
      summary: 'Create a fabrication run for an approved prototype',
      responses: { 201: { description: 'Fabrication created successfully' } }
    }
  },
  '/api/creative/fabrications/{id}': {
    get: {
      tags: ['Creative Department'],
      summary: 'Get fabrication run by ID',
      parameters: [idParam],
      responses: { 200: { description: 'Fabrication retrieved successfully' } }
    },
    put: {
      tags: ['Creative Department'],
      summary: 'Update fabrication run details',
      parameters: [idParam],
      responses: { 200: { description: 'Fabrication updated successfully' } }
    },
    delete: {
      tags: ['Creative Department'],
      summary: 'Delete planned/hold fabrication run',
      parameters: [idParam],
      responses: { 200: { description: 'Fabrication deleted successfully' } }
    }
  },
  '/api/creative/fabrications/{id}/status': {
    patch: {
      tags: ['Creative Department'],
      summary: 'Update fabrication run status',
      parameters: [idParam],
      responses: { 200: { description: 'Fabrication status updated' } }
    }
  },
  '/api/creative/fabrications/{id}/tasks': {
    post: {
      tags: ['Creative Department'],
      summary: 'Add a task to a fabrication run',
      parameters: [idParam],
      responses: { 201: { description: 'Task added successfully' } }
    }
  },
  '/api/creative/fabrications/{id}/tasks/{taskId}': {
    patch: {
      tags: ['Creative Department'],
      summary: 'Update a fabrication task (employees can update tasks assigned to them)',
      parameters: [
        idParam,
        { name: 'taskId', in: 'path', required: true, schema: { type: 'string' } }
      ],
      responses: { 200: { description: 'Task updated successfully' } }
    }
  },
  '/api/creative/fabrications/{id}/usages': {
    put: {
      tags: ['Creative Department'],
      summary: 'Record or update material usages and SIV/StaffReturn/Wastage links on a fabrication run',
      parameters: [idParam],
      responses: { 200: { description: 'Usages updated successfully' } }
    }
  },
  '/api/creative/fabrications/{id}/review': {
    post: {
      tags: ['Creative Department'],
      summary: 'Review fabrication run (marking completed also completes parent prototype)',
      parameters: [idParam],
      responses: { 200: { description: 'Fabrication reviewed successfully' } }
    }
  }
};
