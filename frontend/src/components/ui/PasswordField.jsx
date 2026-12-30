import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Field from './Field';

export default function PasswordField(props) {
  const [visible, setVisible] = useState(false);
  return (
    <Field
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'} className="flex size-9 items-center justify-center rounded-md text-muted hover:text-ink">
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      }
    />
  );
}
