import type { RoutineTemplate, SubjectType } from './schema.js';

/**
 * Plantillas semilla que ofrece el modal de Activación Rápida
 * al añadir un hijo o una mascota.
 */
export const CHILD_TEMPLATES: RoutineTemplate[] = [
  {
    title: 'Cepillar dientes',
    category: 'hygiene',
    timeBlock: 'morning',
    scheduledTime: '08:00',
    intervalDays: 1,
  },
  {
    title: 'Lavar manos antes de comer',
    category: 'hygiene',
    timeBlock: 'afternoon',
    scheduledTime: '14:00',
    intervalDays: 1,
  },
  {
    title: 'Baño diario',
    category: 'hygiene',
    timeBlock: 'night',
    scheduledTime: '20:00',
    intervalDays: 1,
  },
  {
    title: 'Cepillar dientes',
    category: 'hygiene',
    timeBlock: 'night',
    scheduledTime: '20:30',
    intervalDays: 1,
  },
  {
    title: 'Lectura antes de dormir',
    category: 'sleep',
    timeBlock: 'night',
    scheduledTime: '21:00',
    intervalDays: 1,
  },
];

export const PET_TEMPLATES: RoutineTemplate[] = [
  {
    title: 'Croquetas y agua fresca',
    category: 'food',
    timeBlock: 'morning',
    scheduledTime: '08:00',
    intervalDays: 1,
  },
  {
    title: 'Paseo diario',
    category: 'walk',
    timeBlock: 'afternoon',
    scheduledTime: '18:00',
    intervalDays: 1,
  },
  {
    title: 'Cena mascota',
    category: 'food',
    timeBlock: 'night',
    scheduledTime: '20:00',
    intervalDays: 1,
  },
  {
    title: 'Baño de mascota',
    category: 'hygiene',
    timeBlock: 'afternoon',
    scheduledTime: '15:00',
    intervalDays: 15,
  },
];

export function templatesFor(type: SubjectType): RoutineTemplate[] {
  return type === 'pet' ? PET_TEMPLATES : CHILD_TEMPLATES;
}
