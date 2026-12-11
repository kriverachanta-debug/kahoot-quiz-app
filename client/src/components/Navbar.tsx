import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  FolderKanban,
  Gamepad2,
  LogIn,
  LogOut,
  Moon,
  PlusCircle,
  Play,
  Sparkles,
  Sun,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { isSoundMuted, setSoundMuted, subscribeMute, unlockAudio } from '../lib/soundEffects';

interface DropdownMenuProps {
  trigger: React.ReactNode;
  children: React.ReactNode;
}

export function DropdownMenu({ trigger, children }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative" onMouseLeave={() => setOpen(false)} onMouseEnter={() => setOpen(true)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-bold text-slate-900 transition hover:bg-violet-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        {trigger}
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-56 rounded-xl border border-violet-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900 z-50">
          {children}
        </div>
      )}
    </div>
  );
}

interface DropdownItemProps {
  children: React.ReactNode;
  href?: string;
  active?: boolean;
  icon?: React.ReactNode;
  onClick?: () => void;
}

function DropdownItem({ children, href, active, icon, onClick }: DropdownItemProps) {
  const isActive = active || false;
  return (
    <Link
      to={href || '#'}
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-3 text-sm transition ${
        isActive
          ? 'bg-violet-50 text-violet-900 dark:bg-violet-900/20 dark:text-violet-200'
          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
      }`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </Link>
  );
}

export function Navbar() {
  const { user, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [muted, setMuted] = useState(() => isSoundMuted());

  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    return subscribeMute(setMuted);
  }, []);

  const toggleSound = () => {
    unlockAudio();
    setSoundMuted(!muted);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-violet-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link
          to="/"
          className="flex items-center gap-2.5 font-extrabold tracking-tight text-slate-900 dark:text-slate-100"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-400 to-rose-400 shadow-sm">
            <Sparkles className="h-5 w-5 text-white" />
          </span>
          <span className="text-xl">
            Quiz<span className="text-violet-700 dark:text-violet-400">Pulse</span>
          </span>
        </Link>

        <nav className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
            aria-label={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
            className="inline-flex items-center justify-center rounded-xl border border-violet-200 bg-violet-50 p-2 text-slate-800 transition hover:bg-violet-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-violet-700" />}
          </button>

          <button
            type="button"
            onClick={toggleSound}
            title={muted ? 'Activar sonidos' : 'Silenciar sonidos'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-bold text-slate-800 transition hover:bg-violet-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {muted ? (
              <>
                <VolumeX className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <span className="hidden sm:inline">Silencio</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <span className="hidden sm:inline">Sonido</span>
              </>
            )}
          </button>

          <Link
            to="/join"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-200 border border-emerald-300 px-3.5 py-2 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-300 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
          >
            <Gamepad2 className="h-4 w-4 text-emerald-800 dark:text-emerald-300" />
            Unirse a partida
          </Link>

          {user && (
            <>
              {/* Menú desplegable: Crear */}
              <DropdownMenu trigger={<span><PlusCircle className="h-4 w-4" /> Crear</span>}>
                <DropdownItem
                  href="/quizzes/new"
                  icon={<PlusCircle className="h-4 w-4 text-violet-600" />}
                  active={location.pathname === '/quizzes/new'}
                >
                  Cuestionario
                </DropdownItem>
                <DropdownItem
                  href="/flashcards/new"
                  icon={<Play className="h-4 w-4 text-violet-600" />}
                  active={location.pathname === '/flashcards/new'}
                >
                  Flashcards
                </DropdownItem>
              </DropdownMenu>

              {/* Menú desplegable: Mi contenido */}
              <DropdownMenu trigger={<span><FolderKanban className="h-4 w-4" /> Mi contenido</span>}>
                <DropdownItem
                  href="/my-quizzes"
                  icon={<FolderKanban className="h-4 w-4 text-violet-600" />}
                  active={location.pathname === '/my-quizzes'}
                >
                  Mis cuestionarios
                </DropdownItem>
                <DropdownItem
                  href="/flashcards"
                  icon={<Play className="h-4 w-4 text-violet-600" />}
                  active={location.pathname === '/flashcards'}
                >
                  Mis flashcards
                </DropdownItem>
                <DropdownItem
                  href="/folders"
                  icon={<FolderKanban className="h-4 w-4 text-violet-600" />}
                  active={location.pathname === '/folders'}
                >
                  Mis listas
                </DropdownItem>
              </DropdownMenu>
            </>
          )}

          {user ? (
            <DropdownMenu trigger={<span><UserCheck className="h-4 w-4 text-violet-700 dark:text-violet-400" /> {user.username}</span>}>
              <DropdownItem
                href={`/profile/${user.id}`}
                icon={<UserCheck className="h-4 w-4 text-violet-600" />}
                active={location.pathname === `/profile/${user.id}`}
              >
                Mi perfil
              </DropdownItem>
              <DropdownItem
                href="#"
                icon={<>{isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-violet-700" />}</>}
                onClick={() => toggleTheme()}
              >
                {isDark ? 'Modo claro' : 'Modo oscuro'}
              </DropdownItem>
              <DropdownItem
                href="#"
                icon={<>{muted ? <VolumeX className="h-4 w-4 text-rose-600 dark:text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />}</>}
                onClick={toggleSound}
              >
                {muted ? 'Activar sonidos' : 'Silenciar sonidos'}
              </DropdownItem>
              <DropdownItem
                href="#"
                icon={<LogOut className="h-4 w-4 text-rose-600 dark:text-rose-400" />}
                onClick={() => {
                  logout();
                  navigate('/');
                }}
              >
                Salir
              </DropdownItem>
            </DropdownMenu>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-100 px-3.5 py-2 text-sm font-bold text-slate-900 transition hover:bg-violet-200 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
            >
              <LogIn className="h-4 w-4 text-violet-700 dark:text-violet-300" />
              Entrar / Registrarse
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
