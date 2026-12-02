import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import {
  CATEGORY_LABELS,
  TIME_BLOCK_LABELS,
  type Routine,
  type RoutineCategory,
  type Subject,
  type TimeBlock,
} from '../lib/types';
import { Modal } from './Modal';
import { useToast } from './Toast';
import { Button, Input, Label, Select, Spinner, Switch } from './ui';

interface RoutineModalProps {
  open: boolean;
  routine: Routine | null;
  defaultSubjectId: string | null;
  subjects: Subject[];
  onClose: () => void;
  onSaved: () => void;
}

const CATEGORIES: RoutineCategory[] = ['hygiene', 'food', 'walk', 'sleep', 'health'];
const TIME_BLOCKS: TimeBlock[] = ['morning', 'afternoon', 'night'];

function blockForTime(time: string): TimeBlock {
  const hour = Number(time.split(':')[0]);
  if (!Number.isFinite(hour)) return 'morning';
  if (hour < 12) return 'morning';
  if (hour < 19) return 'afternoon';
  return 'night';
}

export function RoutineModal({
  open,
  routine,
  defaultSubjectId,
  subjects,
  onClose,
  onSaved,
}: RoutineModalProps) {
  const notify = useToast();
  const editing = routine !== null;

  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState<string>('');
  const [category, setCategory] = useState<RoutineCategory>('hygiene');
  const [timeBlock, setTimeBlock] = useState<TimeBlock>('morning');
  const [scheduledTime, setScheduledTime] = useState('08:00');
  const [intervalDays, setIntervalDays] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(routine?.title ?? '');
    setSubjectId(routine?.subjectId ?? defaultSubjectId ?? '');
    setCategory(routine?.category ?? 'hygiene');
    setTimeBlock(routine?.timeBlock ?? 'morning');
    setScheduledTime(routine?.scheduledTime ?? '08:00');
    setIntervalDays(String(routine?.intervalDays ?? 1));
    setIsActive(routine?.isActive ?? true);
    setSaving(false);
  }, [open, routine, defaultSubjectId]);

  const handleTimeChange = (value: string) => {
    setScheduledTime(value);
    setTimeBlock(blockForTime(value));
  };

  const handleSave = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      notify('Escribe un título', 'error');
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(scheduledTime)) {
      notify('Selecciona una hora válida', 'error');
      return;
    }
    const interval = Number(intervalDays);
    if (!Number.isFinite(interval) || interval < 1 || interval > 365) {
      notify('El intervalo debe estar entre 1 y 365 días', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        subjectId: subjectId || null,
        title: cleanTitle,
        category,
        timeBlock,
        scheduledTime,
        intervalDays: Math.round(interval),
        isActive,
      };

      if (editing && routine) {
        await api.updateRoutine(routine.id, payload);
        notify('Rutina actualizada', 'success');
      } else {
        await api.createRoutine(payload);
        notify('Rutina creada', 'success');
      }

      onSaved();
      onClose();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo guardar la rutina', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={editing ? 'Editar rutina' : 'Nueva rutina'}
      subtitle="Define qué se hace, para quién y a qué hora avisar."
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
          <Label htmlFor="routine-title">Título</Label>
          <Input
            id="routine-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Bañar, cepillar dientes, dar croquetas…"
            maxLength={80}
            autoFocus
          />
        </div>

        <div>
          <Label htmlFor="routine-subject">Para</Label>
          <Select
            id="routine-subject"
            value={subjectId}
            onChange={(event) => setSubjectId(event.target.value)}
          >
            <option value="">General (toda la familia)</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.type === 'pet' ? '🐾' : '👶'} {subject.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="routine-category">Categoría</Label>
            <Select
              id="routine-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as RoutineCategory)}
            >
              {CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {CATEGORY_LABELS[option]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="routine-block">Momento</Label>
            <Select
              id="routine-block"
              value={timeBlock}
              onChange={(event) => setTimeBlock(event.target.value as TimeBlock)}
            >
              {TIME_BLOCKS.map((option) => (
                <option key={option} value={option}>
                  {TIME_BLOCK_LABELS[option]}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="routine-time">Hora del aviso</Label>
            <Input
              id="routine-time"
              type="time"
              value={scheduledTime}
              onChange={(event) => handleTimeChange(event.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="routine-interval">Cada (días)</Label>
            <Input
              id="routine-interval"
              type="number"
              min={1}
              max={365}
              value={intervalDays}
              onChange={(event) => setIntervalDays(event.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 px-4 py-3 dark:border-slate-700">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Activa</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Si la pausas, deja de aparecer y de notificar.
            </p>
          </div>
          <Switch
            checked={isActive}
            onChange={setIsActive}
            label={isActive ? 'Pausar rutina' : 'Activar rutina'}
          />
        </div>
      </div>
    </Modal>
  );
}
