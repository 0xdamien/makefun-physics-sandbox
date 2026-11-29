// Yard stock. Density is mass per square pixel; water density is 1, so cork floats and lead sinks.

export const MATERIALS = {
  oak: { density: 0.52, friction: 0.62, restitution: 0.08, drag: 0.75, tint: '#8d5a34', name: 'Oak rib' },
  brass: { density: 2.15, friction: 0.4, restitution: 0.05, drag: 0.42, tint: '#d4a45a', name: 'Brass plate' },
  cork: { density: 0.2, friction: 0.74, restitution: 0.16, drag: 1.05, tint: '#c6a36a', name: 'Cork float' },
  lead: { density: 6.4, friction: 0.58, restitution: 0.02, drag: 0.32, tint: '#4e5561', name: 'Lead keel' },
  glass: { density: 1.12, friction: 0.16, restitution: 0.03, drag: 0.38, fragile: true, tint: '#b7e4ea', name: 'Glass pane' },
  ember: { density: 0.8, friction: 0.48, restitution: 0.05, drag: 0.5, thrust: 1550, fuel: 20, tint: '#e2582a', name: 'Ember jet' },
  wick: { density: 0.42, friction: 0.6, restitution: 0.1, drag: 0.85, tint: '#f2c56b', name: 'Wick lantern' },
  shard: { density: 1.12, friction: 0.2, restitution: 0.02, drag: 0.48, tint: '#d7f6f8', name: 'Glass shard' },
  stone: { density: 0, friction: 0.88, restitution: 0, drag: 0, tint: '#6a7080', name: 'Quay stone' },
};

export const PART_SHAPES = {
  rib: { shape: 'box', material: 'oak', hw: 78, hh: 9 },
  plate: { shape: 'box', material: 'brass', hw: 27, hh: 27 },
  cork: { shape: 'circle', material: 'cork', r: 26 },
  keel: { shape: 'circle', material: 'lead', r: 16, role: 'keel' },
  glass: { shape: 'box', material: 'glass', hw: 52, hh: 7 },
  ember: { shape: 'box', material: 'ember', hw: 22, hh: 12 },
  wick: { shape: 'circle', material: 'wick', r: 15, role: 'wick' },
};
