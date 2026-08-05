'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { MoreVertical, Pencil, Power, Trash2, UserPlus } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ParticipantAvatar } from '@/components/shared/participant-avatar';
import { BalanceAmount } from '@/components/shared/money';
import {
  addParticipant,
  renameParticipant,
  setParticipantActive,
  deleteParticipant,
} from '@/lib/actions/participants';

export interface ParticipantRowData {
  id: string;
  display_name: string;
  email: string | null;
  access_role: 'owner' | 'editor' | 'viewer';
  is_active: boolean;
  netCents: number;
}

export function ParticipantsManager({
  eventId,
  participants,
  canEdit,
}: {
  eventId: string;
  participants: ParticipantRowData[];
  canEdit: boolean;
}) {
  const [addOpen, setAddOpen] = useState(false);

  const active = participants.filter((p) => p.is_active);
  const inactive = participants.filter((p) => !p.is_active);

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center justify-between px-1">
        <h1 className="font-display text-2xl font-bold">People</h1>
        {canEdit && (
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <UserPlus className="h-4 w-4" /> Add
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="divide-y divide-border py-1">
          {active.map((p) => (
            <ParticipantRow key={p.id} eventId={eventId} participant={p} canEdit={canEdit} />
          ))}
        </CardContent>
      </Card>

      {inactive.length > 0 && (
        <div className="space-y-2">
          <p className="px-1 text-sm font-medium text-muted-foreground">Inactive</p>
          <Card>
            <CardContent className="divide-y divide-border py-1">
              {inactive.map((p) => (
                <ParticipantRow key={p.id} eventId={eventId} participant={p} canEdit={canEdit} />
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {canEdit && <AddParticipantDialog eventId={eventId} open={addOpen} onOpenChange={setAddOpen} />}
    </div>
  );
}

function ParticipantRow({
  eventId,
  participant,
  canEdit,
}: {
  eventId: string;
  participant: ParticipantRowData;
  canEdit: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [name, setName] = useState(participant.display_name);
  const [busy, setBusy] = useState(false);

  const isOwner = participant.access_role === 'owner';

  async function doRename() {
    setBusy(true);
    const res = await renameParticipant(eventId, participant.id, name);
    setBusy(false);
    if (res.ok) {
      toast.success('Name updated');
      setRenameOpen(false);
    } else toast.error(res.error);
  }

  async function toggleActive() {
    setMenuOpen(false);
    const res = await setParticipantActive(eventId, participant.id, !participant.is_active);
    if (res.ok) toast.success(participant.is_active ? 'Marked inactive' : 'Reactivated');
    else toast.error(res.error);
  }

  async function doRemove() {
    setBusy(true);
    const res = await deleteParticipant(eventId, participant.id);
    setBusy(false);
    if (res.ok) {
      toast.success('Removed');
      setRemoveOpen(false);
    } else toast.error(res.error);
  }

  return (
    <div className="flex items-center gap-3 py-3">
      <ParticipantAvatar
        name={participant.display_name}
        colorKey={participant.id}
        inactive={!participant.is_active}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-medium">{participant.display_name}</p>
          {isOwner && <Badge variant="primary">Owner</Badge>}
          {participant.access_role === 'viewer' && <Badge variant="outline">Viewer</Badge>}
        </div>
        {participant.is_active ? (
          <BalanceAmount cents={participant.netCents} showLabel className="text-xs" />
        ) : (
          <p className="text-xs text-muted-foreground">Inactive</p>
        )}
      </div>

      {canEdit && (
        <button
          onClick={() => setMenuOpen(true)}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          aria-label={`Options for ${participant.display_name}`}
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      )}

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent hideClose className="max-w-xs gap-2 p-3">
          <DialogHeader className="px-2 pb-1 pt-2">
            <DialogTitle className="truncate text-base">{participant.display_name}</DialogTitle>
          </DialogHeader>
          <button
            onClick={() => {
              setMenuOpen(false);
              setName(participant.display_name);
              setRenameOpen(true);
            }}
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-muted"
          >
            <Pencil className="h-4 w-4" /> Rename
          </button>
          {!isOwner && (
            <button
              onClick={toggleActive}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-muted"
            >
              <Power className="h-4 w-4" /> {participant.is_active ? 'Mark inactive' : 'Reactivate'}
            </button>
          )}
          {!isOwner && (
            <button
              onClick={() => {
                setMenuOpen(false);
                setRemoveOpen(true);
              }}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" /> Remove
            </button>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename</DialogTitle>
          </DialogHeader>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <Button onClick={doRename} disabled={busy || !name.trim()}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title={`Remove ${participant.display_name}?`}
        description="If they're part of any expense, you'll be asked to deactivate them instead so history stays intact."
        confirmLabel="Remove"
        destructive
        pending={busy}
        onConfirm={doRemove}
      />
    </div>
  );
}

function AddParticipantDialog({
  eventId,
  open,
  onOpenChange,
}: {
  eventId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    const res = await addParticipant({ eventId, displayName: name, email, accessRole: role });
    setBusy(false);
    if (res.ok) {
      toast.success('Added');
      setName('');
      setEmail('');
      setRole('editor');
      onOpenChange(false);
    } else toast.error(res.error);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add someone</DialogTitle>
          <DialogDescription>They&apos;ll be included in splits you choose.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="p-name">Name</Label>
            <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sophie" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-email">Email (optional)</Label>
            <Input id="p-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="sophie@example.com" />
          </div>
          <div className="space-y-1.5">
            <Label>Access</Label>
            <Select value={role} onValueChange={(v) => setRole(v as 'editor' | 'viewer')}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="editor">Editor — can add & edit expenses</SelectItem>
                <SelectItem value="viewer">Viewer — can only look</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button onClick={submit} disabled={busy || !name.trim()}>
          {busy ? 'Adding…' : 'Add person'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
