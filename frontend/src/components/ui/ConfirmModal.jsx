import { useState } from 'react';
import Button from './Button';
import Modal from './Modal';

export default function ConfirmModal({ title, children, confirmLabel, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    await onConfirm();
    setBusy(false);
  };
  return (
    <Modal title={title} onClose={onClose} width="max-w-md">
      <div className="text-muted">{children}</div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" onClick={confirm} loading={busy}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}
