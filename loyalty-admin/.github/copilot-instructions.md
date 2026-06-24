# GitHub Copilot Instructions for Loyalty Admin Dashboard

## Project Overview
This is a **Remix.js full-stack application** for managing a loyalty program system. It handles receipt validation, reward distribution, user management, and campaign orchestration with a multi-tenant architecture.

## Core Architecture

### Tech Stack
- **Framework**: Remix.js (React + Node.js backend)
- **Database**: PostgreSQL with Prisma ORM
- **UI**: Ant Design components
- **Authentication**: Session-based with RBAC
- **Message Queue**: RabbitMQ for async processing
- **Deployment**: PM2 with GitHub Actions CI/CD

### Multi-Tenant Architecture
```typescript
// Always use prismaByCompany for database operations
import { prismaByCompany } from '~/utils/db.server';

// Sets PostgreSQL session variable for RLS
const data = await prismaByCompany(companyId).table.findMany({...});
```

**Critical**: Never use the raw `db` or `prisma` client directly - always use `prismaByCompany(companyId)` to maintain data isolation.

## Key Patterns & Conventions

### 1. Permission-Based Access Control
```typescript
// Check permissions in loaders and actions
const { permissions } = useOutletContext();
if (!permissions.includes('can_approve_receipts')) {
  throw new Response('Forbidden', { status: 403 });
}
```

**Available permissions**: See `app/consts/permissions.ts` for complete list including receipt operations, user management, fraud detection, etc.

### 2. Status Management with Enums
```typescript
// Use Prisma enums for status tracking
enum StatusReceipt {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  IN_REVIEW = 'IN_REVIEW'
}
```

**Common status flows**:
- Receipt validation: PENDING → APPROVED/REJECTED/IN_REVIEW
- Campaign entries: PENDING → COMPLETED/CANCELLED
- Reward instances: AVAILABLE → REWARDED/RESERVED/RETRIEVED

### 3. Async Processing with RabbitMQ
```javascript
// Publish to queue for background processing
await rbmq1wayClient.publishToQueue('queue_name', {
  companyId,
  userId,
  data: {...}
});
```

**Common queues**: Reward processing, receipt validation, webhook notifications, fraud detection.

### 4. Complex Database Queries
```typescript
// Use Prisma transactions for data consistency
await prismaByCompany(companyId).$transaction([
  prismaByCompany(companyId).receipt.update({...}),
  prismaByCompany(companyId).campaignEntry.update({...}),
]);
```

**Query patterns**:
- Include related data with `include`
- Filter by date ranges, status, company
- Use aggregations for counts and statistics

### 5. File Upload & Image Processing
```javascript
// Use Sharp for image processing
import sharp from 'sharp';
const processedImage = await sharp(imageBuffer)
  .resize(800, 600)
  .jpeg({ quality: 80 })
  .toBuffer();
```

**Storage**: AWS S3 integration for file uploads with signed URLs.

## Critical Developer Workflows

### Receipt Validation Flow
1. **Upload**: User submits receipt with image and metadata
2. **Validation**: Admin reviews and can APPROVE/REJECT/MARK_IN_REVIEW
3. **Processing**: Approved receipts trigger reward distribution via RabbitMQ
4. **Audit**: All actions logged with validator ID and timestamps

### Reward Distribution
1. **Campaign Setup**: Configure rewards, eligibility criteria, limits
2. **Instance Creation**: Generate reward instances (vouchers, points, products)
3. **Distribution**: Link rewards to approved receipts/campaign entries
4. **Redemption**: Track usage and expiration

### User Management & Fraud Detection
1. **RBAC**: Role-based permissions with granular controls
2. **Fraud Monitoring**: Automated detection of suspicious patterns
3. **User Status**: ACTIVE/INACTIVE/SUSPENDED/DEACTIVATED states
4. **Audit Trail**: Complete activity logging

## Development Commands

### Setup & Development
```bash
# Install dependencies
npm install

# Generate Prisma client
npx prisma generate

# Start development server
npm run dev

# Type checking
npm run typecheck

# Code formatting (Prettier + sort-imports)
npm run format
```

### Database Operations
```bash
# Push schema changes to database
npx prisma db push

# Generate client after schema changes
npx prisma generate

# View migration status
npx prisma migrate status

```

### Build & Deployment
```bash
# Production build
npm run build

# Start production server
npm start
```

## File Structure Conventions

### Route Organization
```
routes/
├── api/           # API endpoints
├── campaigns/     # Campaign management pages
├── customers/     # User management pages
├── settings/      # Configuration pages
└── rewards/       # Reward management pages
```

### Component Patterns
```jsx
// Use Ant Design components consistently
import { Table, Button, Modal, Form } from 'antd';

// Follow Remix conventions for data loading
export async function loader({ params, request }) {
  // Authentication & permission checks
  // Data fetching with prismaByCompany
}

export default function Component() {
  const { data, permissions } = useLoaderData();
  // Component logic
}
```

### Service Layer
```javascript
// API service calls
class ApiService {
  static async get(url) { /* fetch logic */ }
  static async post(url, data) { /* post logic */ }
}

// Business logic controllers
export async function processReceipt(data) {
  // Validation, database updates, queue publishing
}
```

## Common Patterns to Follow

### Error Handling
```javascript
try {
  const result = await operation();
  return { success: true, data: result };
} catch (error) {
  console.error('Operation failed:', error);
  return { success: false, message: error.message };
}
```

### Data Validation
```javascript
// Use Prisma schema validations
// Add custom validation in controllers
if (!data.companyId) {
  throw new Error('Company ID is required');
}
```

### Logging & Debugging
```javascript
// Use console.log for debugging (will be removed in production)
// Include context in logs
console.log('Processing receipt:', { receiptId, companyId, status });
```

### Query Optimization
```javascript
// ❌ AVOID: Parallel query calls (Promise.all, Promise.allSettled)
const [users, receipts, campaigns] = await Promise.all([
  prismaByCompany(companyId).user.findMany(),
  prismaByCompany(companyId).receipt.findMany(),
  prismaByCompany(companyId).campaign.findMany()
]);

// ✅ DO: Sequential query calls for better performance
const users = await prismaByCompany(companyId).user.findMany();
const receipts = await prismaByCompany(companyId).receipt.findMany();
const campaigns = await prismaByCompany(companyId).campaign.findMany();

// For complex queries, use single optimized query with includes
const data = await prismaByCompany(companyId).receipt.findMany({
  include: {
    companyUser: true,
    campaignEntry: {
      include: {
        campaign: true
      }
    }
  }
});
```

**Critical**: Never use `Promise.all()` or parallel query execution. Always execute database queries sequentially to avoid connection pool exhaustion and performance issues.

## Security Considerations

### Authentication & Authorization
- Always validate user sessions in loaders
- Check permissions before sensitive operations
- Use HTTPS for all external communications

### Data Protection
- Multi-tenant isolation via RLS
- Input sanitization for user data
- Secure file upload handling

### API Security
- Validate request parameters
- Rate limiting for sensitive endpoints
- Audit logging for all data modifications

## Testing & Quality Assurance

### Code Quality
- TypeScript for type safety
- ESLint for code consistency
- Prettier for formatting
- Pre-commit hooks for quality checks

### Manual Testing Checklist
- [ ] Receipt upload and validation flow
- [ ] Permission-based UI rendering
- [ ] Multi-tenant data isolation
- [ ] Async processing via RabbitMQ
- [ ] File upload and processing
- [ ] Error handling and user feedback

## Deployment & Monitoring

### Environment Variables
```env
DATABASE_URL=postgresql://...
RABBITMQ_URL=amqp://...
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
SESSION_SECRET=...
```

### Monitoring
- PM2 process monitoring
- Application logs
- Database query performance
- Queue processing status

## Pull Request Review Guidelines

### Security & Data Integrity (Priority 1)
- [ ] **Multi-tenant isolation**: Verify all database operations use `prismaByCompany(companyId)` - never raw `db` or `prisma`
- [ ] **Permission checks**: Ensure proper permission validation in loaders and actions
- [ ] **Input validation**: Check for SQL injection, XSS, and proper data sanitization
- [ ] **Session handling**: Validate session management and authentication flows
- [ ] **RLS compliance**: Confirm Row Level Security is maintained for all queries

### Database & Transactions (Priority 1)
- [ ] **Transaction boundaries**: Review Prisma transactions for data consistency
- [ ] **Query efficiency**: Check for N+1 queries and optimize with proper `include` statements
- [ ] **Sequential queries**: Ensure no parallel query calls (Promise.all) - use sequential execution only
- [ ] **Schema changes**: Validate Prisma schema modifications and migrations
- [ ] **Audit trails**: Ensure all critical operations log user actions and timestamps
- [ ] **Status transitions**: Verify proper enum usage and state machine flows

### Async Processing & Message Queues (Priority 2)
- [ ] **RabbitMQ integration**: Check queue naming, message formats, and error handling
- [ ] **Background job reliability**: Ensure proper error handling and retry mechanisms
- [ ] **Message consistency**: Validate that queue messages include required `companyId` and user context
- [ ] **Consumer error handling**: Review dead letter queues and failure scenarios

### Code Quality & Architecture (Priority 2)
- [ ] **TypeScript usage**: Ensure proper typing, especially for database operations
- [ ] **Error handling**: Check for comprehensive try-catch blocks and error responses
- [ ] **Code organization**: Verify adherence to Remix conventions and file structure
- [ ] **Performance**: Review for memory leaks, inefficient loops, and large data processing
- [ ] **Testing**: Ensure critical business logic has appropriate test coverage

### Business Logic Validation (Priority 3)
- [ ] **Receipt validation flow**: Verify proper status transitions and validation rules
- [ ] **Reward distribution**: Check calculation accuracy and business rule compliance
- [ ] **Fraud detection**: Review fraud detection logic and user status management
- [ ] **Campaign logic**: Validate campaign configuration and reward eligibility
- [ ] **Financial accuracy**: Ensure monetary calculations and point balances are correct

### Deployment & Operations (Priority 3)
- [ ] **Environment variables**: Check for proper environment variable usage
- [ ] **Build process**: Verify build scripts and dependencies are correctly configured
- [ ] **Migration safety**: Review database migrations for rollback capability
- [ ] **Logging**: Ensure appropriate logging levels and sensitive data masking
- [ ] **Performance impact**: Assess potential performance implications of changes
- [ ] **Documentation updates**: Verify docs/ folder is updated for any new features, API changes, or configuration modifications

### Review Checklist Template
```markdown
## PR Review Checklist

### 🔒 Security & Data Integrity
- [ ] Multi-tenant isolation maintained
- [ ] Permission checks implemented
- [ ] Input validation complete
- [ ] Session handling secure

### 🗄️ Database & Transactions
- [ ] Transactions properly scoped
- [ ] Queries optimized
- [ ] Schema changes validated
- [ ] Audit trails complete

### 📨 Async Processing
- [ ] Queue messages properly formatted
- [ ] Error handling in consumers
- [ ] Background job reliability

### 💻 Code Quality
- [ ] TypeScript types correct
- [ ] Error handling comprehensive
- [ ] Code follows conventions
- [ ] Performance considerations

### 💼 Business Logic
- [ ] Receipt flows validated
- [ ] Reward calculations accurate
- [ ] Fraud detection working
- [ ] Campaign rules correct

### 🚀 Deployment Ready
- [ ] Environment variables configured
- [ ] Build process working
- [ ] Migrations safe
- [ ] Logging appropriate
- [ ] Documentation updated
```

### Common Review Comments
- "Please use `prismaByCompany(companyId)` instead of raw Prisma client"
- "Add permission check for this operation"
- "This needs to be wrapped in a transaction"
- "Missing audit logging for this user action"
- "Queue message should include companyId context"
- "Add proper error handling for this async operation"
- "This status transition needs validation"
- "Replace Promise.all with sequential queries to avoid connection pool exhaustion"
- "Please update docs/ folder for this new feature/API change"

## Getting Help

### Key Files for Reference
- `prisma/schema.prisma` - Database schema and relationships
- `app/consts/permissions.ts` - Permission definitions
- `app/utils/db.server.ts` - Database utilities
- `app/services/authenticator.ts` - Authentication logic
- `remix.config.js` - Route configuration

### Common Issues
- **Database connection**: Check `DATABASE_URL` and Prisma client generation
- **Permission errors**: Verify user roles and permission assignments
- **File uploads**: Check AWS S3 configuration and Sharp installation
- **RabbitMQ issues**: Verify queue connections and message formats

Remember: This is a production loyalty system handling financial transactions. Always prioritize data integrity, security, and audit trails in your implementations.</content>
