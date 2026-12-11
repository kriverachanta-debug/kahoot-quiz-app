import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  FolderKanban,
  Gamepad2,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Play,
  Sparkles,
  Sun,
  UserCheck,
  Volume2,
  VolumeX,
  X,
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
        <div className="absolute right-0 mt-0 w-56 rounded-xl border border-violet-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900 z-50">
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

interface MobileSectionProps {
  user: { id: string; username: string };
  isDark: boolean;
  muted: boolean;
  toggleTheme: () => void;
  toggleSound: () => void;
  logout: () => void;
  navigate: ReturnType<typeof useNavigate>;
  closeMobileMenu: () => void;
}

function MobileUserSection({ user, isDark, muted, toggleTheme, toggleSound, logout, navigate, closeMobileMenu }: MobileSectionProps) {
  return (
    <div className="px-2">
      <button
        type="button"
        onClick={() => {
          closeMobileMenu();
        }}
        className="flex items-center gap-1.5 w-full rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-bold text-slate-900 hover:bg-violet-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <UserCheck className="h-4 w-4 text-violet-700 dark:text-violet-400" />
        {user.username}
        <ChevronDown className="ml-auto h-3 w-3" />
      </button>
      <div className="ml-4 py-2 space-y-1">
        <Link
          to={`/profile/${user.id}`}
          onClick={closeMobileMenu}
          className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <UserCheck className="h-4 w-4 text-violet-600" />
          Mi perfil
        </Link>
        <button
          type="button"
          onClick={() => {
            toggleTheme();
            closeMobileMenu();
          }}
          className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-violet-700" />}
          {isDark ? 'Modo claro' : 'Modo oscuro'}
        </button>
        <button
          type="button"
          onClick={() => {
            toggleSound();
            closeMobileMenu();
          }}
          className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          {muted ? <VolumeX className="h-4 w-4 text-rose-600 dark:text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />}
          {muted ? 'Activar sonidos' : 'Silenciar sonidos'}
        </button>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/');
            closeMobileMenu();
          }}
          className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-300 dark:hover:bg-rose-100 dark:hover:text-rose-400"
        >
          <LogOut className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          Salir
        </button>
      </div>
    </div>
  );
}

interface MobileGuestSectionProps {}

function MobileGuestSection({}: MobileGuestSectionProps) {
  return (
    <Link
      to="/auth"
      className="flex items-center gap-2 rounded-xl border border-violet-300 bg-violet-100 px-3 py-2 text-sm font-bold text-slate-900 hover:bg-violet-200 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
    >
      <LogIn className="h-4 w-4 text-violet-700 dark:text-violet-300" />
      Entrar / Registrarse
    </Link>
  );
}

export function Navbar() {
  const { user, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    return subscribeMute(setMuted);
  }, []);

  const toggleSound = () => {
    unlockAudio();
    setSoundMuted(!muted);
  };

  const toggleMobileMenu = () => {
    setMobileMenuOpen((prev) => !prev);
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  // Desktop nav items computed before return to avoid JSX ternary parsing issues
  let desktopNav: React.ReactNode;
  if (user) {
    desktopNav = (
      <>
        <DropdownMenu
          trigger={<span className="flex items-center gap-1.5"><PlusCircle className="h-4 w-4" /> Crear</span>}
        >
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

        <DropdownMenu
          trigger={<span className="flex items-center gap-1.5"><FolderKanban className="h-4 w-4" /> Mi contenido</span>}
        >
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

        <DropdownMenu
          trigger={
            <span className="flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-violet-700 dark:text-violet-400" />
              {user.username}
            </span>
          }
        >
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
      </>
    );
  } else {
    desktopNav = (
      <Link
        to="/auth"
        className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-100 px-3.5 py-2 text-sm font-bold text-slate-900 transition hover:bg-violet-200 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
      >
        <LogIn className="h-4 w-4 text-violet-700 dark:text-violet-300" />
        Entrar / Registrarse
      </Link>
    );
  }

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

        {/* Desktop navigation */}
        <nav className="hidden md:flex flex-wrap items-center gap-2">
          <Link
            to="/join"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-200 border border-emerald-300 px-3.5 py-2 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-300 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
          >
            <Gamepad2 className="h-4 w-4 text-emerald-800 dark:text-emerald-300" />
            Unirse a partida
          </Link>

          {desktopNav}
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={toggleMobileMenu}
          className="md:hidden inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-100 px-3 py-2 text-sm font-bold text-slate-900 transition hover:bg-violet-200 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile menu overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={closeMobileMenu} />
      )}

      {/* Mobile menu content */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex flex-col w-full h-full min-h-screen bg-white dark:bg-slate-950">
          <div className="px-4 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2.5 font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-400 to-rose-400 shadow-sm">
                <Sparkles className="h-4 w-4 text-white" />
              </span>
              <span className="text-xl">
                Quiz<span className="text-violet-700 dark:text-violet-400">Pulse</span>
              </span>
            </div>
            <button
              type="button"
              onClick={closeMobileMenu}
              className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <nav className="px-4 py-4 space-y-3">
            <Link
              to="/join"
              onClick={closeMobileMenu}
              className="flex items-center gap-2 rounded-xl bg-emerald-200 border border-emerald-300 px-3 py-2 text-sm font-bold text-slate-900 hover:bg-emerald-300 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
            >
              <Gamepad2 className="h-4 w-4 text-emerald-800 dark:text-emerald-300" />
              Unirse a partida
            </Link>

            {user ? (
              <>
                <div className="px-2">
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileMenu();
                    }}
                    className="flex items-center gap-1.5 w-full rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-bold text-slate-900 hover:bg-violet-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <PlusCircle className="h-4 w-4 text-violet-600" />
                    Crear
                    <ChevronDown className="ml-auto h-3 w-3" />
                  </button>
                  <div className="ml-4 py-2 space-y-1">
                    <Link
                      to="/quizzes/new"
                      onClick={closeMobileMenu}
                      className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <PlusCircle className="h-4 w-4 text-violet-600" />
                      Cuestionario
                    </Link>
                    <Link
                      to="/flashcards/new"
                      onClick={closeMobileMenu}
                      className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <Play className="h-4 w-4 text-violet-600" />
                      Flashcards
                    </Link>
                  </div>
                </div>

                <div className="px-2">
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileMenu();
                    }}
                    className="flex items-center gap-1.5 w-full rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-bold text-slate-900 hover:bg-violet-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <FolderKanban className="h-4 w-4 text-violet-600" />
                    Mi contenido
                    <ChevronDown className="ml-auto h-3 w-3" />
                  </button>
                  <div className="ml-4 py-2 space-y-1">
                    <Link
                      to="/my-quizzes"
                      onClick={closeMobileMenu}
                      className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <FolderKanban className="h-4 w-4 text-violet-600" />
                      Mis cuestionarios
                    </Link>
                    <Link
                      to="/flashcards"
                      onClick={closeMobileMenu}
                      className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <Play className="h-4 w-4 text-violet-600" />
                      Mis flashcards
                    </Link>
                    <Link
                      to="/folders"
                      onClick={closeMobileMenu}
                      className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <FolderKanban className="h-4 w-4 text-violet-600" />
                      Mis listas
                    </Link>
                  </div>
                </div>

                <MobileUserSection
                  user={user}
                  isDark={isDark}
                  muted={muted}
                  toggleTheme={toggleTheme}
                  toggleSound={toggleSound}
                  logout={logout}
                  navigate={navigate}
                  closeMobileMenu={closeMobileMenu}
                />
              </>
            ) : (
              <MobileGuestSection />
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
