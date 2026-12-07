import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { AuthService, authService } from '@/src/modules/auth';
import {
  SimulationRepository,
  SimulationService,
  scenarioService,
  useSimulationStore,
} from '@/src/modules/simulations/core';
import { StudentDashboardPage } from '@/src/modules/students/StudentDashboardPage';
import { getStudentPortalOverview } from '@/src/modules/students/studentService';
import { adminToggleClassTrack } from '@/src/modules/admin/adminService';
import { MemoryStorageAdapter } from '@/src/services/storage/StorageAdapter';
import { useAuthStore } from '@/src/store/useAuthStore';
import { SimulationTrack } from '@/src/types';
import { DomainValidationError } from '@/src/utils/errors';

describe('Student Portal confidentiality, track restrictions, and launch flow', () => {
  beforeEach(() => {
    window.localStorage.clear();
    authService.resetSeededData();
    useAuthStore.getState().initialize();
    useSimulationStore.getState().clearActiveSession();
  });

  it('hides confidential pre-release assessment scores while showing released scores and feedback', () => {
    const storage = new MemoryStorageAdapter();
    const auth = new AuthService(storage);
    const repo = new SimulationRepository(storage);
    const { user: maya } = auth.loginAsDemoUser('usr-student-1');

    const overview = getStudentPortalOverview(maya, 'usr-student-1', auth, repo);

    // Released Business assessment (score 88) is visible
    expect(overview.assessments).toHaveLength(1);
    expect(overview.assessments[0]?.totalScore).toBe(88);
    expect(overview.feedback).toHaveLength(1);

    // Unreleased IT assessment (score 79) must NEVER expose its score to the student
    const unreleasedRow = overview.historyRows.find(
      (r) => r.sessionId === 'sim-maya-it-prev',
    );
    expect(unreleasedRow?.assessmentStatus).toBe('Pending Release');
    expect(unreleasedRow?.releasedScore).toBeNull();
    expect(unreleasedRow?.teacherFeedback).toBeNull();
  });

  it('enforces class track assignment restrictions when launching a simulation', () => {
    const storage = new MemoryStorageAdapter();
    const auth = new AuthService(storage);
    const repo = new SimulationRepository(storage);
    const simService = new SimulationService(repo, scenarioService, auth);

    // Priya (usr-student-3) is in BUS-310, which only has Business track assigned
    const { user: priya } = auth.loginAsDemoUser('usr-student-3');

    expect(() =>
      simService.startSimulation(priya, {
        studentId: 'usr-student-3',
        track: SimulationTrack.IT,
      }),
    ).toThrow(DomainValidationError);

    // Even if admin removes Business track from BUS-310, starting Business is blocked
    const { user: admin } = auth.loginAsDemoUser('usr-admin-1');
    adminToggleClassTrack(admin, 'cls-bus-310', SimulationTrack.Business, auth);
    expect(() =>
      simService.startSimulation(priya, {
        studentId: 'usr-student-3',
        track: SimulationTrack.Business,
      }),
    ).toThrow(DomainValidationError);
  });

  it('displays profile, tracks, briefing modal, and transitions into the virtual desktop workspace', () => {
    useAuthStore.getState().loginAsDemoUser('usr-student-1');

    render(
      <MemoryRouter initialEntries={['/student']}>
        <Routes>
          <Route path="/student" element={<StudentDashboardPage />} />
          <Route
            path="/student/workspace/:sessionId"
            element={<h1>Virtual Desktop Workspace Loaded</h1>}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { name: 'Welcome back, Maya Lin' }),
    ).toBeInTheDocument();
    expect(screen.getByText('STU-204-018')).toBeInTheDocument();
    expect(screen.getByText('Dr. Elena Rostova')).toBeInTheDocument();
    expect(screen.getByText('88/100')).toBeInTheDocument();
    expect(screen.queryByText('79/100')).not.toBeInTheDocument();

    // Select IT WORKSIM -> Briefing Modal -> Start Simulation -> Workspace route
    fireEvent.click(screen.getByRole('button', { name: /Select IT WORKSIM/i }));
    expect(
      screen.getByRole('heading', { name: /IT WORKSIM — Workplace Briefing/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Junior IT Support Technician'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Start Simulation' }));
    expect(
      screen.getByRole('heading', { name: 'Virtual Desktop Workspace Loaded' }),
    ).toBeInTheDocument();
  });
});
