import { useNavigate } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { useT } from '@/i18n';
import { resetDemo } from '@/stores/reset';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';

/** Destructive demo reset requires confirmation (FR-109, §5.3). */
export function ResetDemoDialog({ open, onClose, redirectTo = '/app/explore' }: { open: boolean; onClose: () => void; redirectTo?: string }) {
  const t = useT();
  const navigate = useNavigate();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('reset.title')}
      description={t('reset.body')}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="danger"
            icon={<RotateCcw size={15} />}
            onClick={() => {
              resetDemo();
              onClose();
              navigate(redirectTo);
            }}
          >
            {t('top.resetDemo')}
          </Button>
        </>
      }
    />
  );
}
