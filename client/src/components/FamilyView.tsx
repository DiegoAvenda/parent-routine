import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { formatTimeLabel } from '../lib/dates';
import {
  CATEGORY_EMOJI,
  CATEGORY_LABELS,
  TIMEZONES,
  type Household,
  type Member,
  type Routine,
  type Subject,
  type SubjectType,
} from '../lib/types';
import { InvitePanel } from './InvitePanel';
import { RoutineModal } from './RoutineModal';
import { SubjectModal } from './SubjectModal';
import { useToast } from './Toast';
import {
  Button,
  Card,
  cx,
  Input,
  Label,
  SectionTitle,
  Select,
  Spinner,
  Switch,
} from './ui';

interface FamilyViewProps {
  household: Household | undefined;
  members: Member[];
  isLoading: boolean;
}

function Skeleton() {
  return (
    <div className="space-y-4">
      <div className="h-44 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-64 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-48 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}

export function FamilyView({ household, members, isLoading }: FamilyViewProps) {
  const qc = useQueryClient();
  const notify = useToast();

  const routinesQuery = useQuery({
    queryKey: ['routines'],
    queryFn: api.getRoutines,
    enabled: Boolean(household),
  });
  const routines = routinesQuery.data?.routines ?? [];

  const [subjectModal, setSubjectModal] = useState<{
    open: boolean;
    subject: Subject | null;
    type: SubjectType;
  }>({ open: false, subject: null, type: 'child' });

  const [routineModal, setRoutineModal] = useState<{
    open: boolean;
    routine: Routine | null;
    subjectId: string | null;
  }>({ open: false, routine: null, subjectId: null });

  const [householdName, setHouseholdName] = useState('');
  const [timezone, setTimezone] = useState('America/Mexico_City');
  const [savingName, setSavingName] = useState(false);
  const [testingPush, setTestingPush] = useState(false);

  useEffect(() => {
    if (!household) return;
    setHouseholdName(household.name);
    setTimezone(household.timezone);
  }, [household?.id, household?.name, household?.timezone]);

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ['household'] });
    void qc.invalidateQueries({ queryKey: ['routines'] });
    void qc.invalidateQueries({ queryKey: ['today'] });
    void qc.invalidateQueries({ queryKey: ['history'] });
  };

  const saveName = async () => {
    const value = householdName.trim();
    if (!value) {
      notify('El nombre no puede estar vacío', 'error');
      return;
    }
    setSavingName(true);
    try {
      await api.updateHousehold({ name: value });
      notify('Nombre del hogar actualizado', 'success');
      refreshAll();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo guardar', 'error');
    } finally {
      setSavingName(false);
    }
  };

  const changeTimezone = async (value: string) => {
    setTimezone(value);
    try {
      await api.updateHousehold({ timezone: value });
      notify('Zona horaria actualizada', 'success');
      refreshAll();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo guardar', 'error');
    }
  };

  const toggleActive = async (routine: Routine) => {
    try {
      await api.updateRoutine(routine.id, { isActive: !routine.isActive });
      await qc.invalidateQueries({ queryKey: ['routines'] });
      await qc.invalidateQueries({ queryKey: ['today'] });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo actualizar', 'error');
    }
  };

  const removeRoutine = async (routine: Routine) => {
    if (!window.confirm(`¿Eliminar la rutina "${routine.title}"?`)) return;
    try {
      await api.deleteRoutine(routine.id);
      notify('Rutina eliminada', 'success');
      refreshAll();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo eliminar', 'error');
    }
  };

  const removeSubject = async (subject: Subject) => {
    const count = routines.filter((routine) => routine.subjectId === subject.id).length;
    const suffix = count > 0 ? ` y sus ${count} rutinas` : '';
    if (!window.confirm(`¿Eliminar a ${subject.name}${suffix}?`)) return;
    try {
      await api.deleteSubject(subject.id);
      notify('Integrante eliminado', 'success');
      refreshAll();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo eliminar', 'error');
    }
  };

  const sendTestPush = async () => {
    setTestingPush(true);
    try {
      const result = await api.testPush();
      notify(
        `Notificación enviada a ${result.sent} de ${result.total} dispositivos`,
        result.sent > 0 ? 'success' : 'error',
      );
    } catch (error) {
      notify(
        error instanceof Error ? error.message : 'No se pudo enviar la prueba',
        'error',
      );
    } finally {
      setTestingPush(false);
    }
  };

  if (isLoading || !household) return <Skeleton />;

  const timezoneOptions = TIMEZONES.includes(household.timezone)
    ? TIMEZONES
    : [household.timezone, ...TIMEZONES];

  const groups = [
    {
      key: 'general',
      label: 'Generales',
      subject: null as Subject | null,
      items: routines.filter((routine) => !routine.subjectId),
    },
    ...household.subjects.map((subject) => ({
      key: subject.id,
      label: `${subject.type === 'pet' ? '🐾' : '👶'} ${subject.name}`,
      subject,
      items: routines.filter((routine) => routine.subjectId === subject.id),
    })),
  ].filter((group) => group.items.length > 0);

  return (
    <div className="space-y-5">
      <Card>
        <SectionTitle>Ajustes del hogar</SectionTitle>
        <div className="space-y-3">
          <div>
            <Label htmlFor="household-name">Nombre del hogar</Label>
            <div className="flex gap-2">
              <Input
                id="household-name"
                value={householdName}
                onChange={(event) => setHouseholdName(event.target.value)}
                maxLength={60}
              />
              <Button
                variant="secondary"
                onClick={() => void saveName()}
                disabled={savingName || householdName.trim() === household.name}
              >
                {savingName ? <Spinner className="h-4 w-4" /> : 'Guardar'}
              </Button>
            </div>
          </div>

          <div>
            <Label htmlFor="household-timezone">Zona horaria</Label>
            <Select
              id="household-timezone"
              value={timezone}
              onChange={(event) => void changeTimezone(event.target.value)}
            >
              {timezoneOptions.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </Select>
            <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
              Se usa para la fecha y la hora de las notificaciones.
            </p>
          </div>
        </div>
      </Card>

      <InvitePanel household={household} members={members} onChanged={refreshAll} />

      <Card>
        <SectionTitle
          action={
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setSubjectModal({ open: true, subject: null, type: 'child' })
                }
              >
                ＋ Hijo
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSubjectModal({ open: true, subject: null, type: 'pet' })}
              >
                ＋ Mascota
              </Button>
            </div>
          }
        >
          Hijos y mascotas
        </SectionTitle>

        {household.subjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-5 text-center dark:border-slate-700">
            <p className="text-2xl" aria-hidden="true">
              🧒🐶
            </p>
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              Aún no hay integrantes
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Añade un hijo o mascota y activa sus rutinas sugeridas.
            </p>
          </div>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {household.subjects.map((subject) => (
              <li
                key={subject.id}
                className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700"
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg"
                  style={{ backgroundColor: `${subject.color}1f` }}
                  aria-hidden="true"
                >
                  {subject.type === 'pet' ? '🐾' : '👶'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {subject.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {subject.type === 'pet' ? 'Mascota' : 'Hijo/a'}
                    {subject.meta ? ` · ${subject.meta}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Editar ${subject.name}`}
                  onClick={() =>
                    setSubjectModal({ open: true, subject, type: subject.type })
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  ✏️
                </button>
                <button
                  type="button"
                  aria-label={`Eliminar ${subject.name}`}
                  onClick={() => void removeSubject(subject)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-sm hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  🗑️
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <SectionTitle
          action={
            <Button
              size="sm"
              onClick={() =>
                setRoutineModal({ open: true, routine: null, subjectId: null })
              }
            >
              ＋ Nueva rutina
            </Button>
          }
        >
          Rutinas
        </SectionTitle>

        {routinesQuery.isLoading ? (
          <div className="flex items-center gap-2 py-4 text-sm text-slate-500 dark:text-slate-400">
            <Spinner className="h-4 w-4" /> Cargando rutinas…
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-5 text-center dark:border-slate-700">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Sin rutinas todavía
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Crea una rutina personalizada o añade un integrante con activación rápida.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <div key={group.key}>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {group.label}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setRoutineModal({
                        open: true,
                        routine: null,
                        subjectId: group.subject?.id ?? null,
                      })
                    }
                    className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    ＋ Añadir
                  </button>
                </div>
                <ul className="space-y-2">
                  {group.items.map((routine) => (
                    <li
                      key={routine.id}
                      className={cx(
                        'flex items-center gap-2 rounded-2xl border px-3 py-2.5 transition',
                        routine.isActive
                          ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                          : 'border-slate-200 bg-slate-50 opacity-70 dark:border-slate-800 dark:bg-slate-900/40',
                      )}
                    >
                      <span className="w-16 shrink-0 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {formatTimeLabel(routine.scheduledTime)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={cx(
                            'truncate text-sm font-semibold',
                            routine.isActive
                              ? 'text-slate-900 dark:text-white'
                              : 'text-slate-400 line-through dark:text-slate-500',
                          )}
                        >
                          {routine.title}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {CATEGORY_EMOJI[routine.category]}{' '}
                          {CATEGORY_LABELS[routine.category]} ·{' '}
                          {routine.intervalDays > 1
                            ? `cada ${routine.intervalDays} días`
                            : 'diario'}
                          {!routine.isActive && ' · pausada'}
                        </p>
                      </div>
                      <Switch
                        checked={routine.isActive}
                        onChange={() => void toggleActive(routine)}
                        label={
                          routine.isActive
                            ? `Pausar ${routine.title}`
                            : `Activar ${routine.title}`
                        }
                      />
                      <button
                        type="button"
                        aria-label={`Editar ${routine.title}`}
                        onClick={() =>
                          setRoutineModal({
                            open: true,
                            routine,
                            subjectId: routine.subjectId,
                          })
                        }
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        aria-label={`Eliminar ${routine.title}`}
                        onClick={() => void removeRoutine(routine)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        🗑️
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle>Notificaciones</SectionTitle>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Activa los avisos con el botón 🔕 del encabezado en cada celular. Envía una prueba
          para comprobar que llega a todos los dispositivos del hogar.
        </p>
        <Button
          variant="secondary"
          className="mt-3"
          onClick={() => void sendTestPush()}
          disabled={testingPush}
        >
          {testingPush ? <Spinner className="h-4 w-4" /> : '🔔 Enviar notificación de prueba'}
        </Button>
      </Card>

      <SubjectModal
        open={subjectModal.open}
        subject={subjectModal.subject}
        defaultType={subjectModal.type}
        onClose={() => setSubjectModal((previous) => ({ ...previous, open: false }))}
        onSaved={refreshAll}
      />

      <RoutineModal
        open={routineModal.open}
        routine={routineModal.routine}
        defaultSubjectId={routineModal.subjectId}
        subjects={household.subjects}
        onClose={() => setRoutineModal((previous) => ({ ...previous, open: false }))}
        onSaved={refreshAll}
      />
    </div>
  );
}
