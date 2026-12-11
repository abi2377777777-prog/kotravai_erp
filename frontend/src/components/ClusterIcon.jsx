import { Flame, Layers, Wheat, Hammer } from 'lucide-react';

const ICON_MAP = {
  pottery: Flame,
  weaving: Layers,
  foods: Wheat,
  woodworks: Hammer,
};

export default function ClusterIcon({ clusterId, className = 'w-5 h-5' }) {
  const Icon = ICON_MAP[clusterId] || Flame;
  return <Icon className={className} />;
}
