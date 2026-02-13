import { useData } from '@/lib/dataContext';

interface PlayerAvatarProps {
  playerId: string;
  name?: string;
  avatar?: string;
  image?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeClasses: Record<string, { container: string; text: string }> = {
  xs: { container: 'h-5 w-5', text: 'text-[8px]' },
  sm: { container: 'h-6 w-6', text: 'text-[10px]' },
  md: { container: 'h-8 w-8', text: 'text-xs' },
  lg: { container: 'h-10 w-10', text: 'text-sm' },
  xl: { container: 'h-16 w-16', text: 'text-xl' },
};

export default function PlayerAvatar({ playerId, name, avatar, image, size = 'md', className = '' }: PlayerAvatarProps) {
  const { getMergedPlayerData } = useData();
  const merged = getMergedPlayerData(playerId);

  const displayImage = image || merged?.image;
  const displayAvatar = avatar || merged?.avatar || merged?.name?.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || '?';

  const s = sizeClasses[size] || sizeClasses.md;

  if (displayImage) {
    return (
      <div className={`${s.container} rounded-full overflow-hidden shrink-0 ${className}`} data-testid={`avatar-${playerId}`}>
        <img src={displayImage} alt={name || merged?.name || ''} className="h-full w-full object-cover" />
      </div>
    );
  }

  return (
    <div className={`${s.container} rounded-full flex items-center justify-center font-bold shrink-0 ${s.text} ${className || 'bg-secondary text-primary'}`} data-testid={`avatar-${playerId}`}>
      {displayAvatar}
    </div>
  );
}
