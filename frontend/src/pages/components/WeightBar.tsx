import { GroupProvider } from '../../api';

interface WeightBarProps {
  providers: GroupProvider[];
  type: 'primary' | 'backup';
}

export function WeightBar({ providers, type }: WeightBarProps) {
  const total = providers.reduce((sum, p) => sum + p.weight, 0);
  if (total === 0) return null;

  // 使用中性灰度颜色 - primary用深色，backup用浅色区分
  const colors = type === 'primary'
    ? ['bg-neutral-700', 'bg-neutral-600', 'bg-neutral-500', 'bg-neutral-600', 'bg-neutral-700']
    : ['bg-neutral-400', 'bg-neutral-300', 'bg-neutral-200', 'bg-neutral-300', 'bg-neutral-400'];

  return (
    <div className="h-3 rounded-full overflow-hidden flex bg-neutral-200">
      {providers.map((p, i) => {
        const percent = Math.round((p.weight / total) * 100);
        if (percent === 0) return null;

        return (
          <div
            key={p.id}
            className={`${colors[i % colors.length]} transition-all duration-300`}
            style={{ width: `${percent}%` }}
            title={`${p.provider?.name || 'Unknown'}: ${percent}%`}
          />
        );
      })}
    </div>
  );
}

// 简单的色带显示组件
interface ColorBarProps {
  segments: Array<{
    color: string;
    percent: number;
    label: string;
  }>;
}

export function ColorBar({ segments }: ColorBarProps) {
  return (
    <div className="h-3 rounded-full overflow-hidden flex bg-neutral-200">
      {segments.map((seg, i) => {
        if (seg.percent === 0) return null;
        return (
          <div
            key={i}
            className={seg.color}
            style={{ width: `${seg.percent}%` }}
            title={`${seg.label}: ${seg.percent}%`}
          />
        );
      })}
    </div>
  );
}