import { Navigate, Route, Routes } from 'react-router-dom';
import { PagePlaceholder } from '../components/PagePlaceholder/PagePlaceholder';
import { pageDefinitions } from './pages';
import { TodayPage } from '../features/tasks/TodayPage';
import { FitnessPage } from '../features/fitness/FitnessPage';
import { MealsPage } from '../features/meals/MealsPage';
import { GamesPage } from '../features/games/GamesPage';
import { GoalsPage } from '../features/goals/GoalsPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { DevelopmentPage } from '../features/development/DevelopmentPage';

export function AppRouter() {
  return (
    <Routes>
      {pageDefinitions.filter((page) => !['/', '/today', '/fitness', '/meals', '/games', '/development', '/future', '/settings'].includes(page.path)).map((page) => (
        <Route
          key={page.path}
          path={page.path}
          element={<PagePlaceholder title={page.title} description={page.description} />}
        />
      ))}
      <Route path="/" element={<DashboardPage />} />
      <Route path="/today" element={<TodayPage />} />
      <Route path="/fitness" element={<FitnessPage />} />
      <Route path="/meals" element={<MealsPage />} />
      <Route path="/games" element={<GamesPage />} />
      <Route path="/development" element={<DevelopmentPage />} />
      <Route path="/future" element={<GoalsPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
