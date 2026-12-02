import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { formatTimeLabel } from '../lib/dates';
import {
  CATEGORY_EMOJI,
  SUBJECT_COLORS,
  type Subject,
  type SubjectType,
} from '../lib/types';
import { Modal } from './Modal';
import { useToast } from './Toast';
import { Button, cx, Input, Label, Spinner } from './ui';

interface SubjectModalProps {
  open: boolean;
  subject: Subject | null;
  defaultType: SubjectType;
  onClose: () => void;
  onSaved: () => void;
}

export function SubjectModal({
  open,
  subject,
  defaultType,
  onClose,
  onSaved,
}: SubjectModalProps) {
  const notify = useToast();
  const editing = subject !== null;

  const [name, setName] = useState('');
  const [type, setType] = useState<SubjectType>(defaultType);
  const [meta, setMeta] = useState('');
  const [color, setColor] = useState(SUBJECT_COLORS[0] ?? '#6366f1');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(subject?.name ?? '');
    setType(subject?.type ?? defaultType);
    setMeta(subject?.meta ?? '');
    setColor(subject?.color ?? SUBJECT_COLORS[0] ?? '#6366f1');
    setSelected(new Set());
    setSaving(false);
  }, [open, subject, defaultType]);

  const templatesQuery = useQuery({
    queryKey: ['templates', type],
    queryFn: () => api.getTemplates(type),
    enabled: open && !editing,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const templates = templatesQuery.data?.templates ?? [];

  useEffect(() => {
    if (!open || editing || !templatesQuery.data) return;
    setSelected(new Set(templatesQuery.data.templates.map((_, index) => index)));
  }, [open, editing, templatesQuery.data]);

  const toggleTemplate = (index: number) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const handleSave = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      notify('Escribe un nombre', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editing && subject) {
        await api.updateSubject(subject.id, {
          name: cleanName,
          type,
          meta: meta.trim() || undefined,
          color,
        });
        notify('Integrante actualizado', 'success');
      } else {
        const { subject: created } = await api.addSubject({
          name: cleanName,
          type,
          meta: meta.trim() || undefined,
          color,
        });

        const chosen = templates.filter((_, index) => selected.has(index));
        if (chosen.length > 0) {
          await api.bulkCreateRoutines(created.id, chosen);
          notify(`${created.name} creado con ${chosen.length} rutinas ✨`, 'success');
        } else {
          notify(`${created.name} añadido`, 'success');
        }
      }

      onSaved();
      onClose();
    } catch (error) {
      notify(
        error instanceof Error ? error.message : 'No se pudo guardar el integrante',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={editing ? `Editar ${subject?.name ?? 'integrante'}` : 'Añadir integrante'}
      subtitle={
        editing
          ? 'Cambia el nombre, el tipo o el color.'
          : 'Elige las rutinas sugeridas que quieres activar.'
      }
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" fullWidth onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button fullWidth onClick={() => void handleSave()} disabled={saving}>
            {saving ? <Spinner className="h-4 w-4" /> : editing ? 'Guardar' : 'Crear'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <Label>Tipo</Label>
          <div className="grid grid-cols-2 gap-2">
            {(['child', 'pet'] as SubjectType[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setType(option)}
                aria-pressed={type === option}
                className={cx(
                  'flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-sm font-semibold transition',
                  type === option
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
                )}
              >
                <span aria-hidden="true">{option === 'pet' ? '🐾' : '👶'}</span>
                {option === 'pet' ? 'Mascota' : 'Hijo/a'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label htmlFor="subject-name">Nombre</Label>
          <Input
            id="subject-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={type === 'pet' ? 'Max' : 'Mateo'}
            maxLength={40}
            autoFocus
          />
        </div>

        <div>
          <Label htmlFor="subject-meta">Nota (opcional)</Label>
          <Input
            id="subject-meta"
            value={meta}
            onChange={(event) => setMeta(event.target.value)}
            placeholder={type === 'pet' ? 'Labrador, 3 años' : '5 años, alérgico al polvo'}
            maxLength={120}
          />
        </div>

        <div>
          <Label>Color</Label>
          <div className="flex flex-wrap gap-2">
            {SUBJECT_COLORS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setColor(option)}
                aria-label={`Color ${option}`}
                aria-pressed={color === option}
                className={cx(
                  'h-9 w-9 rounded-full transition',
                  color === option
                    ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900'
                    : 'ring-1 ring-black/5',
                )}
                style={{ backgroundColor: option }}
              />
            ))}
          </div>
        </div>

        {!editing && (
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/30">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-indigo-900 dark:text-indigo-200">
                ⚡ Activación rápida
              </p>
              <span className="text-[11px] font-medium text-indigo-700/70 dark:text-indigo-300/70">
                {selected.size} activas
              </span>
            </div>
            <p className="mt-1 text-xs text-indigo-800/70 dark:text-indigo-300/70">
              Se crearán al guardar. Puedes editarlas o pausarlas después.
            </p>

            {templatesQuery.isLoading ? (
              <div className="mt-3 flex items-center gap-2 text-xs text-indigo-700 dark:text-indigo-300">
                <Spinner className="h-4 w-4" /> Cargando sugerencias…
              </div>
            ) : (
              <ul className="mt-3 space-y-2">
                {templates.map((template, index) => {
                  const active = selected.has(index);
                  return (
                    <li key={`${index}-${template.title}`}>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={active}
                        onClick={() => toggleTemplate(index)}
                        className="flex w-full items-center gap-3 rounded-xl bg-white px-3 py-2 text-left shadow-sm transition active:scale-[0.99] dark:bg-slate-900"
                      >
                        <span className="text-base" aria-hidden="true">
                          {CATEGORY_EMOJI[template.category]}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">
                            {template.title}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatTimeLabel(template.scheduledTime)} ·{' '}
                            {template.intervalDays > 1
                              ? `cada ${template.intervalDays} días`
                              : 'diario'}
                          </span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={cx(
                            'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
                            active ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700',
                          )}
                        >
                          <span
                            className={cx(
                              'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                              active ? 'translate-x-[1.375rem]' : 'translate-x-0.5',
                            )}
                          />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
