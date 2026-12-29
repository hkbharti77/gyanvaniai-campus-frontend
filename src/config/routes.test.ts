import test from 'node:test';
import assert from 'node:assert/strict';
import {canAccessRoute, getRoleHomeRoute, matchRoute} from './routes';

const REQUIRED_STATIC_ROUTES = [
  '/dashboard',
  '/dashboard/analytics',
  '/institutions',
  '/campuses',
  '/departments',
  '/programs',
  '/subjects',
  '/academics/sessions',
  '/academics/batches',
  '/academics/semesters',
  '/academics/sections',
  '/academics/calendar',
  '/admissions/dashboard',
  '/admissions/leads',
  '/admissions/pipeline',
  '/admissions/counsellors',
  '/admissions/follow-ups',
  '/admissions/applications',
  '/admissions/forms',
  '/admissions/documents',
  '/admissions/seats',
  '/admissions/reports',
  '/students/dashboard',
  '/students',
  '/students/new',
  '/students/import',
  '/students/documents',
  '/students/id-cards',
  '/students/promotions',
  '/students/reports',
  '/faculty/dashboard',
  '/faculty',
  '/faculty/new',
  '/faculty/allocations',
  '/faculty/workload',
  '/attendance',
  '/attendance/mark',
  '/attendance/register',
  '/attendance/corrections',
  '/attendance/shortage',
  '/attendance/reports',
  '/timetable',
  '/timetable/builder',
  '/timetable/faculty',
  '/timetable/classes',
  '/timetable/rooms',
  '/timetable/substitutions',
  '/finance/dashboard',
  '/finance/categories',
  '/finance/structures',
  '/finance/assignments',
  '/finance/collection',
  '/finance/dues',
  '/finance/concessions',
  '/finance/transactions',
  '/finance/receipts',
  '/finance/refunds',
  '/finance/reports',
  '/examinations/dashboard',
  '/examinations/types',
  '/examinations/schedules',
  '/examinations/marks',
  '/examinations/grading',
  '/examinations/processing',
  '/examinations/results',
  '/examinations/marksheets',
  '/examinations/reports',
  '/whatsapp/dashboard',
  '/whatsapp/inbox',
  '/whatsapp/templates',
  '/whatsapp/campaigns',
  '/whatsapp/automations',
  '/whatsapp/logs',
  '/whatsapp/settings',
  '/ai/dashboard',
  '/ai/playground',
  '/ai/knowledge-base',
  '/ai/documents',
  '/ai/instructions',
  '/ai/history',
  '/ai/settings',
  '/admin/users',
  '/admin/roles',
  '/admin/permissions',
  '/admin/activity',
  '/admin/notifications',
  '/admin/branding',
  '/admin/settings',
  '/admin/demo-data',
  '/signin',
  '/forgot-password',
  '/reset-password',
  '/access-denied',
  '/profile',
  '/notifications',
  '/help',
  '/application-status',
  '/student-portal',
  '/faculty-portal',
  '/parent-portal',
];

test('every required Phase 1 static route matches exactly', () => {
  for (const path of REQUIRED_STATIC_ROUTES) {
    const matched = matchRoute(path);
    assert.equal(matched.route.path, path, `Expected exact match for ${path}`);
  }
});

test('dynamic routes extract params and do not collide with static siblings', () => {
  assert.equal(matchRoute('/students/new').route.path, '/students/new');
  const stu = matchRoute('/students/stu-1001');
  assert.equal(stu.route.path, '/students/:id');
  assert.equal(stu.params.id, 'stu-1001');

  assert.equal(matchRoute('/faculty/new').route.path, '/faculty/new');
  const fac = matchRoute('/faculty/fac-201');
  assert.equal(fac.route.path, '/faculty/:id');
  assert.equal(fac.params.id, 'fac-201');

  const apply = matchRoute('/apply/fall-2027-btech');
  assert.equal(apply.route.path, '/apply/:formSlug');
  assert.equal(apply.params.formSlug, 'fall-2027-btech');
  assert.equal(apply.route.standalone, true);
});

test('RBAC access guards protect admin and module routes', () => {
  const rolesRoute = matchRoute('/admin/roles').route;
  assert.equal(canAccessRoute(rolesRoute, 'Super Admin'), true);
  assert.equal(canAccessRoute(rolesRoute, 'Campus Admin'), false);
  assert.equal(canAccessRoute(rolesRoute, 'Faculty'), false);
  assert.equal(canAccessRoute(rolesRoute, 'Student'), false);

  const financeRoute = matchRoute('/finance/transactions').route;
  assert.equal(canAccessRoute(financeRoute, 'Accountant'), true);
  assert.equal(canAccessRoute(financeRoute, 'Counsellor'), false);

  assert.equal(getRoleHomeRoute('Student'), '/student-portal');
  assert.equal(getRoleHomeRoute('Accountant'), '/finance/dashboard');
  assert.equal(getRoleHomeRoute('Exam Controller'), '/examinations/dashboard');
});

test('unknown routes return notFound flag and Exam Controller/Principal access examinations', () => {
  const missing = matchRoute('/this-route-does-not-exist');
  assert.equal(missing.notFound, true);
  assert.equal(missing.pathname, '/this-route-does-not-exist');

  const examApproval = matchRoute('/examinations/approval').route;
  assert.equal(canAccessRoute(examApproval, 'Exam Controller'), true);
  assert.equal(canAccessRoute(examApproval, 'Principal'), true);
  assert.equal(canAccessRoute(examApproval, 'Faculty'), false);
});

