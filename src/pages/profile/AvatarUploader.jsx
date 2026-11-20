import { useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Camera, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, Button, ConfirmDialog, Spinner } from '@/components/ui';
import { removeAvatarAsyncThunk, uploadAvatarAsyncThunk } from '@/redux/pagesSlices/authSlice';
import { cn } from '@/utils/cn';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];

/** Large avatar with a hover camera overlay; drop or pick an image, or remove the current one. */
export default function AvatarUploader({ user }) {
  const dispatch = useDispatch();
  const loadings = useSelector((s) => s.auth.loadings);
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const busy = loadings.uploadAvatar || loadings.removeAvatar;

  const upload = (file) => {
    if (!file) return;
    if (!ACCEPT.includes(file.type)) return toast.error('Use a JPG, PNG, WebP, AVIF or GIF image');
    if (file.size > 4 * 1024 * 1024) return toast.error('Image must be 4 MB or smaller');
    dispatch(uploadAvatarAsyncThunk(file));
    if (input.current) input.current.value = '';
    return undefined;
  };

  return (
    <div className="flex flex-col items-center">
      <input ref={input} type="file" accept={ACCEPT.join(',')} className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          upload(e.dataTransfer.files?.[0]);
        }}
        disabled={busy}
        aria-label="Change profile picture"
        className={cn('group relative cursor-pointer rounded-full ring-4 ring-mist-200 transition-shadow focus-visible:shadow-ring focus-visible:outline-none', drag && 'ring-brand-300')}
      >
        <Avatar user={user} size="xl" />
        <span
          className={cn(
            'absolute inset-0 flex flex-col items-center justify-center gap-0.5 rounded-full bg-navy-950/55 text-[11px] font-semibold text-white transition-opacity',
            busy || drag ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
          )}
        >
          {busy ? <Spinner className="text-white" /> : <Camera className="size-5" />}
          {!busy && (drag ? 'Drop' : 'Change')}
        </span>
      </button>
      <div className="mt-3 flex items-center gap-1">
        <Button size="sm" variant="secondary" icon={Camera} onClick={() => input.current?.click()} disabled={busy}>
          {user.avatarUrl ? 'Change photo' : 'Upload photo'}
        </Button>
        {user.avatarUrl && (
          <Button size="sm" variant="danger-ghost" icon={Trash2} onClick={() => setConfirm(true)} disabled={busy}>
            Remove
          </Button>
        )}
      </div>
      <p className="mt-1.5 text-[11.5px] text-subtle">Square image, up to 4 MB</p>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        tone="primary"
        title="Remove your profile picture?"
        description="Your initials will be shown instead."
        confirmLabel="Remove"
        loading={loadings.removeAvatar}
        onConfirm={async () => {
          const r = await dispatch(removeAvatarAsyncThunk());
          if (!r.error) setConfirm(false);
        }}
      />
    </div>
  );
}
