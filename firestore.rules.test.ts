/**
 * Security Rules Specification & Dirty Dozen Verification Suite for LearnSpace.
 * Maps each adversarial case in security_spec.md to expected PERMISSION_DENIED assertions.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actorUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const dirtyDozenCases: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Cross-user profile get',
    operation: 'get',
    path: '/users/userA',
    actorUid: 'userB',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId)',
  },
  {
    id: 2,
    name: 'User collection enumeration',
    operation: 'list',
    path: '/users',
    actorUid: 'userA',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if false',
  },
  {
    id: 3,
    name: 'Identity spoofing on course create',
    operation: 'create',
    path: '/users/userA/courses/cs101',
    actorUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userB', title: 'Spoofed Course' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidCourse -> data.ownerId == request.auth.uid',
  },
  {
    id: 4,
    name: 'Shadow field injection on course create',
    operation: 'create',
    path: '/users/userA/courses/cs101',
    actorUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', title: 'Valid', isAdmin: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidCourse -> data.keys().hasOnly(...)',
  },
  {
    id: 5,
    name: 'Shadow field injection on checklist update',
    operation: 'update',
    path: '/users/userA/courses/cs101',
    actorUid: 'userA',
    emailVerified: true,
    payload: { tasks: [], role: 'superadmin' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'affectedKeys().hasOnly(...) && isValidCourse(incoming())',
  },
  {
    id: 6,
    name: 'Unverified email write attempt',
    operation: 'create',
    path: '/users/userA/courses/cs101',
    actorUid: 'userA',
    emailVerified: false,
    payload: { ownerId: 'userA', title: 'Unverified' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isVerifiedUser()',
  },
  {
    id: 7,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: '/users/userA/courses/cs101',
    actorUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time',
  },
  {
    id: 8,
    name: 'Immutable createdAt tampering on update',
    operation: 'update',
    path: '/users/userA/courses/cs101',
    actorUid: 'userA',
    emailVerified: true,
    payload: { createdAt: '2026-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == existing().createdAt',
  },
  {
    id: 9,
    name: 'Oversized/invalid document ID poisoning',
    operation: 'create',
    path: '/users/userA/courses/' + 'a'.repeat(200),
    actorUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', title: 'Long ID' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(courseId)',
  },
  {
    id: 10,
    name: 'Oversized title string denial-of-wallet',
    operation: 'create',
    path: '/users/userA/courses/cs101',
    actorUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', title: 'X'.repeat(500) },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.title.size() <= 160',
  },
  {
    id: 11,
    name: 'Array element type poisoning',
    operation: 'update',
    path: '/users/userA/courses/cs101',
    actorUid: 'userA',
    emailVerified: true,
    payload: { tasks: ['invalid-primitive'] },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidBoundedMapList -> items[0] is map',
  },
  {
    id: 12,
    name: 'Orphan course write without parent profile',
    operation: 'create',
    path: '/users/ghostUser/courses/cs101',
    actorUid: 'ghostUser',
    emailVerified: true,
    payload: { ownerId: 'ghostUser', title: 'Orphan' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'hasValidParentProfile(userId)',
  },
];
