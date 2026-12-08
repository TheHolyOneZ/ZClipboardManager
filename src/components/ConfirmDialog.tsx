import { useState } from 'react';
import { Button, Dialog } from './ui';

interface Props {
  title: string;
  description: string;
  action: string;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

export function ConfirmDialog({ title, description, action, onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      size="sm"
      title={title}
      description={description}
      onClose={onClose}
      labelledBy="confirm-title"
      footer={
        <>
          <Button variant="quiet" onClick={onClose} data-autofocus>
            Cancel
          </Button>
          <Button
            variant="dangerSolid"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
          >
            {action}
          </Button>
        </>
      }
    />
  );
}
