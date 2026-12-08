import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  FolderKanban,
  Gamepad2,
  LogIn,
  LogOut,
  PlusCircle,
  Sparkles,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isSoundMuted, setSoundMuted, subscribeMute, unlockAudio } from '../lib/soundEffects';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [muted, setMuted] = useState(() => isSoundMuted());

  useEffect(() => {
    return subscribeMute(setMuted);
  }, []);

  const isActive = (path: string) =>
    location.pathname === path
      ? 'bg-violet-200/80 text-slate-900'
      : 'text-slate-700 hover:text-slate-950 hover:bg-violet-100/70';

  const toggleSound = () => {
    unlockAudio();
    setSoundMuted(!muted);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-violet-200/80 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link to="/" className="flex items-center gap-2.5 font-extrabold tracking-tight text-slate-900">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-400 to-rose-400 shadow-sm">
            <Sparkles className="h-5 w-5 text-white" />
          </span>
          <span className="text-xl">
            Quiz<span className="text-violet-700">Pulse</span>
          </span>
        </Link>

        <nav className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleSound}
            title={muted ? 'Activar sonidos' : 'Silenciar sonidos'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-bold text-slate-800 transition hover:bg-violet-100"
          >
            {muted ? (
              <>
                <VolumeX className="h-4 w-4 text-rose-600" />
                <span className="hidden sm:inline">Silencio</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-emerald-700" />
                <span className="hidden sm:inline">Sonido</span>
              </>
            )}
          </button>

          <Link
            to="/join"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-200 border border-emerald-300 px-3.5 py-2 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-300"
          >
            <Gamepad2 className="h-4 w-4 text-emerald-800" />
            Unirse a partida
          </Link>

          {user && (
            <>
              <Link
                to="/my-quizzes"
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${isActive('/my-quizzes')}`}
              >
                <FolderKanban className="h-4 w-4" />
                Mis Cuestionarios
              </Link>
              <Link
                to="/quizzes/new"
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${isActive('/quizzes/new')}`}
              >
                <PlusCircle className="h-4 w-4" />
                Crear
              </Link>
            </>
          )}

          {user ? (
            <div className="flex items-center gap-2 pl-1">
              <span className="hidden items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-bold text-slate-800 sm:inline-flex">
                <UserCheck className="h-3.5 w-3.5 text-violet-700" />
                {user.username}
              </span>
              <button
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <LogOut className="h-3.5 w-3.5" />
                Salir
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-100 px-3.5 py-2 text-sm font-bold text-slate-900 transition hover:bg-violet-200"
            >
              <LogIn className="h-4 w-4 text-violet-700" />
              Entrar / Registrarse
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
