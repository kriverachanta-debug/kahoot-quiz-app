import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { AuthPage } from './pages/AuthPage';
import { MyQuizzesPage } from './pages/MyQuizzesPage';
import { QuizEditorPage } from './pages/QuizEditorPage';
import { SoloPlayPage } from './pages/SoloPlayPage';
import { JoinGamePage } from './pages/JoinGamePage';
import { HostRoomPage } from './pages/HostRoomPage';
import { FoldersPage } from './pages/FoldersPage';
import { FolderDetailPage } from './pages/FolderDetailPage';
import { ProfilePage } from './pages/ProfilePage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { FlashcardSetEditorPage } from './pages/FlashcardSetEditorPage';
import { FlashcardPracticeView } from './pages/FlashcardPracticeView';
import { QuizToFlashcardsPage } from './pages/QuizToFlashcardsPage';
import { unlockAudio } from './lib/soundEffects';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="py-16 text-center text-sm font-medium text-slate-600 dark:text-slate-400">
        Verificando sesión...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  return <>{children}</>;
}

export function App() {
  const { user } = useAuth();

  useEffect(() => {
    const handleUnlock = () => unlockAudio();
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gradient-to-br from-rose-50 via-amber-50/75 to-sky-100 text-slate-900 transition-colors dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 dark:text-slate-100">
        <Navbar />
        <main className="pb-16">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/join" element={<JoinGamePage />} />
            <Route path="/solo/:quizId" element={<SoloPlayPage />} />
            <Route
              path="/my-quizzes"
              element={
                <ProtectedRoute>
                  <MyQuizzesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quizzes/new"
              element={
                <ProtectedRoute>
                  <QuizEditorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quizzes/:id/edit"
              element={
                <ProtectedRoute>
                  <QuizEditorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/host/:quizId"
              element={
                <ProtectedRoute>
                  <HostRoomPage />
                </ProtectedRoute>
              }
            />
            <Route path="/folders" element={<FoldersPage />} />
            <Route path="/folders/:id" element={<FolderDetailPage />} />
            <Route
              path="/profile"
              element={<ProfilePage userId={user?.id ?? undefined} />}
            />
            <Route path="/profile/:userId" element={<ProfilePage />} />
            <Route path="/flashcards" element={<FlashcardsPage />} />
            <Route path="/flashcards/new" element={<FlashcardSetEditorPage />} />
            <Route path="/flashcards/:id/edit" element={<FlashcardSetEditorPage />} />
            <Route path="/flashcards/:id/practice" element={<FlashcardPracticeView />} />
            <Route path="/flashcards/convert" element={<QuizToFlashcardsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
