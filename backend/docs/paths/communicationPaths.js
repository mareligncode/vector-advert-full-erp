import { bearerAuthNote } from '../components.js';

const okResponse = (description) => ({
  200: {
    description,
    content: { 'application/json': { schema: { type: 'object' } } }
  }
});

const idParam = { $ref: '#/components/parameters/IdParam' };

export const communicationPaths = {
  '/api/communication/dashboard': {
    get: {
      tags: ['Communication'],
      summary: 'Get communication dashboard summary counts, schedule, reminders, pinned notices, and threads',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      responses: okResponse('Communication dashboard summary')
    }
  },
  '/api/communication/events/poll': {
    get: {
      tags: ['Communication'],
      summary: 'HTTP long-polling endpoint (up to 25s) for live notifications, messages, reminders, and calendar events',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'since', in: 'query', schema: { type: 'string', format: 'date-time' } }
      ],
      responses: okResponse('Live communication events batch')
    }
  },
  '/api/communication/notes': {
    get: {
      tags: ['Communication'],
      summary: 'List visible personal notes, shared notes, and announcements',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'kind', in: 'query', schema: { type: 'string', enum: ['personal', 'shared', 'announcement'] } },
        { name: 'pinned', in: 'query', schema: { type: 'string' } },
        { name: 'search', in: 'query', schema: { type: 'string' } },
        { name: 'archived', in: 'query', schema: { type: 'string' } }
      ],
      responses: okResponse('Notes list')
    },
    post: {
      tags: ['Communication'],
      summary: 'Create a note or management announcement',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: { 'application/json': { schema: { type: 'object', required: ['title'] } } }
      },
      responses: {
        201: { description: 'Note created' },
        403: { $ref: '#/components/responses/Forbidden' }
      }
    }
  },
  '/api/communication/notes/{id}': {
    put: {
      tags: ['Communication'],
      summary: 'Update a note or announcement',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Note updated')
    },
    delete: {
      tags: ['Communication'],
      summary: 'Delete a note',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Note deleted')
    }
  },
  '/api/communication/notes/{id}/acknowledge': {
    post: {
      tags: ['Communication'],
      summary: 'Acknowledge a visible company/department notice',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Notice acknowledged')
    }
  },
  '/api/communication/notes/{id}/checklist/{itemId}': {
    patch: {
      tags: ['Communication'],
      summary: 'Toggle or set checked state of a checklist item on a note',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [
        idParam,
        { name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }
      ],
      responses: okResponse('Checklist item updated')
    }
  },
  '/api/communication/notifications': {
    get: {
      tags: ['Communication'],
      summary: 'List in-app notifications for the authenticated user',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'isRead', in: 'query', schema: { type: 'string' } },
        { name: 'category', in: 'query', schema: { type: 'string' } }
      ],
      responses: okResponse('Notifications list')
    }
  },
  '/api/communication/notifications/read-all': {
    patch: {
      tags: ['Communication'],
      summary: 'Mark all notifications (or a category) as read',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      responses: okResponse('Notifications marked as read')
    }
  },
  '/api/communication/notifications/{id}/read': {
    patch: {
      tags: ['Communication'],
      summary: 'Mark a single notification as read',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Notification marked as read')
    }
  },
  '/api/communication/notifications/{id}': {
    delete: {
      tags: ['Communication'],
      summary: 'Dismiss/delete a notification',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Notification dismissed')
    }
  },
  '/api/communication/users': {
    get: {
      tags: ['Communication'],
      summary: 'List active user directory for starting conversations or sharing notes',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [{ name: 'search', in: 'query', schema: { type: 'string' } }],
      responses: okResponse('Active user directory')
    }
  },
  '/api/communication/conversations': {
    get: {
      tags: ['Communication'],
      summary: 'List conversations for the authenticated user with unread counts',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      responses: okResponse('Conversations list')
    },
    post: {
      tags: ['Communication'],
      summary: 'Create or get a 1:1 DM, group channel, or entity thread',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: { 'application/json': { schema: { type: 'object' } } }
      },
      responses: okResponse('Conversation returned or created')
    }
  },
  '/api/communication/conversations/{id}/messages': {
    get: {
      tags: ['Communication'],
      summary: 'List messages in a conversation',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Messages list')
    },
    post: {
      tags: ['Communication'],
      summary: 'Send a message to a conversation',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      requestBody: {
        required: true,
        content: { 'application/json': { schema: { type: 'object' } } }
      },
      responses: { 201: { description: 'Message sent' } }
    }
  },
  '/api/communication/conversations/{id}/read': {
    patch: {
      tags: ['Communication'],
      summary: 'Mark conversation messages as read up to now',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Conversation marked read')
    }
  },
  '/api/communication/calendar': {
    get: {
      tags: ['Communication'],
      summary: 'Get unified calendar timeline (CalendarEvents + Reminders + projected ERP schedules)',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'start', in: 'query', schema: { type: 'string', format: 'date-time' } },
        { name: 'end', in: 'query', schema: { type: 'string', format: 'date-time' } },
        { name: 'sources', in: 'query', schema: { type: 'string' } }
      ],
      responses: okResponse('Unified calendar events')
    }
  },
  '/api/communication/calendar/events': {
    post: {
      tags: ['Communication'],
      summary: 'Create a calendar event and optionally sync a reminder',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: { 'application/json': { schema: { type: 'object', required: ['title', 'startAt', 'endAt'] } } }
      },
      responses: { 201: { description: 'Calendar event created' } }
    }
  },
  '/api/communication/calendar/events/{id}': {
    put: {
      tags: ['Communication'],
      summary: 'Update a calendar event (organizer only)',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Calendar event updated')
    },
    delete: {
      tags: ['Communication'],
      summary: 'Delete a calendar event (organizer or executive)',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Calendar event deleted')
    }
  },
  '/api/communication/calendar/events/{id}/rsvp': {
    patch: {
      tags: ['Communication'],
      summary: 'Update participant RSVP status for a calendar event',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('RSVP updated')
    }
  },
  '/api/communication/reminders': {
    get: {
      tags: ['Communication'],
      summary: 'List owner reminders filtered by bucket (overdue, today, upcoming, completed, all)',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'bucket', in: 'query', schema: { type: 'string', enum: ['all', 'overdue', 'today', 'upcoming', 'completed'] } },
        { name: 'status', in: 'query', schema: { type: 'string' } }
      ],
      responses: okResponse('Reminders list with bucket counts')
    },
    post: {
      tags: ['Communication'],
      summary: 'Create a scheduled reminder',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: { 'application/json': { schema: { type: 'object', required: ['title', 'remindAt'] } } }
      },
      responses: { 201: { description: 'Reminder scheduled' } }
    }
  },
  '/api/communication/reminders/{id}': {
    put: {
      tags: ['Communication'],
      summary: 'Update an existing reminder',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Reminder updated')
    },
    delete: {
      tags: ['Communication'],
      summary: 'Delete a reminder',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Reminder deleted')
    }
  },
  '/api/communication/reminders/{id}/snooze': {
    patch: {
      tags: ['Communication'],
      summary: 'Snooze a reminder by minutes or snoozedUntil timestamp',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Reminder snoozed')
    }
  },
  '/api/communication/reminders/{id}/complete': {
    patch: {
      tags: ['Communication'],
      summary: 'Complete a reminder and spawn next recurrence if configured',
      description: bearerAuthNote(),
      security: [{ bearerAuth: [] }],
      parameters: [idParam],
      responses: okResponse('Reminder completed')
    }
  }
};
