// OpenAPI 3 specification served by Swagger UI at /docs.
const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const json = (schema) => ({ 'application/json': { schema } });
const obj = (properties, required) => ({ type: 'object', properties, ...(required ? { required } : {}) });
const str = (extra = {}) => ({ type: 'string', ...extra });
const idParam = (name = 'id', description = 'MongoDB ObjectId') => ({ name, in: 'path', required: true, schema: str(), description });
const query = (name, description, schema = str()) => ({ name, in: 'query', required: false, schema, description });

const ERR = {
  400: { description: 'Validation failed', content: json(ref('Error')) },
  401: { description: 'Not signed in', content: json(ref('Error')) },
  403: { description: 'Forbidden – role or ownership does not allow this', content: json(ref('Error')) },
  404: { description: 'Not found', content: json(ref('Error')) },
  409: { description: 'Conflict (duplicate, stale edit or invalid state transition)', content: json(ref('Error')) },
  413: { description: 'File too large', content: json(ref('Error')) },
  415: { description: 'Unsupported or mismatched file type', content: json(ref('Error')) },
  429: { description: 'Too many requests – rate limit reached', content: json(ref('Error')) },
  503: { description: 'AI is not configured', content: json(ref('Error')) },
};

// Helper: builds one operation with the shared error responses.
function op(tag, summary, description, { params = [], body, multipart, ok = ref('Success'), status = 200, secured = true, errors = [400, 401, 403, 404, 409], roles } = {}) {
  const responses = { [status]: { description: 'Success', content: json(ok) } };
  errors.filter((c) => secured || c !== 401).forEach((c) => { responses[c] = ERR[c]; });
  return {
    tags: [tag], summary,
    description: description + (roles ? `\n\n**Allowed roles:** ${roles}` : secured ? '\n\n**Allowed roles:** any signed-in user' : ''),
    ...(secured ? { security: [{ cookieAuth: [] }] } : {}),
    ...(params.length ? { parameters: params } : {}),
    ...(body ? { requestBody: { required: true, content: json(body) } } : {}),
    ...(multipart ? { requestBody: { required: true, content: { 'multipart/form-data': { schema: multipart } } } } : {}),
    responses,
  };
}

const userOut = obj({ success: { type: 'boolean' }, user: ref('User') });
const docOut = obj({ success: { type: 'boolean' }, document: ref('Document') });
const pageProps = { total: { type: 'integer' }, page: { type: 'integer' }, pages: { type: 'integer' } };
const docId = idParam('id', 'Document id');

const paths = {
  '/health': { get: op('System', 'Health check', 'Returns ok when the API is running.', { secured: false, errors: [], ok: obj({ success: { type: 'boolean' }, status: str(), time: str() }) }) },

  '/auth/register': { post: op('Auth', 'Create an account', 'Public sign-up. Always creates an **employee** (any `role` sent is ignored); password is hashed with bcrypt and a session cookie is issued. Rate limited: 10 sign-ups per IP per hour.', { secured: false, status: 201, errors: [400, 409, 429], body: obj({ name: str(), email: str({ format: 'email' }), password: str({ minLength: 8, description: 'Min 8 chars, at least one letter and one number' }) }, ['name', 'email', 'password']), ok: userOut }) },
  '/auth/login': { post: op('Auth', 'Sign in with email and password', 'Creates a server-side session (cookie `documind.sid`). Rate limited: 5 failed attempts per IP in 15 minutes. A wrong email and a wrong password give the same 401 message; 403 means the account is deactivated.', { secured: false, errors: [400, 401, 403, 429], body: obj({ email: str({ format: 'email' }), password: str() }, ['email', 'password']), ok: userOut }) },
  '/auth/logout': { post: op('Auth', 'Sign out', 'Destroys the session and clears the cookie.', { errors: [401] }) },
  '/auth/me': { get: op('Auth', 'Current user', 'Returns the signed-in user. `hasPassword` is false for Google-only accounts (the Profile page then offers "Set a password").', { errors: [401], ok: obj({ success: { type: 'boolean' }, user: { allOf: [ref('User'), obj({ hasPassword: { type: 'boolean' } })] } }) }) },
  '/auth/google/status': { get: op('Auth', 'Is Google sign-in configured?', 'Used by the UI to show/hide the Google button.', { secured: false, errors: [], ok: obj({ success: { type: 'boolean' }, enabled: { type: 'boolean' } }) }) },
  '/auth/google': { get: { tags: ['Auth'], summary: 'Start Google OAuth 2.0 sign-in', description: 'Redirects the browser to Google\'s consent screen. Open this URL in a browser tab (not via Swagger "Try it out").', responses: { 302: { description: 'Redirect to Google' } } } },
  '/auth/google/callback': { get: { tags: ['Auth'], summary: 'Google OAuth 2.0 callback', description: 'Google redirects here after consent. Creates/links the user, starts a session and redirects to the app dashboard.', responses: { 302: { description: 'Redirect to the client app' } } } },

  '/users/directory': { get: op('Users', 'Search users to share with', 'Minimal user directory (id, name, email, role) of active users.', { params: [query('q', 'Name or email fragment')], errors: [401], ok: obj({ success: { type: 'boolean' }, users: { type: 'array', items: ref('User') } }) }) },
  '/users/me': { put: op('Users', 'Update my profile', 'Change own name / department.', { errors: [400, 401], body: obj({ name: str(), department: str() }), ok: userOut }) },
  '/users/me/password': { put: op('Users', 'Change my password', 'Requires the current password unless the account was created with Google and has no password yet.', { errors: [400, 401], body: obj({ currentPassword: str(), newPassword: str({ minLength: 8 }) }, ['newPassword']) }) },
  '/users': {
    get: op('Users', 'List users', 'Paginated, searchable user list.', { roles: 'admin', params: [query('q', 'Search name/email'), query('role', 'Filter by role', str({ enum: ['admin', 'manager', 'employee'] })), query('page', 'Page number', { type: 'integer' }), query('limit', 'Page size (max 50)', { type: 'integer' })], errors: [401, 403], ok: obj({ success: { type: 'boolean' }, users: { type: 'array', items: ref('User') }, ...pageProps }) }),
    post: op('Users', 'Create a user', 'Admin creates an account with any role.', { roles: 'admin', status: 201, errors: [400, 401, 403, 409], body: obj({ name: str(), email: str({ format: 'email' }), password: str({ minLength: 8 }), role: str({ enum: ['admin', 'manager', 'employee'] }), department: str() }, ['name', 'email', 'password', 'role']), ok: userOut }),
  },
  '/users/{id}': {
    get: op('Users', 'Get a user', 'User details plus their document count.', { roles: 'admin', params: [idParam('id', 'User id')], ok: obj({ success: { type: 'boolean' }, user: ref('User'), documentCount: { type: 'integer' } }) }),
    put: op('Users', 'Update a user', 'Change name, role, active flag, department or reset the password. Send only the fields to change; an empty `department` clears it. Role changes apply on the user\'s next request. Resetting the password or deactivating signs the user out everywhere. Returns 409 if this would leave no active admin, and 400 if you try to deactivate yourself.', { roles: 'admin', params: [idParam('id', 'User id')], body: obj({ name: str(), role: str({ enum: ['admin', 'manager', 'employee'] }), isActive: { type: 'boolean' }, department: str(), password: str() }), ok: userOut }),
    delete: op('Users', 'Delete a user', 'Deletes the user and cascades to their documents, stored files, their chats and chats about their documents; removes them from other documents\' share lists and ends their sessions. Cannot delete yourself (400) or the last active admin (409).', { roles: 'admin', params: [idParam('id', 'User id')] }),
  },

  '/documents': {
    post: op('Documents', 'Upload a document', 'Multipart upload (field `file`). Validated for type (pdf, docx, txt, md, csv, png, jpg, webp), size (default 10 MB) and file signature. AI analysis runs in the background – poll `GET /documents/{id}` until `aiStatus` is not `pending`.', { status: 201, errors: [400, 401, 413, 415], multipart: obj({ file: str({ format: 'binary' }), title: str(), category: str({ enum: ['invoice', 'contract', 'policy', 'form', 'report', 'other'] }) }, ['file']), ok: docOut }),
    get: op('Documents', 'List documents', 'Search and filter documents. `scope`: mine (default), shared (shared with me), review (manager/admin queue), all (admin).', { params: [query('scope', 'Which documents', str({ enum: ['mine', 'shared', 'review', 'all'] })), query('q', 'Search title, summary, tags, fields'), query('status', 'Filter by status', str({ enum: ['draft', 'in_review', 'approved', 'rejected'] })), query('category', 'Filter by category'), query('page', 'Page', { type: 'integer' }), query('limit', 'Page size', { type: 'integer' })], errors: [401, 403], ok: obj({ success: { type: 'boolean' }, items: { type: 'array', items: ref('Document') }, ...pageProps }) }),
  },
  '/documents/stats': { get: op('Documents', 'My dashboard statistics', 'Counts by status/category, storage used, shared-with-me count, pending reviews (managers/admins) recent uploads, and `alerts` (due or expiry dates overdue or within 30 days).', { errors: [401] }) },
  '/documents/{id}': {
    get: op('Documents', 'Get a document', 'Metadata, summary, extracted fields, sharing and review info. Also returns what the caller may do.', { params: [docId], ok: obj({ success: { type: 'boolean' }, document: ref('Document'), permissions: obj({ canEdit: { type: 'boolean' }, canReview: { type: 'boolean' } }) }) }),
    put: op('Documents', 'Update a document', 'Edit title, category, tags, summary and correct the AI-extracted fields. Send `version` (the `__v` you loaded) to detect concurrent edits. Not allowed while in review.', { roles: 'owner or admin', params: [docId], body: obj({ title: str(), category: str(), tags: { type: 'array', items: str() }, summary: str(), extractedFields: { type: 'array', items: ref('Field') }, fieldsVerified: { type: 'boolean' }, version: { type: 'integer' } }), ok: docOut }),
    delete: op('Documents', 'Delete a document', 'Removes the record, the stored file and its chat history.', { roles: 'owner or admin', params: [docId] }),
  },
  '/documents/{id}/download': { get: op('Documents', 'Download the original file', 'Streams the stored file.', { params: [docId], ok: { type: 'string', format: 'binary' } }) },
  '/documents/{id}/export': { get: op('Documents', 'Export extracted data', 'Download key fields / summary as CSV, JSON or TXT.', { params: [docId, query('format', 'csv (default), json or txt', str({ enum: ['csv', 'json', 'txt'] }))], ok: { type: 'string' } }) },
  '/documents/{id}/analyze': { post: op('Documents', 'Re-run AI analysis', 'Re-extracts summary, category, tags and fields (e.g. after a transient AI failure).', { roles: 'owner or admin', params: [docId], status: 202, ok: docOut }) },
  '/documents/{id}/share': { post: op('Documents', 'Share with a user', 'Grants view/comment access, optionally with an expiry date. Re-sharing updates the existing entry.', { roles: 'owner or admin', params: [docId], body: obj({ userId: str(), permission: str({ enum: ['view', 'comment'] }), expiresAt: str({ format: 'date-time' }) }, ['userId']), ok: docOut }) },
  '/documents/{id}/share/{userId}': { delete: op('Documents', 'Revoke access', 'Removes a user from the document\'s share list.', { roles: 'owner or admin', params: [docId, idParam('userId', 'User id')], ok: docOut }) },
  '/documents/{id}/submit': { post: op('Documents', 'Submit for review', 'Moves a draft/rejected document to `in_review` (atomic – cannot be double-submitted).', { roles: 'owner or admin', params: [docId], ok: docOut }) },
  '/documents/{id}/review': { post: op('Documents', 'Approve or reject', 'Reviewer decision on an `in_review` document. Rejection requires a note. Reviewers cannot review their own documents; only the first decision wins.', { roles: 'manager, admin', params: [docId], body: obj({ decision: str({ enum: ['approved', 'rejected'] }), note: str() }, ['decision']), ok: docOut }) },

  '/chat': { post: op('Assistant', 'Ask the AI assistant', 'Retrieval-augmented chat powered by the Gemini LLM API. With `documentId` the answer is grounded in that document, otherwise in all documents you own or that are shared with you. Replies include source excerpts. Rate limited (15/min).', { errors: [400, 401, 404, 503], body: obj({ message: str({ maxLength: 1500 }), documentId: str() }, ['message']), ok: obj({ success: { type: 'boolean' }, message: ref('ChatMessage') }) }) },
  '/chat/history': {
    get: op('Assistant', 'Chat history', 'Your conversation for a document (or the workspace when `documentId` is omitted).', { params: [query('documentId', 'Document id')], errors: [401], ok: obj({ success: { type: 'boolean' }, messages: { type: 'array', items: ref('ChatMessage') }, aiConfigured: { type: 'boolean' } }) }),
    delete: op('Assistant', 'Clear chat history', 'Deletes your conversation for the given scope.', { params: [query('documentId', 'Document id')], errors: [401] }),
  },

  '/admin/stats': { get: op('Admin', 'System analytics', 'Users by role, documents by status/category, storage, AI usage and uploads per day (last 14 days).', { roles: 'admin', errors: [401, 403] }) },
  '/admin/activity': { get: op('Admin', 'Audit log', 'Paginated audit trail of sign-ins, uploads, shares, reviews and admin actions.', { roles: 'admin', params: [query('action', 'Action prefix, e.g. document or user.delete'), query('page', 'Page', { type: 'integer' }), query('limit', 'Page size', { type: 'integer' })], errors: [401, 403], ok: obj({ success: { type: 'boolean' }, items: { type: 'array', items: obj({ action: str(), targetLabel: str(), createdAt: str(), user: ref('User') }) }, ...pageProps }) }) },
};

module.exports = {
  openapi: '3.0.3',
  info: { title: 'DocuMind API', version: '1.0.0', description: 'REST API for DocuMind – an AI document workspace (INFO 6150 Final Project).\n\n**How to authenticate in Swagger:** call `POST /auth/login` below first. Your browser stores the `documind.sid` session cookie and the other endpoints will then work from "Try it out".' },
  servers: [{ url: '/api', description: 'Current server' }],
  tags: ['System', 'Auth', 'Users', 'Documents', 'Assistant', 'Admin'].map((name) => ({ name })),
  components: {
    securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'documind.sid', description: 'Session cookie issued by /auth/login or Google OAuth' } },
    schemas: {
      Success: obj({ success: { type: 'boolean' }, message: str() }),
      Error: obj({ success: { type: 'boolean', example: false }, message: str(), errors: { type: 'array', items: obj({ field: str(), message: str() }) } }),
      User: obj({ _id: str(), name: str(), email: str(), role: str({ enum: ['admin', 'manager', 'employee'] }), department: str(), isActive: { type: 'boolean' }, avatar: str(), lastLoginAt: str({ format: 'date-time' }), createdAt: str({ format: 'date-time' }) }),
      Field: obj({ key: str(), value: str() }),
      Document: obj({
        _id: str(), title: str(), originalName: str(), mimeType: str(), size: { type: 'integer' },
        owner: ref('User'), category: str({ enum: ['invoice', 'contract', 'policy', 'form', 'report', 'other'] }), tags: { type: 'array', items: str() },
        summary: str(), extractedFields: { type: 'array', items: ref('Field') }, fieldsVerified: { type: 'boolean' }, wordCount: { type: 'integer' },
        aiStatus: str({ enum: ['pending', 'done', 'failed', 'skipped'] }), aiError: str(),
        status: str({ enum: ['draft', 'in_review', 'approved', 'rejected'] }), reviewer: ref('User'), reviewNote: str(),
        sharedWith: { type: 'array', items: obj({ user: ref('User'), permission: str(), expiresAt: str() }) }, __v: { type: 'integer' }, createdAt: str(),
      }),
      ChatMessage: obj({ _id: str(), role: str({ enum: ['user', 'assistant'] }), content: str(), sources: { type: 'array', items: obj({ documentId: str(), title: str(), snippet: str() }) }, createdAt: str() }),
    },
  },
  paths,
};
