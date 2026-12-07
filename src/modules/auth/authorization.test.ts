import { describe, expect, it } from 'vitest';
import { AuthService } from '@/src/modules/auth/authService';
import {
  getStudentEvidenceRecords,
  getStudentPortalOverview,
} from '@/src/modules/students/studentService';
import {
  getClassRosterForTeacher,
  getTeacherPortalOverview,
  toggleTrackForAuthorizedClass,
  verifyTeacherStudentReviewAccess,
} from '@/src/modules/teachers/teacherService';
import {
  getAdminPortalOverview,
  toggleDemoUserActiveStatus,
} from '@/src/modules/admin/adminService';
import { MemoryStorageAdapter } from '@/src/services/storage/StorageAdapter';
import { SimulationTrack } from '@/src/types';
import { AuthorizationError } from '@/src/utils/errors';

describe('Service-level Role-Based and Relationship Authorization', () => {
  it('allows a student to read their own records but forbids reading another student record', () => {
    const storage = new MemoryStorageAdapter();
    const service = new AuthService(storage);
    const { user: maya } = service.loginAsDemoUser('usr-student-1');

    const ownOverview = getStudentPortalOverview(maya, 'usr-student-1', service);
    expect(ownOverview.student.id).toBe('usr-student-1');

    expect(() =>
      getStudentPortalOverview(maya, 'usr-student-2', service),
    ).toThrow(AuthorizationError);

    expect(() =>
      getStudentEvidenceRecords(maya, 'usr-student-2', service),
    ).toThrow(AuthorizationError);
  });

  it('allows a teacher to inspect assigned classes but forbids reviewing unassigned classes', () => {
    const storage = new MemoryStorageAdapter();
    const service = new AuthService(storage);
    // Dr. Elena Rostova is assigned ONLY to cls-cs-204, NOT cls-bus-310
    const { user: elena } = service.loginAsDemoUser('usr-teacher-1');

    const overview = getTeacherPortalOverview(elena, service);
    expect(overview.assignedClasses).toHaveLength(1);
    expect(overview.assignedClasses[0]?.classGroup.id).toBe('cls-cs-204');

    const assignedRoster = getClassRosterForTeacher(elena, 'cls-cs-204', service);
    expect(assignedRoster.students.length).toBeGreaterThan(0);

    // Unassigned class cls-bus-310 must throw AuthorizationError
    expect(() =>
      getClassRosterForTeacher(elena, 'cls-bus-310', service),
    ).toThrow(AuthorizationError);

    expect(() =>
      toggleTrackForAuthorizedClass(
        elena,
        'cls-bus-310',
        SimulationTrack.IT,
        service,
      ),
    ).toThrow(AuthorizationError);

    // Student Priya (usr-student-3) belongs to unassigned class cls-bus-310
    expect(() =>
      verifyTeacherStudentReviewAccess(elena, 'usr-student-3', service),
    ).toThrow(AuthorizationError);
  });

  it('prevents students and teachers from invoking admin-only service operations', () => {
    const storage = new MemoryStorageAdapter();
    const service = new AuthService(storage);

    const { user: student } = service.loginAsDemoUser('usr-student-1');
    expect(() => getAdminPortalOverview(student, service)).toThrow(
      AuthorizationError,
    );

    const { user: teacher } = service.loginAsDemoUser('usr-teacher-1');
    expect(() => getAdminPortalOverview(teacher, service)).toThrow(
      AuthorizationError,
    );
    expect(() =>
      toggleDemoUserActiveStatus(teacher, 'usr-student-1', service),
    ).toThrow(AuthorizationError);
  });
});
