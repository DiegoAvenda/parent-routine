import { useState } from 'react';
import { api } from '../lib/api';
import type { Household, Member } from '../lib/types';
import { useToast } from './Toast';
import { Avatar, Button, Card, Input, Label, SectionTitle, Spinner } from './ui';

interface InvitePanelProps {
  household: Household;
  members: Member[];
  onChanged: () => void;
}

export function InvitePanel({ household, members, onChanged }: InvitePanelProps) {
  const notify = useToast();
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(household.inviteCode);
      notify('Código copiado al portapapeles', 'success');
    } catch {
      notify('No se pudo copiar el código', 'error');
    }
  };

  const shareCode = async () => {
    if (!navigator.share) {
      await copyCode();
      return;
    }
    try {
      await navigator.share({
        title: 'Parent Routine',
        text: `Únete a nuestro hogar en Parent Routine con el código ${household.inviteCode}`,
      });
    } catch {
      // el usuario canceló el share
    }
  };

  const join = async () => {
    const value = code.trim().toUpperCase();
    if (value.length !== 6) {
      notify('El código debe tener 6 caracteres', 'error');
      return;
    }

    setJoining(true);
    try {
      const result = await api.joinHousehold(value);
      notify(
        result.migrated
          ? 'Te uniste al hogar y migramos tus rutinas 🎉'
          : 'Te uniste al hogar 🎉',
        'success',
      );
      setCode('');
      onChanged();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo unir al hogar', 'error');
    } finally {
      setJoining(false);
    }
  };

  return (
    <Card>
      <SectionTitle>Vincular pareja / cuidador</SectionTitle>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Comparte este código de 6 caracteres con la otra persona. Al ingresarlo, verá las
        mismas rutinas y recibirá los avisos en su celular.
      </p>

      <div className="mt-3 flex justify-center gap-1.5">
        {household.inviteCode.split('').map((character, index) => (
          <span
            key={`${character}-${index}`}
            className="flex h-12 w-10 items-center justify-center rounded-xl bg-indigo-50 text-xl font-extrabold tracking-wider text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
          >
            {character}
          </span>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <Button variant="secondary" fullWidth onClick={() => void copyCode()}>
          📋 Copiar código
        </Button>
        <Button variant="secondary" fullWidth onClick={() => void shareCode()}>
          📤 Compartir
        </Button>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
        <Label htmlFor="join-code">¿Te invitaron? Ingresa el código</Label>
        <div className="flex gap-2">
          <Input
            id="join-code"
            value={code}
            onChange={(event) =>
              setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
            }
            placeholder="ABC123"
            maxLength={6}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            className="text-center text-lg font-bold tracking-[0.3em]"
          />
          <Button onClick={() => void join()} disabled={joining || code.length !== 6}>
            {joining ? <Spinner className="h-4 w-4" /> : 'Unirme'}
          </Button>
        </div>
        <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
          Si ya tenías rutinas propias, se migrarán automáticamente al hogar compartido.
        </p>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Cuidadores ({members.length})
        </p>
        <ul className="space-y-2">
          {members.map((member) => (
            <li key={member.id} className="flex items-center gap-2.5">
              <Avatar name={member.name} image={member.image} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                  {member.name}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {member.email}
                </p>
              </div>
            </li>
          ))}
        </ul>
        {members.length < 2 && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            Aún eres el único cuidador. Comparte el código para sincronizar con tu pareja.
          </p>
        )}
      </div>
    </Card>
  );
}
