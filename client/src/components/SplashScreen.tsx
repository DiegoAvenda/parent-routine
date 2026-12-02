export function SplashScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-950">
      <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-3xl text-white shadow-lg shadow-indigo-500/30">
        ✓
      </div>
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
        Cargando Parent Routine…
      </p>
    </div>
  );
}
