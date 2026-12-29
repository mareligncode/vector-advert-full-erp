import { bearerAuthNote } from '../components.js';

const okResponse = (description) => ({
  200: {
    description,
    content: { 'application/json': { schema: { type: 'object' } } }
  }
});

const idParam = { $ref: '#/components/parameters/IdParam' };

export const itPaths = {
  '/api/it/dashboard': {
    get: {
      tags: ['IT'],
      summary: 'Get IT management dashboard KPIs, SLA metrics, and category/asset breakdowns',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      responses: okResponse('IT dashboard summary')
    }
  },
  '/api/it/audit-logs': {
    get: {
      tags: ['IT'],
      summary: 'List IT activity audit logs (security logs restricted to authorized security roles)',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'entityType', in: 'query', schema: { type: 'string' } },
        { name: 'entityId', in: 'query', schema: { type: 'string' } },
        { name: 'action', in: 'query', schema: { type: 'string' } },
        { name: 'search', in: 'query', schema: { type: 'string' } },
        { name: 'page', in: 'query', schema: { type: 'integer' } },
        { name: 'limit', in: 'query', schema: { type: 'integer' } }
      ],
      responses: okResponse('IT audit logs')
    }
  },
  '/api/it/requests': {
    get: {
      tags: ['IT'],
      summary: 'List IT service requests scoped by role and confidentiality',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'category', in: 'query', schema: { type: 'string', enum: ['hardware', 'software', 'security'] } },
        { name: 'subcategory', in: 'query', schema: { type: 'string' } },
        { name: 'status', in: 'query', schema: { type: 'string' } },
        { name: 'priority', in: 'query', schema: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] } },
        { name: 'approvalStatus', in: 'query', schema: { type: 'string' } },
        { name: 'mine', in: 'query', schema: { type: 'string' } },
        { name: 'assignedToMe', in: 'query', schema: { type: 'string' } },
        { name: 'slaBreached', in: 'query', schema: { type: 'string' } },
        { name: 'search', in: 'query', schema: { type: 'string' } },
        { name: 'page', in: 'query', schema: { type: 'integer' } },
        { name: 'limit', in: 'query', schema: { type: 'integer' } }
      ],
      responses: okResponse('IT requests list')
    },
    post: {
      tags: ['IT'],
      summary: 'Submit a new Hardware, Software, or Security IT service request',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['category', 'subcategory', 'title', 'description']
            }
          }
        }
      },
      responses: {
        201: { description: 'IT request submitted' },
        400: { $ref: '#/components/responses/BadRequest' }
      }
    }
  },
  '/api/it/requests/{id}': {
    get: {
      tags: ['IT'],
      summary: 'Get a single IT service request with history and comments',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('IT request detail')
    }
  },
  '/api/it/requests/{id}/approval': {
    patch: {
      tags: ['IT'],
      summary: 'Approve or reject an IT service request',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Approval decision recorded')
    }
  },
  '/api/it/requests/{id}/assign': {
    patch: {
      tags: ['IT'],
      summary: 'Assign an IT service request to an IT staff member',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('IT request assigned')
    }
  },
  '/api/it/requests/{id}/status': {
    patch: {
      tags: ['IT'],
      summary: 'Transition IT service request execution status',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('IT request status updated')
    }
  },
  '/api/it/requests/{id}/verify': {
    patch: {
      tags: ['IT'],
      summary: 'Verify completion (or reopen) an IT service request',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('IT request verified or reopened')
    }
  },
  '/api/it/requests/{id}/comments': {
    post: {
      tags: ['IT'],
      summary: 'Add a public or internal comment to an IT service request',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: {
        201: { description: 'Comment added' },
        403: { $ref: '#/components/responses/Forbidden' }
      }
    }
  },
  '/api/it/requests/{id}/link-procurement': {
    patch: {
      tags: ['IT'],
      summary: 'Link an IT service request to a Store StaffRequest or PurchaseRequest',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Store/Procurement link updated')
    }
  },
  '/api/it/assets': {
    get: {
      tags: ['IT'],
      summary: 'List IT assets (employees see assigned equipment; IT staff see catalog)',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'assetType', in: 'query', schema: { type: 'string' } },
        { name: 'status', in: 'query', schema: { type: 'string' } },
        { name: 'department', in: 'query', schema: { type: 'string' } },
        { name: 'expiringWithinDays', in: 'query', schema: { type: 'integer' } },
        { name: 'search', in: 'query', schema: { type: 'string' } }
      ],
      responses: okResponse('IT assets list')
    },
    post: {
      tags: ['IT'],
      summary: 'Register a new IT hardware/network/software asset',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { type: 'object', required: ['name', 'assetType'] }
          }
        }
      },
      responses: {
        201: { description: 'IT asset registered' },
        400: { $ref: '#/components/responses/BadRequest' }
      }
    }
  },
  '/api/it/assets/{id}': {
    get: {
      tags: ['IT'],
      summary: 'Get IT asset details, assignment history, maintenance logs, and linked tickets',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('IT asset detail')
    },
    put: {
      tags: ['IT'],
      summary: 'Update IT asset metadata, technical specs, or warranty',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('IT asset updated')
    }
  },
  '/api/it/assets/{id}/transfer': {
    post: {
      tags: ['IT'],
      summary: 'Assign, transfer, or return an IT asset',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('IT asset assignment updated')
    }
  },
  '/api/it/assets/{id}/dispose': {
    post: {
      tags: ['IT'],
      summary: 'Dispose of a damaged or obsolete IT asset',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('IT asset disposed')
    }
  },
  '/api/it/maintenance': {
    get: {
      tags: ['IT'],
      summary: 'List IT asset maintenance and regular checkup logs',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'assetId', in: 'query', schema: { type: 'string' } },
        { name: 'maintenanceType', in: 'query', schema: { type: 'string' } },
        { name: 'status', in: 'query', schema: { type: 'string' } }
      ],
      responses: okResponse('IT maintenance logs')
    },
    post: {
      tags: ['IT'],
      summary: 'Create an IT asset maintenance or regular checkup record',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      responses: {
        201: { description: 'IT maintenance log created' }
      }
    }
  },
  '/api/it/maintenance/{id}': {
    patch: {
      tags: ['IT'],
      summary: 'Update an IT asset maintenance log and synchronize asset status',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('IT maintenance log updated')
    }
  }
};
