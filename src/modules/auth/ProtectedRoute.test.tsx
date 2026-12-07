import { describe, expect, it, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { ProtectedRoute } from '@/src/modules/auth/ProtectedRoute';
import { authService } from '@/src/modules/auth/authService';
import { useAuthStore } from '@/src/store/useAuthStore';
import { UserRole } from '@/src/types';

function renderGuardedRoute(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/login" element={<h1>Login Screen</h1>} />
        <Route
          path="/student"
          element={
            <ProtectedRoute allowedRoles={[UserRole.Student]}>
              <h1>Student Workspace Content</h1>
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher"
          element={
            <ProtectedRoute allowedRoles={[UserRole.Teacher]}>
              <h1>Teacher Workspace Content</h1>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={[UserRole.Admin]}>
              <h1>Admin Workspace Content</h1>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute role-based route enforcement', () => {
  beforeEach(() => {
    window.localStorage.clear();
    authService.resetSeededData();
    useAuthStore.getState().initialize();
  });

  it('redirects unauthenticated users to the login route', () => {
    renderGuardedRoute('/student');
    expect(screen.getByRole('heading', { name: 'Login Screen' })).toBeInTheDocument();
  });

  it('blocks a signed-in student from accessing teacher routes and shows Forbidden screen', () => {
    useAuthStore.getState().loginAsDemoUser('usr-student-1');

    renderGuardedRoute('/teacher');

    expect(
      screen.queryByRole('heading', { name: 'Teacher Workspace Content' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/403 · Access Forbidden/i)).toBeInTheDocument();
  });

  it('blocks a signed-in teacher from accessing admin routes and shows Forbidden screen', () => {
    useAuthStore.getState().loginAsDemoUser('usr-teacher-1');

    renderGuardedRoute('/admin');

    expect(
      screen.queryByRole('heading', { name: 'Admin Workspace Content' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/403 · Access Forbidden/i)).toBeInTheDocument();
  });

  it('allows an admin to access admin routes', () => {
    useAuthStore.getState().loginAsDemoUser('usr-admin-1');

    renderGuardedRoute('/admin');

    expect(
      screen.getByRole('heading', { name: 'Admin Workspace Content' }),
    ).toBeInTheDocument();
  });
});
