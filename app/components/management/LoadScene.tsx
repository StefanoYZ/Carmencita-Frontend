import { useState } from 'react';
import type { LoadOrder } from '../../types/loading';

export function LoadScene({ order }: { order: LoadOrder }) {
  const [angle, setAngle] = useState(35);
  const length = Number(order.truck.lengthCm), width = Number(order.truck.widthCm), height = Number(order.truck.heightCm);
  const scale = 340 / Math.max(length, width, height, 1), a = angle * Math.PI / 180;
  function point(x: number, y: number, z: number) {
    const dx = (x - length / 2) * scale, dy = (y - width / 2) * scale;
    return `${420 + dx * Math.cos(a) - dy * Math.sin(a)},${320 + (dx * Math.sin(a) + dy * Math.cos(a)) * .35 - z * scale * .8}`;
  }
  function box(x: number, y: number, z: number, l: number, w: number, h: number, color: string, label: string, wire = false) {
    const corners = [[x,y,z],[x+l,y,z],[x+l,y+w,z],[x,y+w,z],[x,y,z+h],[x+l,y,z+h],[x+l,y+w,z+h],[x,y+w,z+h]];
    const faces = [[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]];
    return <g key={label}><title>{label}</title>{faces.map((indices, index) =>
      <polygon key={index} points={indices.map((i) => point(...corners[i] as [number, number, number])).join(' ')}
        fill={wire ? 'none' : color} fillOpacity={.55} stroke={wire ? '#334155' : '#174d36'} strokeWidth={wire ? 1 : 2} />)}</g>;
  }
  return <section><h3>Simulación tridimensional</h3><p>Ejes: X largo, Y ancho, Z altura. Referencia de estiba; validación física en backend.</p>
    <label className="field"><span>Rotar vista 3D</span><input type="range" min="-180" max="180" value={angle} onChange={(event) => setAngle(Number(event.currentTarget.value))} /></label>
    <svg viewBox="0 0 840 500" role="img" aria-label="Simulación 3D del camión y paquetes" style={{ width: '100%', maxHeight: 500 }}>
      {box(0, 0, 0, length, width, height, '', 'Límites interiores del camión', true)}
      {[...order.placements].sort((p, q) => Number(p.positionZCm) - Number(q.positionZCm)).map((p, index) =>
        box(Number(p.positionXCm), Number(p.positionYCm), Number(p.positionZCm), Number(p.orientedLengthCm), Number(p.orientedWidthCm), Number(p.orientedHeightCm),
          ['#69b98c','#7da8dd','#efbe64','#c18ad8'][index % 4], `Paquete ${p.shipmentId}: ${p.orientationCode}`))}
    </svg><p>{order.placements.length} paquetes posicionados · Volumen: {(Number(order.volumeUtilization) * 100).toFixed(2)} % · Peso: {order.totalWeightKg} kg</p>
  </section>;
}
