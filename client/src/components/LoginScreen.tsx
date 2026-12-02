import { signInWithGoogle } from '../lib/auth';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.29 9.14 5.38 12 5.38Z"
      />
    </svg>
  );
}

const FEATURES = [
  {
    emoji: '🔔',
    title: 'Avisos a los dos celulares',
    text: 'Notificaciones push reales en la mañana, tarde y noche, con botón para marcar “Ya lo hice”.',
  },
  {
    emoji: '👨‍👩‍👧',
    title: 'Sincronizado al instante',
    text: 'Cuando uno marca una rutina, el otro lo ve al momento, con el nombre de quién la completó.',
  },
  {
    emoji: '📊',
    title: 'Historial de cumplimiento',
    text: 'Revisa cómo van los últimos 7 y 30 días por hijo y mascota.',
  },
];

export function LoginScreen() {
  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-b from-indigo-50 via-slate-50 to-white dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-4xl text-white shadow-xl shadow-indigo-500/30">
            ✓
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Parent Routine
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Rutinas de hijos y mascotas, sincronizadas entre los dos cuidadores.
          </p>
        </div>

        <ul className="mb-8 space-y-3">
          {FEATURES.map((feature) => (
            <li
              key={feature.title}
              className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white/70 p-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/70"
            >
              <span className="text-2xl" aria-hidden="true">
                {feature.emoji}
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {feature.title}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {feature.text}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={signInWithGoogle}
          className="flex w-full items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <GoogleIcon />
          Continuar con Google
        </button>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
          Al entrar se crea tu hogar automáticamente. Comparte tu código de 6 caracteres con
          tu pareja para que ambos vean las mismas rutinas.
        </p>
      </main>
    </div>
  );
}
